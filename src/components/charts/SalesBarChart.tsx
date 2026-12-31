import { useState } from 'react';
import { ADMIN_CHART_DATA, SalesBarDatum } from '../../data/seedData';
import { ChartPeriod } from '../../types/ims';

interface SalesBarChartProps {
  period: ChartPeriod;
  currentMonthDelta?: number;
}

export function SalesBarChart({ period, currentMonthDelta = 0 }: SalesBarChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const config = ADMIN_CHART_DATA[period];

  const bars: SalesBarDatum[] = config.bars.map((b, idx) => {
    if (idx === config.bars.length - 1 && period === '6M' && currentMonthDelta > 0) {
      const nextVal = b.value + currentMonthDelta;
      return {
        ...b,
        value: nextVal,
        displayValue: `$${(nextVal / 1000000).toFixed(2)}M`,
      };
    }
    return b;
  });

  const maxValue = Math.max(config.maxValue, ...bars.map((b) => b.value * 1.08));
  const chartTop = 28;
  const chartBottom = 176;
  const chartHeight = chartBottom - chartTop;
  const leftEdge = 68;
  const rightEdge = 616;
  const step = (rightEdge - leftEdge) / bars.length;
  const barWidth = Math.min(54, step * 0.62);

  const gridYs = [28, 77, 126, 176];

  return (
    <div className="relative w-full overflow-x-auto scroll-smooth-touch">
      <svg
        viewBox="0 0 640 226"
        className="w-full h-48 sm:h-56 lg:h-60 min-w-[380px]"
        role="img"
        aria-label="Consolidated sales bar chart"
      >
        {gridYs.map((y, idx) => (
          <g key={y}>
            <line
              x1="54"
              y1={y}
              x2="624"
              y2={y}
              stroke="#DFDCD2"
              strokeWidth="1"
              strokeDasharray={idx === 3 ? undefined : '4 5'}
            />
            <text
              x="46"
              y={y + 4}
              textAnchor="end"
              fill="#59564E"
              fontFamily="JetBrains Mono, monospace"
              fontSize="11"
            >
              {config.yTicks[idx]?.label}
            </text>
          </g>
        ))}

        {bars.map((bar, idx) => {
          const cx = leftEdge + step * idx + step / 2;
          const x = cx - barWidth / 2;
          const h = Math.max(16, Math.round((bar.value / maxValue) * chartHeight));
          const y = chartBottom - h;

          const fill = bar.isCurrent
            ? '#F5EF00'
            : bar.isRecent
            ? '#FF914D'
            : hoveredIdx === idx
            ? '#FF914D'
            : '#111111';

          const stroke = bar.isCurrent ? '#111111' : 'none';
          const strokeWidth = bar.isCurrent ? 1.5 : 0;

          return (
            <g
              key={bar.label}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <rect
                x={x}
                y={chartTop}
                width={barWidth}
                height={chartHeight}
                fill="transparent"
              />
              {/* Subtle geometric dot inside tallest current bar */}
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={h}
                rx="14"
                fill={fill}
                stroke={stroke}
                strokeWidth={strokeWidth}
                className="transition-colors duration-150"
              />
              {bar.isCurrent && (
                <circle
                  cx={cx}
                  cy={y + 14}
                  r="4"
                  fill="#111111"
                />
              )}
              {bar.isRecent && (
                <line
                  x1={x + 12}
                  y1={y + 12}
                  x2={x + barWidth - 12}
                  y2={y + 12}
                  stroke="#111111"
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity="0.35"
                />
              )}
              <text
                x={cx}
                y="206"
                fill={bar.isCurrent || hoveredIdx === idx ? '#111111' : '#59564E'}
                fontFamily="DM Sans, sans-serif"
                fontSize="12"
                fontWeight={bar.isCurrent || hoveredIdx === idx ? '600' : '400'}
                textAnchor="middle"
              >
                {bar.label}
              </text>
              {hoveredIdx === idx && (
                <g
                  transform={`translate(${Math.min(Math.max(cx - 58, 56), 500)}, ${Math.max(
                    y - 48,
                    4
                  )})`}
                >
                  <rect width="116" height="40" rx="12" fill="#111111" />
                  <text
                    x="58"
                    y="17"
                    textAnchor="middle"
                    fill="#F5EF00"
                    fontFamily="JetBrains Mono, monospace"
                    fontSize="12"
                    fontWeight="600"
                  >
                    {bar.displayValue}
                  </text>
                  <text
                    x="58"
                    y="32"
                    textAnchor="middle"
                    fill="#F2F0E7"
                    fontFamily="DM Sans, sans-serif"
                    fontSize="10"
                  >
                    {bar.orders.toLocaleString()} orders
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
