/**
 * The two Recharts charts on the overview. Loaded on demand, so the landing
 * page and sign-in never download the charting library.
 */

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts";
import type {
  NameType,
  ValueType,
} from "recharts/types/component/DefaultTooltipContent";

import type { Bucket, SeriesKey } from "./metrics";
import { SERIES } from "./metrics";

/** Chart colours come from the CSS tokens, so there is one source of truth. */
function useTokens() {
  return useMemo(() => {
    const style = getComputedStyle(document.documentElement);
    const read = (name: string) => style.getPropertyValue(name).trim();
    return {
      recovered: read("--dash-indigo"),
      open: read("--dash-indigo-tint"),
      stopped: read("--dash-coral"),
      grid: read("--dash-hairline"),
      axis: read("--dash-muted"),
      area: read("--dash-indigo"),
    };
  }, []);
}

type Colors = ReturnType<typeof useTokens>;

const AXIS_TICK = { fontSize: 12 } as const;

function tickEvery(count: number): number {
  if (count <= 8) return 0;
  if (count <= 14) return 1;
  return Math.ceil(count / 7) - 1;
}

interface ShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  payload?: Bucket;
}

/** A bar segment that is rounded on top only when nothing is stacked above it. */
function segment(key: SeriesKey) {
  return function Segment(raw: unknown) {
    const {
      x = 0,
      y = 0,
      width = 0,
      height = 0,
      fill,
      payload,
    } = raw as ShapeProps;
    if (height <= 0 || width <= 0) return <g />;
    const r = payload?.top === key ? Math.min(6, width / 2, height) : 0;
    const d = `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`;
    return <path d={d} fill={fill} />;
  };
}

function ActivityTooltip({
  active,
  payload,
}: TooltipContentProps<ValueType, NameType>) {
  const bucket = payload?.[0]?.payload as Bucket | undefined;
  if (!active || !bucket) return null;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">{bucket.full}</p>
      <ul>
        {SERIES.map((series) => (
          <li key={series.key}>
            <span
              className={`swatch series-${series.key}`}
              aria-hidden="true"
            />
            {series.label}
            <b>{bucket[series.key]}</b>
          </li>
        ))}
      </ul>
      <p className="chart-tooltip-foot">
        {bucket.total} {bucket.total === 1 ? "incident" : "incidents"} ·{" "}
        {bucket.failed} failed requests
      </p>
    </div>
  );
}

export function ActivityChart({ buckets }: { buckets: Bucket[] }) {
  const colors = useTokens();
  const [hidden, setHidden] = useState<ReadonlySet<SeriesKey>>(new Set());
  const empty = buckets.every((bucket) => bucket.total === 0);

  // Recompute the caps for whatever is still visible.
  const data = useMemo(
    () =>
      buckets.map((bucket) => ({
        ...bucket,
        top:
          [...SERIES]
            .reverse()
            .find((series) => !hidden.has(series.key) && bucket[series.key] > 0)
            ?.key ?? null,
      })),
    [buckets, hidden],
  );

  const toggle = (key: SeriesKey) =>
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <>
      <div
        className="chart-legend"
        role="group"
        aria-label="Show or hide a series"
      >
        {SERIES.map((series) => (
          <button
            key={series.key}
            type="button"
            className="legend-toggle"
            aria-pressed={!hidden.has(series.key)}
            onClick={() => toggle(series.key)}
          >
            <span
              className={`swatch series-${series.key}`}
              aria-hidden="true"
            />
            {series.label}
          </button>
        ))}
      </div>
      <div className="chart-frame">
        {empty && (
          <p className="chart-empty">
            No incidents match these filters in this period.
          </p>
        )}
        <div className="chart-fill">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 4, bottom: 0, left: -18 }}
              barCategoryGap="28%"
            >
              <CartesianGrid vertical={false} stroke={colors.grid} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ ...AXIS_TICK, fill: colors.axis }}
                interval={tickEvery(buckets.length)}
                tickMargin={8}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ ...AXIS_TICK, fill: colors.axis }}
                width={44}
              />
              <Tooltip
                content={ActivityTooltip}
                cursor={{ fill: colors.grid, opacity: 0.6 }}
              />
              {SERIES.map((series) => (
                <Bar
                  key={series.key}
                  dataKey={series.key}
                  name={series.label}
                  stackId="incidents"
                  fill={colors[series.key as keyof Colors]}
                  hide={hidden.has(series.key)}
                  shape={segment(series.key)}
                  maxBarSize={36}
                  animationDuration={500}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  );
}

function TrendTooltip({
  active,
  payload,
}: TooltipContentProps<ValueType, NameType>) {
  const bucket = payload?.[0]?.payload as Bucket | undefined;
  if (!active || !bucket) return null;
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">{bucket.full}</p>
      <p className="chart-tooltip-foot">
        <b>{bucket.failed}</b> failed requests
      </p>
    </div>
  );
}

export function FailedTrend({ buckets }: { buckets: Bucket[] }) {
  const colors = useTokens();
  return (
    <ResponsiveContainer width="100%" height={120}>
      <AreaChart
        data={buckets}
        margin={{ top: 6, right: 2, bottom: 0, left: 2 }}
      >
        <defs>
          <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colors.area} stopOpacity={0.24} />
            <stop offset="100%" stopColor={colors.area} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis dataKey="label" hide />
        <YAxis hide allowDecimals={false} domain={[0, "dataMax + 1"]} />
        <Tooltip content={TrendTooltip} cursor={{ stroke: colors.grid }} />
        <Area
          type="monotone"
          dataKey="failed"
          name="Failed requests"
          stroke={colors.area}
          strokeWidth={2}
          fill="url(#trend-fill)"
          animationDuration={600}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
