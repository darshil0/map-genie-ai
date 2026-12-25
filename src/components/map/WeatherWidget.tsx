/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Wind,
  Droplets,
  Cloud,
  CloudSun,
  Sun,
  CloudRain,
  CloudSnow,
  CloudLightning,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  CloudDrizzle,
} from "lucide-react";
import { hasValidCoordinates as hasValidCoords } from "../../utils/route";
import ForecastChart, { DailyForecastPoint } from "./ForecastChart";

interface WeatherWidgetProps {
  latitude: number | null;
  longitude: number | null;
  locationName: string | null;
}

interface WeatherData {
  temperatureC: number;
  temperatureF: number;
  humidity: number;
  windSpeed: number;
  apparentTempC: number;
  apparentTempF: number;
  weatherCode: number;
  time: string;
  daily: DailyForecastPoint[];
}

function formatDayLabels(isoDate: string, index: number): {
  label: string;
  fullLabel: string;
} {
  // Parse at midday local time to avoid UTC-to-local off-by-one weekday shifts
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { label: `D${index + 1}`, fullLabel: `Day ${index + 1}` };
  }
  const shortWeekday = parsed.toLocaleDateString(undefined, {
    weekday: "short",
  });
  const monthDay = parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return {
    label: index === 0 ? "Today" : shortWeekday,
    fullLabel: index === 0 ? `Today (${monthDay})` : `${shortWeekday}, ${monthDay}`,
  };
}

function toFahrenheit(celsius: number): number {
  return Math.round((celsius * 9) / 5 + 32);
}

function parseDailyForecast(rawDaily: unknown): DailyForecastPoint[] {
  if (typeof rawDaily !== "object" || rawDaily === null) return [];
  const daily = rawDaily as Record<string, unknown>;
  if (
    !Array.isArray(daily.time) ||
    !Array.isArray(daily.weather_code) ||
    !Array.isArray(daily.temperature_2m_max) ||
    !Array.isArray(daily.temperature_2m_min)
  ) {
    return [];
  }

  const precipArr = Array.isArray(daily.precipitation_probability_max)
    ? daily.precipitation_probability_max
    : [];
  const windArr = Array.isArray(daily.wind_speed_10m_max)
    ? daily.wind_speed_10m_max
    : [];

  const result: DailyForecastPoint[] = [];
  const count = Math.min(5, daily.time.length);
  for (let i = 0; i < count; i += 1) {
    const date = daily.time[i];
    const code = daily.weather_code[i];
    const rawMaxC = daily.temperature_2m_max[i];
    const rawMinC = daily.temperature_2m_min[i];
    if (
      typeof date !== "string" ||
      typeof code !== "number" ||
      !Number.isFinite(code) ||
      typeof rawMaxC !== "number" ||
      !Number.isFinite(rawMaxC) ||
      typeof rawMinC !== "number" ||
      !Number.isFinite(rawMinC)
    ) {
      continue;
    }

    const rawPrecip = precipArr[i];
    const rawWind = windArr[i];
    const { label, fullLabel } = formatDayLabels(date, result.length);

    result.push({
      date,
      label,
      fullLabel,
      weatherCode: code,
      maxC: Math.round(rawMaxC),
      maxF: toFahrenheit(rawMaxC),
      minC: Math.round(rawMinC),
      minF: toFahrenheit(rawMinC),
      precipProbability:
        typeof rawPrecip === "number" && Number.isFinite(rawPrecip)
          ? Math.round(rawPrecip)
          : null,
      maxWindMph:
        typeof rawWind === "number" && Number.isFinite(rawWind)
          ? Math.round(rawWind)
          : null,
    });
  }
  return result;
}

function getWeatherDecoration(code: number, size: "sm" | "md" = "md") {
  const iconClass = size === "sm" ? "w-3.5 h-3.5 shrink-0" : "w-4 h-4 shrink-0";
  if (code === 0) {
    return {
      condition: "Clear",
      icon: <Sun className={`${iconClass} text-amber-600`} />,
    };
  }
  if ([1, 2, 3].includes(code)) {
    return {
      condition: "Partly cloudy",
      icon: <CloudSun className={`${iconClass} text-sky-600`} />,
    };
  }
  if ([45, 48].includes(code)) {
    return {
      condition: "Foggy",
      icon: <Cloud className={`${iconClass} text-slate-500`} />,
    };
  }
  if ([51, 53, 55, 56, 57].includes(code)) {
    return {
      condition: "Drizzle",
      icon: <CloudDrizzle className={`${iconClass} text-sky-600`} />,
    };
  }
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return {
      condition: "Rain",
      icon: <CloudRain className={`${iconClass} text-indigo-600`} />,
    };
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) {
    return {
      condition: "Snow",
      icon: <CloudSnow className={`${iconClass} text-cyan-700`} />,
    };
  }
  if ([95, 96, 99].includes(code)) {
    return {
      condition: "Storm",
      icon: <CloudLightning className={`${iconClass} text-purple-700`} />,
    };
  }
  return {
    condition: "Overcast",
    icon: <Cloud className={`${iconClass} text-slate-600`} />,
  };
}

export default function WeatherWidget({
  latitude,
  longitude,
  locationName,
}: WeatherWidgetProps) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isFahrenheit, setIsFahrenheit] = useState<boolean>(true);
  const [isForecastOpen, setIsForecastOpen] = useState<boolean>(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);
  const activeControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef<number>(0);

  const coordsValid = hasValidCoords(latitude, longitude);

  const fetchWeather = useCallback(async () => {
    if (!coordsValid || latitude === null || longitude === null) {
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
      setWeather(null);
      setError(null);
      setLoading(false);
      return;
    }

    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;
    const requestId = ++requestIdRef.current;

    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 10000);

    setLoading(true);
    setError(null);

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(latitude))}&longitude=${encodeURIComponent(String(longitude))}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&forecast_days=5&wind_speed_unit=mph&timezone=auto`;
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error("Failed to retrieve forecast data");
      }
      const data = await response.json();
      const current = data?.current;
      if (
        !current ||
        typeof current.temperature_2m !== "number" ||
        !Number.isFinite(current.temperature_2m) ||
        typeof current.apparent_temperature !== "number" ||
        !Number.isFinite(current.apparent_temperature) ||
        typeof current.relative_humidity_2m !== "number" ||
        !Number.isFinite(current.relative_humidity_2m) ||
        typeof current.wind_speed_10m !== "number" ||
        !Number.isFinite(current.wind_speed_10m) ||
        typeof current.weather_code !== "number" ||
        !Number.isFinite(current.weather_code) ||
        typeof current.time !== "string"
      ) {
        throw new Error("Unexpected forecast payload");
      }

      if (requestId !== requestIdRef.current) return;

      const rawTempC = current.temperature_2m;
      const rawAppC = current.apparent_temperature;
      const daily = parseDailyForecast(data?.daily);

      setWeather({
        temperatureC: Math.round(rawTempC),
        temperatureF: toFahrenheit(rawTempC),
        humidity: Math.round(current.relative_humidity_2m),
        windSpeed: Math.round(current.wind_speed_10m),
        apparentTempC: Math.round(rawAppC),
        apparentTempF: toFahrenheit(rawAppC),
        weatherCode: current.weather_code,
        time: new Date(current.time).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        daily,
      });
      setSelectedDayIndex(0);
    } catch (err: unknown) {
      if (requestId !== requestIdRef.current) return;
      if (err instanceof Error && err.name === "AbortError") {
        if (!timedOut) {
          return;
        }
        console.warn("Weather data fetch timed out");
      } else {
        console.error("Weather Fetch Error:", err);
      }
      setError("Unavailable");
    } finally {
      clearTimeout(timeoutId);
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
    }
  }, [coordsValid, latitude, longitude]);

  useEffect(() => {
    fetchWeather();
    return () => {
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
    };
  }, [fetchWeather]);

  if (!coordsValid) return null;

  const dec = weather ? getWeatherDecoration(weather.weatherCode) : null;
  const hasForecast = (weather?.daily.length ?? 0) > 0;
  const clampedDayIndex =
    weather && weather.daily.length > 0
      ? Math.min(selectedDayIndex, weather.daily.length - 1)
      : 0;
  const activeDay =
    weather && weather.daily.length > 0 ? weather.daily[clampedDayIndex] : null;
  const activeDayDec = activeDay
    ? getWeatherDecoration(activeDay.weatherCode, "sm")
    : null;

  return (
    <div
      className={`rounded-xl bg-[var(--surface-blur)] border border-[var(--border)] shadow-[var(--shadow-md)] backdrop-blur-md select-none transition-all duration-200 max-w-[calc(100vw-28px)] ${
        isForecastOpen && hasForecast
          ? "w-[292px] sm:w-[320px]"
          : "w-[202px] sm:w-[232px]"
      }`}
    >
      {loading && !weather && (
        <div className="flex items-center justify-center py-3 px-3 gap-2 text-xs text-[var(--text-muted)]">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--accent2)]" />
          <span>Loading weather...</span>
        </div>
      )}

      {error && !weather && (
        <div className="flex items-center justify-between gap-2 p-3 text-xs text-rose-800">
          <span className="font-medium truncate">Weather unavailable</span>
          <button
            type="button"
            onClick={fetchWeather}
            className="px-2 py-1 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-600 hover:border-rose-600 text-rose-800 hover:text-white font-medium transition-colors cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {weather && dec && (
        <div className="text-left">
          <div className="p-3 space-y-2.5">
            {/* Header & Segmented Unit Toggle */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-[var(--text-muted)] block leading-tight">
                  Weather
                </span>
                {locationName && (
                  <span
                    className="text-xs font-semibold text-[var(--text)] truncate block leading-tight mt-0.5"
                    title={locationName}
                  >
                    {locationName}
                  </span>
                )}
              </div>

              <div
                className="inline-flex rounded-md bg-[var(--surface2)] p-0.5 shrink-0"
                role="group"
                aria-label="Temperature unit"
              >
                <button
                  type="button"
                  onClick={() => setIsFahrenheit(true)}
                  aria-pressed={isFahrenheit}
                  className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded transition-colors cursor-pointer ${
                    isFahrenheit
                      ? "bg-[var(--surface)] text-[var(--text)] shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  °F
                </button>
                <button
                  type="button"
                  onClick={() => setIsFahrenheit(false)}
                  aria-pressed={!isFahrenheit}
                  className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded transition-colors cursor-pointer ${
                    !isFahrenheit
                      ? "bg-[var(--surface)] text-[var(--text)] shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text)]"
                  }`}
                >
                  °C
                </button>
              </div>
            </div>

            {/* Primary Temp & Condition */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-0.5 tabular-nums">
                <span className="font-display font-bold text-2xl tracking-tight text-[var(--text)] leading-none">
                  {isFahrenheit ? weather.temperatureF : weather.temperatureC}°
                </span>
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  {isFahrenheit ? "F" : "C"}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text)] min-w-0">
                {dec.icon}
                <span className="truncate">{dec.condition}</span>
              </div>
            </div>

            {/* Current details separated by subtle hairline divider */}
            <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <Droplets className="w-3 h-3 text-sky-600 shrink-0" />
                <span className="text-[var(--text)] font-medium">
                  {weather.humidity}%
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Wind className="w-3 h-3 text-[var(--accent2)] shrink-0" />
                <span className="text-[var(--text)] font-medium">
                  {weather.windSpeed} mph
                </span>
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
              <span>
                Feels{" "}
                {isFahrenheit
                  ? `${weather.apparentTempF}°F`
                  : `${weather.apparentTempC}°C`}
              </span>
              <span className="font-mono">{weather.time}</span>
            </div>
          </div>

          {/* 5-Day Forecast Toggle */}
          {hasForecast && (
            <>
              <button
                type="button"
                onClick={() => setIsForecastOpen((prev) => !prev)}
                aria-expanded={isForecastOpen}
                className={`w-full px-3 py-2 border-t border-[var(--border)] flex items-center justify-between gap-2 text-xs font-medium text-[var(--text)] hover:bg-[var(--bg)]/80 transition-colors cursor-pointer ${
                  isForecastOpen ? "" : "rounded-b-xl"
                }`}
              >
                <span className="whitespace-nowrap">5-day forecast</span>
                {isForecastOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                )}
              </button>

              {isForecastOpen && (
                <div className="px-3 pb-3 pt-2.5 border-t border-[var(--border)] space-y-2.5">
                  <ForecastChart
                    days={weather.daily}
                    isFahrenheit={isFahrenheit}
                    selectedIndex={clampedDayIndex}
                    onSelectIndex={setSelectedDayIndex}
                  />

                  {/* Selected Day Detail Readout */}
                  {activeDay && activeDayDec && (
                    <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[var(--text)] font-medium">
                          {activeDayDec.icon}
                          <span className="truncate">{activeDay.fullLabel}</span>
                        </div>
                        <span className="block text-[11px] text-[var(--text-muted)] mt-0.5">
                          {activeDayDec.condition}
                          {activeDay.precipProbability !== null
                            ? ` · ${activeDay.precipProbability}% precip`
                            : ""}
                          {activeDay.maxWindMph !== null
                            ? ` · ${activeDay.maxWindMph} mph`
                            : ""}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-[11px] shrink-0 text-right">
                        <span className="font-semibold text-[var(--accent2)]">
                          {isFahrenheit ? activeDay.maxF : activeDay.maxC}°
                        </span>
                        <span className="text-[var(--text-muted)] mx-0.5">
                          /
                        </span>
                        <span className="text-[var(--accent)] font-medium">
                          {isFahrenheit ? activeDay.minF : activeDay.minC}°
                        </span>
                      </span>
                    </div>
                  )}

                  {/* Interactive 5-Day Selector Strip */}
                  <div
                    className="grid grid-cols-5 gap-1 pt-2 border-t border-[var(--border)]"
                    role="group"
                    aria-label="Select forecast day"
                  >
                    {weather.daily.map((day, idx) => {
                      const isSelected = idx === clampedDayIndex;
                      const dayDec = getWeatherDecoration(day.weatherCode, "sm");
                      return (
                        <button
                          key={day.date}
                          type="button"
                          onClick={() => setSelectedDayIndex(idx)}
                          onMouseEnter={() => setSelectedDayIndex(idx)}
                          aria-pressed={isSelected}
                          aria-label={`${day.fullLabel}, ${dayDec.condition}, high ${isFahrenheit ? day.maxF : day.maxC} degrees, low ${isFahrenheit ? day.minF : day.minC} degrees`}
                          className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-[var(--surface2)] text-[var(--text)]"
                              : "text-[var(--text-muted)] hover:bg-[var(--bg)] hover:text-[var(--text)]"
                          }`}
                        >
                          <span
                            className={`text-[10px] leading-none whitespace-nowrap ${
                              isSelected ? "font-semibold" : "font-medium"
                            }`}
                          >
                            {day.label}
                          </span>
                          {dayDec.icon}
                          <span className="text-[10px] font-mono tabular-nums leading-none">
                            <span className="text-[var(--text)] font-semibold">
                              {isFahrenheit ? day.maxF : day.maxC}°
                            </span>
                            <span className="text-[var(--text-muted)] ml-0.5">
                              {isFahrenheit ? day.minF : day.minC}°
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
