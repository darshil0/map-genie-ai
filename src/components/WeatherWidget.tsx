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
} from "lucide-react";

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
}

function hasValidCoords(
  latitude: number | null,
  longitude: number | null,
): boolean {
  return (
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  );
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
  const activeControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef<number>(0);

  const coordsValid = hasValidCoords(latitude, longitude);

  // Fetch weather data from Open-Meteo API when location shifts
  const fetchWeather = useCallback(async () => {
    if (!coordsValid || latitude === null || longitude === null) {
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
      setWeather(null);
      setError(null);
      setLoading(false);
      return;
    }

    // Abort any in-flight request before starting a new one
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
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(latitude))}&longitude=${encodeURIComponent(String(longitude))}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&wind_speed_unit=mph&timezone=auto`;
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

      setWeather({
        temperatureC: Math.round(rawTempC),
        temperatureF: Math.round((rawTempC * 9) / 5 + 32),
        humidity: Math.round(current.relative_humidity_2m),
        windSpeed: Math.round(current.wind_speed_10m),
        apparentTempC: Math.round(rawAppC),
        apparentTempF: Math.round((rawAppC * 9) / 5 + 32),
        weatherCode: current.weather_code,
        time: new Date(current.time).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      });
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

  const getWeatherDecoration = (code: number) => {
    if (code === 0) {
      return {
        condition: "Clear",
        icon: <Sun className="w-4 h-4 text-amber-600 shrink-0" />,
      };
    }
    if ([1, 2, 3].includes(code)) {
      return {
        condition: "Partly cloudy",
        icon: <CloudSun className="w-4 h-4 text-sky-600 shrink-0" />,
      };
    }
    if ([45, 48].includes(code)) {
      return {
        condition: "Foggy",
        icon: <Cloud className="w-4 h-4 text-slate-500 shrink-0" />,
      };
    }
    if ([51, 53, 55, 56, 57].includes(code)) {
      return {
        condition: "Drizzle",
        icon: <CloudRain className="w-4 h-4 text-sky-600 shrink-0" />,
      };
    }
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
      return {
        condition: "Rain",
        icon: <CloudRain className="w-4 h-4 text-indigo-600 shrink-0" />,
      };
    }
    if ([71, 73, 75, 77, 85, 86].includes(code)) {
      return {
        condition: "Snow",
        icon: <CloudSnow className="w-4 h-4 text-cyan-700 shrink-0" />,
      };
    }
    if ([95, 96, 99].includes(code)) {
      return {
        condition: "Storm",
        icon: <CloudLightning className="w-4 h-4 text-purple-700 shrink-0" />,
      };
    }
    return {
      condition: "Overcast",
      icon: <Cloud className="w-4 h-4 text-slate-600 shrink-0" />,
    };
  };

  const dec = weather ? getWeatherDecoration(weather.weatherCode) : null;

  return (
    <div className="rounded-xl bg-[var(--surface-blur)] border border-[var(--border)] shadow-[var(--shadow-md)] backdrop-blur-md select-none w-[198px] sm:w-[228px]">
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
        <div className="p-3 space-y-2.5 text-left">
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

          {/* Details separated by subtle hairline divider */}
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
              Feels {isFahrenheit ? `${weather.apparentTempF}°F` : `${weather.apparentTempC}°C`}
            </span>
            <span className="font-mono">{weather.time}</span>
          </div>
        </div>
      )}
    </div>
  );
}
