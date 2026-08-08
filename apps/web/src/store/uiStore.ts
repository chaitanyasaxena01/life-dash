"use client";

import { create } from "zustand";
import type { DateRangePreset } from "@life-dash/shared";

interface UIState {
  datePreset: DateRangePreset;
  customStart: string | null;
  customEnd: string | null;
  setDatePreset: (preset: DateRangePreset) => void;
  setCustomRange: (start: string, end: string) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  selectedEventId: string | null;
  setSelectedEventId: (id: string | null) => void;
}

export const useUIStore = create<UIState>((set) => ({
  datePreset: "this_week",
  customStart: null,
  customEnd: null,
  setDatePreset: (preset) => set({ datePreset: preset }),
  setCustomRange: (start, end) =>
    set({ customStart: start, customEnd: end, datePreset: "custom" }),
  sidebarOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  selectedEventId: null,
  setSelectedEventId: (id) => set({ selectedEventId: id }),
}));
