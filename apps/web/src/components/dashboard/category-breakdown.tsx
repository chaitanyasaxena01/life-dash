"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  type ActivityCategory,
} from "@life-dash/shared";
import { formatPercentChange } from "@/lib/utils";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";

interface CategoryStat {
  category: ActivityCategory | string;
  count: number;
  percent: number;
  changePercent: number | null;
}

export function CategoryBreakdown({
  items,
  title = "What did I spend time on?",
}: {
  items: CategoryStat[];
  title?: string;
}) {
  if (items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No activity yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Stacked bar */}
        <div className="flex h-3 overflow-hidden rounded-full bg-muted">
          {items.map((item) => (
            <div
              key={item.category}
              style={{
                width: `${item.percent}%`,
                backgroundColor:
                  CATEGORY_COLORS[item.category as ActivityCategory] ??
                  "#6b7280",
              }}
              title={`${item.category}: ${item.percent}%`}
            />
          ))}
        </div>

        <ul className="space-y-2.5">
          {items.map((item) => {
            const label =
              CATEGORY_LABELS[item.category as ActivityCategory] ??
              item.category;
            const color =
              CATEGORY_COLORS[item.category as ActivityCategory] ?? "#6b7280";
            const change = item.changePercent;

            return (
              <li
                key={item.category}
                className="flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span>{label}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {item.count} events · {item.percent}%
                  </span>
                </div>
                {change != null && (
                  <span
                    className={
                      change > 0
                        ? "flex items-center gap-0.5 text-emerald-400"
                        : change < 0
                          ? "flex items-center gap-0.5 text-rose-400"
                          : "flex items-center gap-0.5 text-muted-foreground"
                    }
                  >
                    {change > 0 ? (
                      <TrendingUp className="h-3.5 w-3.5" />
                    ) : change < 0 ? (
                      <TrendingDown className="h-3.5 w-3.5" />
                    ) : (
                      <Minus className="h-3.5 w-3.5" />
                    )}
                    {formatPercentChange(change)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
