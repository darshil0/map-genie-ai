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
    }, 10000); // 10 second timeout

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

  // Render weather illustration matched to live WMO Code (high-contrast light mode)
  const getWeatherDecoration = (code: number) => {
    if (code === 0) {
      return {
        condition: "Clear Sky",
        themeClass: "bg-amber-50 border-amber-200 text-amber-800",
        icon: <Sun className="w-4 h-4 text-amber-600 animate-spin-slow" />,
        glowColor: "bg-amber-400/20",
      };
    }
    if ([1, 2, 3].includes(code)) {
      return {
        condition: "Partly Cloudy",
        themeClass: "bg-sky-50 border-sky-200 text-sky-900",
        icon: <CloudSun className="w-4 h-4 text-sky-600" />,
        glowColor: "bg-sky-300/25",
      };
    }
    if ([45, 48].includes(code)) {
      return {
        condition: "Foggy Mist",
        themeClass: "bg-slate-100 border-slate-300 text-slate-700",
        icon: <Cloud className="w-4 h-4 text-slate-500" />,
        glowColor: "bg-slate-300/25",
      };
    }
    if ([51, 53, 55, 56, 57].includes(code)) {
      return {
        condition: "Drizzling",
        themeClass: "bg-sky-50 border-sky-300 text-sky-900",
        icon: <CloudRain className="w-4 h-4 text-sky-600" />,
        glowColor: "bg-sky-300/30",
      };
    }
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
      return {
        condition: "Rainy Shower",
        themeClass: "bg-indigo-50 border-indigo-200 text-indigo-800",
        icon: <CloudRain className="w-4 h-4 text-indigo-600 animate-pulse" />,
        glowColor: "bg-indigo-300/25",
      };
    }
    if ([71, 73, 75, 77, 85, 86].includes(code)) {
      return {
        condition: "Snowfall",
        themeClass: "bg-cyan-50 border-cyan-200 text-cyan-900",
        icon: (
          <CloudSnow className="w-4 h-4 text-cyan-700 animate-bounce-slow" />
        ),
        glowColor: "bg-cyan-200/35",
      };
    }
    if ([95, 96, 99].includes(code)) {
      return {
        condition: "Thunderstorm",
        themeClass: "bg-purple-50 border-purple-200 text-purple-900",
        icon: (
          <CloudLightning className="w-4 h-4 text-purple-700 animate-pulse" />
        ),
        glowColor: "bg-purple-300/25",
      };
    }
    return {
      condition: "Overcast",
      themeClass: "bg-slate-100 border-slate-300 text-slate-800",
      icon: <Cloud className="w-4 h-4 text-slate-600" />,
      glowColor: "bg-slate-300/25",
    };
  };

  const dec = weather ? getWeatherDecoration(weather.weatherCode) : null;

  return (
    <div className="rounded-2xl bg-[var(--surface-blur)] border border-[var(--border)] shadow-lg backdrop-blur-md select-none transition-all duration-300 w-[236px] sm:w-[252px] hover:shadow-xl">
      {/* Loading state indicator */}
      {loading && !weather && (
        <div className="flex items-center justify-center py-4 px-3 gap-2 text-xs font-mono text-[var(--text-muted)] font-semibold">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
          <span>Loading forecast...</span>
        </div>
      )}

      {/* Error state fallback */}
      {error && !weather && (
        <div className="flex items-center justify-between gap-2 p-3 text-xs font-mono text-rose-700">
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-600" />
            <span>Weather unavailable</span>
          </span>
          <button
            type="button"
            onClick={fetchWeather}
            className="px-2 py-1 rounded-md bg-rose-50 hover:bg-rose-600 border border-rose-200 hover:border-rose-600 text-rose-700 hover:text-white font-bold transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Structured weather data layout */}
      {weather && dec && (
        <div className="flex flex-col p-3 rounded-2xl space-y-2.5 relative overflow-hidden">
          {/* Subtle light accent halo */}
          <div
            className={`absolute -top-10 -right-10 h-20 w-20 rounded-full blur-2xl pointer-events-none transition-colors duration-500 ${dec.glowColor}`}
          />

          {/* Title & Unit Toggle */}
          <div className="flex items-center justify-between relative z-10">
            <div className="min-w-0 pr-2">
              <span className="text-[10px] uppercase font-bold font-mono tracking-wider text-indigo-700 block">
                Local Weather
              </span>
              {locationName && (
                <span
                  className="text-[10px] text-[var(--text-muted)] font-sans font-medium truncate block max-w-[140px]"
                  title={locationName}
                >
                  {locationName}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsFahrenheit(!isFahrenheit)}
              className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-indigo-50 hover:bg-indigo-600 border border-indigo-200 hover:border-indigo-600 text-indigo-700 hover:text-white transition-all duration-200 cursor-pointer shrink-0"
              title={`Switch to ${isFahrenheit ? "Celsius" : "Fahrenheit"}`}
            >
              {isFahrenheit ? "°F" : "°C"}
            </button>
          </div>

          {/* Temperature & Condition Badge */}
          <div className="flex items-center justify-between gap-2 relative z-10">
            <div className="flex items-baseline gap-0.5">
              <span className="font-display font-bold text-2xl tracking-tight text-[var(--text)] leading-none">
                {isFahrenheit
                  ? `${weather.temperatureF}°`
                  : `${weather.temperatureC}°`}
              </span>
              <span className="text-[11px] font-mono font-semibold text-[var(--text-muted)]">
                {isFahrenheit ? "F" : "C"}
              </span>
            </div>

            <div
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${dec.themeClass}`}
            >
              {dec.icon}
              <span className="font-sans text-[10px] tracking-wide font-bold">
                {dec.condition}
              </span>
            </div>
          </div>

          {/* Atmospheric details */}
          <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[var(--border)] text-[10px] font-mono relative z-10">
            <div className="flex items-center gap-1.5 p-1.5 bg-[var(--surface2)] rounded-lg border border-[var(--border)]">
              <Droplets className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <div className="flex flex-col truncate">
                <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] leading-none">
                  Humid
                </span>
                <span className="text-[var(--text)] mt-0.5 leading-none font-bold">
                  {weather.humidity}%
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 p-1.5 bg-[var(--surface2)] rounded-lg border border-[var(--border)]">
              <Wind className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <div className="flex flex-col truncate">
                <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] leading-none">
                  Wind
                </span>
                <span className="text-[var(--text)] mt-0.5 leading-none font-bold">
                  {weather.windSpeed} mph
                </span>
              </div>
            </div>
          </div>

          {/* Forecast footer */}
          <div className="flex items-center justify-between text-[9px] font-mono text-[var(--text-muted)] select-none relative z-10">
            <span>
              Feels:{" "}
              {isFahrenheit
                ? `${weather.apparentTempF}°F`
                : `${weather.apparentTempC}°C`}
            </span>
            <span>{weather.time}</span>
          </div>
        </div>
      )}
    </div>
  );
}
