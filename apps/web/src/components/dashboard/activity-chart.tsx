"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  type ActivityCategory,
} from "@life-dash/shared";
import { format, parseISO } from "date-fns";

const tooltipStyle = {
  backgroundColor: "hsl(222 20% 12%)",
  border: "1px solid hsl(222 15% 20%)",
  borderRadius: "8px",
  fontSize: "12px",
};

export function ActivityOverTimeChart({
  data,
  title = "Activity over time",
}: {
  data: Array<{ date: string; events: number }>;
  title?: string;
}) {
  const chartData = data.map((d) => ({
    ...d,
    label: format(parseISO(d.date), "MMM d"),
  }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="h-64">
        {data.every((d) => d.events === 0) ? (
          <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
            No activity in this range
          </p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="eventFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 15% 18%)" />
              <XAxis
                dataKey="label"
                tick={{ fill: "hsl(215 15% 55%)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "hsl(215 15% 55%)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={28}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Area
                type="monotone"
                dataKey="events"
                stroke="#3b82f6"
                fill="url(#eventFill)"
                strokeWidth={2}
                name="Events"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function ActivityByDayChart({
  data,
}: {
  data: Array<{ date: string; events: number }>;
}) {
  const chartData = data.map((d) => ({
    ...d,
    label: format(parseISO(d.date), "EEE"),
  }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Activity by day
        </CardTitle>
      </CardHeader>
      <CardContent className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 15% 18%)" />
            <XAxis
              dataKey="label"
              tick={{ fill: "hsl(215 15% 55%)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tick={{ fill: "hsl(215 15% 55%)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={28}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="events" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Events" />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

export function CategoryDonut({
  data,
}: {
  data: Array<{ category: string; count: number; percent: number }>;
}) {
  const chartData = data.map((d) => ({
    name: CATEGORY_LABELS[d.category as ActivityCategory] ?? d.category,
    value: d.count,
    color: CATEGORY_COLORS[d.category as ActivityCategory] ?? "#6b7280",
  }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Activity by category
        </CardTitle>
      </CardHeader>
      <CardContent className="h-64">
        {chartData.length === 0 ? (
          <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
            No data
          </p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={85}
                paddingAngle={2}
              >
                {chartData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function HourlyHeatmap({
  hourly,
  daily,
}: {
  hourly: Record<string, number>;
  daily: Array<{ date: string; events: number }>;
}) {
  // Simplified: show hour-of-day intensity bar for selected range
  const hours = Array.from({ length: 24 }, (_, i) =>
    i.toString().padStart(2, "0")
  );
  const max = Math.max(1, ...hours.map((h) => hourly[h] ?? 0));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Activity by hour
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-12 gap-1 sm:grid-cols-24">
          {hours.map((h) => {
            const count = hourly[h] ?? 0;
            const intensity = count / max;
            return (
              <div key={h} className="flex flex-col items-center gap-1">
                <div
                  className="h-10 w-full rounded-sm transition-colors"
                  style={{
                    backgroundColor:
                      count === 0
                        ? "hsl(222 15% 14%)"
                        : `rgba(59, 130, 246, ${0.15 + intensity * 0.85})`,
                  }}
                  title={`${h}:00 — ${count} events`}
                />
                {Number(h) % 3 === 0 && (
                  <span className="text-[10px] text-muted-foreground">
                    {Number(h)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Hour of day across {daily.length} days in range. Darker = more events.
        </p>
      </CardContent>
    </Card>
  );
}
