"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DATE_RANGE_PRESETS, type DateRangePreset } from "@life-dash/shared";
import { PRESET_LABELS } from "@/lib/dates";
import { formatDateLabel } from "@/lib/dates";
import { CalendarDays } from "lucide-react";

interface DateRangeSelectorProps {
  value: DateRangePreset;
  rangeLabel?: string;
}

export function DateRangeSelector({
  value,
  rangeLabel,
}: DateRangeSelectorProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onChange(preset: DateRangePreset) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("range", preset);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <CalendarDays className="h-4 w-4" />
        {rangeLabel ?? formatDateLabel(new Date())}
      </div>
      <Select
        value={value}
        onValueChange={(v) => onChange(v as DateRangePreset)}
      >
        <SelectTrigger className="w-[160px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {DATE_RANGE_PRESETS.filter((p) => p !== "custom").map((preset) => (
            <SelectItem key={preset} value={preset}>
              {PRESET_LABELS[preset]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
