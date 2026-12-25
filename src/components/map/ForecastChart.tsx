/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";

export interface DailyForecastPoint {
  date: string;
  label: string;
  fullLabel: string;
  weatherCode: number;
  maxC: number;
  maxF: number;
  minC: number;
  minF: number;
  precipProbability: number | null;
  maxWindMph: number | null;
}

interface ForecastChartProps {
  days: DailyForecastPoint[];
  isFahrenheit: boolean;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function buildAreaPath(
  highPoints: Array<{ x: number; y: number }>,
  lowPoints: Array<{ x: number; y: number }>,
): string {
  if (highPoints.length === 0 || lowPoints.length === 0) return "";
  const top = buildSmoothPath(highPoints);
  const reversedLow = [...lowPoints].reverse();
  let bottom = ` L ${reversedLow[0].x.toFixed(1)} ${reversedLow[0].y.toFixed(1)}`;
  for (let i = 0; i < reversedLow.length - 1; i += 1) {
    const p0 = reversedLow[i];
    const p1 = reversedLow[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    bottom += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return `${top}${bottom} Z`;
}

export default function ForecastChart({
  days,
  isFahrenheit,
  selectedIndex,
  onSelectIndex,
}: ForecastChartProps) {
  if (days.length === 0) return null;

  const width = 280;
  const height = 104;
  const padLeft = 28;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 14;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const highs = days.map((d) => (isFahrenheit ? d.maxF : d.maxC));
  const lows = days.map((d) => (isFahrenheit ? d.minF : d.minC));
  const rawMax = Math.max(...highs);
  const rawMin = Math.min(...lows);
  const padding = Math.max(2, Math.round((rawMax - rawMin) * 0.15));
  const domainMax = rawMax + padding;
  const domainMin = rawMin - padding;
  const span = Math.max(1, domainMax - domainMin);

  const getX = (index: number) =>
    days.length === 1
      ? padLeft + plotW / 2
      : padLeft + (index / (days.length - 1)) * plotW;

  const getY = (temp: number) => padTop + ((domainMax - temp) / span) * plotH;

  const highPoints = highs.map((t, i) => ({ x: getX(i), y: getY(t) }));
  const lowPoints = lows.map((t, i) => ({ x: getX(i), y: getY(t) }));

  const highPath = buildSmoothPath(highPoints);
  const lowPath = buildSmoothPath(lowPoints);
  const rangeAreaPath = buildAreaPath(highPoints, lowPoints);

  const midValue = Math.round((rawMax + rawMin) / 2);
  const clampedIdx = Math.min(Math.max(selectedIndex, 0), days.length - 1);
  const activeHigh = highPoints[clampedIdx];
  const activeLow = lowPoints[clampedIdx];
  const colWidth = days.length > 1 ? plotW / (days.length - 1) : plotW;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span className="font-medium text-[var(--text)]">5-day trend</span>
        <div className="flex items-center gap-3 font-sans">
          <span className="inline-flex items-center gap-1">
            <span
              className="inline-block w-2.5 h-0.5 rounded-full bg-[var(--accent2)]"
              aria-hidden="true"
            />
            <span>High</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="inline-block w-2.5 h-0.5 rounded-full bg-[var(--accent)]"
              aria-hidden="true"
            />
            <span>Low</span>
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto block overflow-visible"
        role="img"
        aria-label={`5-day temperature forecast ranging from ${rawMin} to ${rawMax} degrees ${isFahrenheit ? "Fahrenheit" : "Celsius"}`}
      >
        <defs>
          <linearGradient id="mg-temp-range-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4338ca" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        {/* Horizontal reference lines */}
        {[rawMax, midValue, rawMin].map((val, idx) => {
          const y = getY(val);
          return (
            <g key={`grid-${idx}-${val}`}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#e2e8f0"
                strokeWidth="1"
                strokeDasharray={idx === 1 ? "2,3" : undefined}
              />
              <text
                x={padLeft - 5}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-500 text-[9px] font-mono tabular-nums"
              >
                {val}°
              </text>
            </g>
          );
        })}

        {/* Active day vertical guide */}
        <line
          x1={activeHigh.x}
          y1={padTop - 4}
          x2={activeHigh.x}
          y2={height - padBottom + 4}
          stroke="#cbd5e1"
          strokeWidth="1"
          strokeDasharray="2,2"
        />

        {/* High-to-Low temperature range ribbon */}
        <path d={rangeAreaPath} fill="url(#mg-temp-range-fill)" />

        {/* Low curve */}
        <path
          d={lowPath}
          fill="none"
          stroke="#0f766e"
          strokeWidth="1.75"
          strokeLinecap="round"
        />

        {/* High curve */}
        <path
          d={highPath}
          fill="none"
          stroke="#4338ca"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Data points & labels for active day */}
        {days.map((day, idx) => {
          const hp = highPoints[idx];
          const lp = lowPoints[idx];
          const isActive = idx === clampedIdx;
          const highVal = highs[idx];
          const lowVal = lows[idx];

          return (
            <g key={day.date}>
              {/* Subtle value label for active day */}
              {isActive && (
                <>
                  <text
                    x={hp.x}
                    y={Math.max(9, hp.y - 7)}
                    textAnchor="middle"
                    className="fill-indigo-800 text-[9.5px] font-mono font-semibold tabular-nums"
                  >
                    {highVal}°
                  </text>
                  <text
                    x={lp.x}
                    y={Math.min(height - 2, lp.y + 12)}
                    textAnchor="middle"
                    className="fill-teal-800 text-[9px] font-mono font-medium tabular-nums"
                  >
                    {lowVal}°
                  </text>
                </>
              )}

              {/* Low node */}
              <circle
                cx={lp.x}
                cy={lp.y}
                r={isActive ? 4 : 2.5}
                fill={isActive ? "#0f766e" : "#ffffff"}
                stroke="#0f766e"
                strokeWidth="1.5"
              />

              {/* High node */}
              <circle
                cx={hp.x}
                cy={hp.y}
                r={isActive ? 4.5 : 3}
                fill={isActive ? "#4338ca" : "#ffffff"}
                stroke="#4338ca"
                strokeWidth="1.75"
              />

              {/* Invisible interactive column hit area */}
              <rect
                x={hp.x - colWidth / 2}
                y={0}
                width={colWidth}
                height={height}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => onSelectIndex(idx)}
                onClick={() => onSelectIndex(idx)}
              >
                <title>
                  {`${day.fullLabel}: High ${highVal}°, Low ${lowVal}°${day.precipProbability !== null ? `, ${day.precipProbability}% precip` : ""}`}
                </title>
              </rect>
            </g>
          );
        })}

        {/* Active highlight rings (non-blocking) */}
        <circle
          cx={activeHigh.x}
          cy={activeHigh.y}
          r={7.5}
          fill="none"
          stroke="#4338ca"
          strokeOpacity="0.22"
          strokeWidth="2"
          className="pointer-events-none"
        />
        <circle
          cx={activeLow.x}
          cy={activeLow.y}
          r={6.5}
          fill="none"
          stroke="#0f766e"
          strokeOpacity="0.22"
          strokeWidth="2"
          className="pointer-events-none"
        />
      </svg>
    </div>
  );
}
