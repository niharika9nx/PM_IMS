import { useState } from 'react';
import { DailyTrendPoint } from '../../data/seedData';

interface SalesTrendChartProps {
  points: DailyTrendPoint[];
}

export function SalesTrendChart({ points }: SalesTrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const values = points.map((p) => p.revenue);
  const rawMax = Math.max(...values, 18000);
  const rawMin = Math.min(...values, 6000);
  const niceMax = Math.ceil(rawMax / 2000) * 2000;
  const niceMin = Math.max(0, Math.floor((rawMin - 2000) / 2000) * 2000);
  const span = Math.max(niceMax - niceMin, 4000);

  const chartTop = 26;
  const chartBottom = 166;
  const chartHeight = chartBottom - chartTop;
  const xStart = 86;
  const xEnd = 588;
  const xStep = points.length > 1 ? (xEnd - xStart) / (points.length - 1) : 0;

  const coords = points.map((p, idx) => {
    const x = xStart + idx * xStep;
    const ratio = (p.revenue - niceMin) / span;
    const y = chartBottom - ratio * chartHeight;
    return { x, y, ...p };
  });

  const polylineStr = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const polygonStr = `${polylineStr} ${xEnd},${chartBottom} ${xStart},${chartBottom}`;

  const gridLevels = [0, 1, 2, 3].map((idx) => {
    const y = chartTop + (idx * chartHeight) / 3;
    const val = niceMax - (idx * span) / 3;
    return {
      y,
      isBase: idx === 3,
      label: val >= 1000 ? `$${Math.round(val / 1000)}K` : `$${Math.round(val)}`,
    };
  });

  return (
    <div className="w-full overflow-x-auto scroll-smooth-touch">
      <svg
        viewBox="0 0 640 214"
        className="w-full h-48 sm:h-52 lg:h-56 min-w-[380px]"
        role="img"
        aria-label="Branch daily sales trend chart"
      >
        <defs>
          <pattern
            id="orangeHatch"
            width="8"
            height="8"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line x1="0" y1="0" x2="0" y2="8" stroke="#111111" strokeWidth="1" strokeOpacity="0.1" />
          </pattern>
        </defs>

        {gridLevels.map((g) => (
          <g key={g.y}>
            <line
              x1="50"
              y1={g.y}
              x2="620"
              y2={g.y}
              stroke="#DFDCD2"
              strokeWidth="1"
              strokeDasharray={g.isBase ? undefined : '4 5'}
            />
            <text
              x="42"
              y={g.y + 4}
              textAnchor="end"
              fill="#59564E"
              fontFamily="JetBrains Mono, monospace"
              fontSize="11"
            >
              {g.label}
            </text>
          </g>
        ))}

        {/* Solid vibrant orange translucent band with subtle geometric hatch overlay */}
        <polygon points={polygonStr} fill="#FF914D" fillOpacity="0.32" />
        <polygon points={polygonStr} fill="url(#orangeHatch)" />

        {/* Bold editorial black line */}
        <polyline
          points={polylineStr}
          fill="none"
          stroke="#111111"
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {coords.map((c, idx) => {
          const isLast = idx === coords.length - 1;
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={c.date}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <circle cx={c.x} cy={c.y} r="20" fill="transparent" />
              {isLast && (
                <line
                  x1={c.x}
                  y1={c.y}
                  x2={c.x}
                  y2={chartBottom}
                  stroke="#111111"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.45"
                />
              )}
              <circle
                cx={c.x}
                cy={c.y}
                r={isHovered ? 8 : isLast ? 7 : 5}
                fill={isLast ? '#F5EF00' : isHovered ? '#FF914D' : '#111111'}
                stroke="#111111"
                strokeWidth="2"
              />
              <text
                x={c.x}
                y="196"
                fill={isLast || isHovered ? '#111111' : '#59564E'}
                fontFamily="DM Sans, sans-serif"
                fontSize="12"
                fontWeight={isLast || isHovered ? '600' : '400'}
                textAnchor="middle"
              >
                {c.date}
              </text>
              {isHovered && (
                <g
                  transform={`translate(${Math.min(Math.max(c.x - 56, 52), 508)}, ${Math.max(
                    c.y - 50,
                    4
                  )})`}
                >
                  <rect width="112" height="40" rx="12" fill="#111111" />
                  <text
                    x="56"
                    y="17"
                    textAnchor="middle"
                    fill="#F5EF00"
                    fontFamily="JetBrains Mono, monospace"
                    fontSize="12"
                    fontWeight="600"
                  >
                    ${c.revenue.toLocaleString()}
                  </text>
                  <text
                    x="56"
                    y="32"
                    textAnchor="middle"
                    fill="#F2F0E7"
                    fontFamily="DM Sans, sans-serif"
                    fontSize="10"
                  >
                    {c.transactions} transactions
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
