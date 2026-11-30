import type { KnowledgePeriod } from '@wongsorn-labs/atlas-lineage-shared';

export interface TimelineRange {
  min: number;
  max: number;
}

/**
 * Year range shown on the axis: covers every period, always spans at least
 * ten years so one short period is still readable, and ends no earlier than
 * the current year.
 */
export function timelineRange(periods: KnowledgePeriod[], currentYear: number): TimelineRange {
  if (periods.length === 0) return { min: currentYear - 10, max: currentYear };
  const min = Math.min(...periods.map((p) => p.fromYear));
  const max = Math.max(currentYear, ...periods.map((p) => p.toYear ?? p.fromYear));
  const span = max - min;
  return span >= 10 ? { min, max } : { min, max: min + 10 };
}

/** Left and width as percentages of the axis. Ongoing periods run to the axis end. */
export function periodPosition(period: KnowledgePeriod, range: TimelineRange): { left: number; width: number } {
  const total = Math.max(1, range.max - range.min);
  const end = period.toYear ?? range.max;
  const left = ((period.fromYear - range.min) / total) * 100;
  const width = Math.max(((end - period.fromYear) / total) * 100, 4);
  return { left, width: Math.min(width, 100 - left) };
}

/** Groups periods by group id, earliest start first within each group. */
export function groupLanes(periods: KnowledgePeriod[]): Map<number, KnowledgePeriod[]> {
  const lanes = new Map<number, KnowledgePeriod[]>();
  for (const p of periods) lanes.set(p.groupId, [...(lanes.get(p.groupId) ?? []), p]);
  for (const list of lanes.values()) list.sort((a, b) => a.fromYear - b.fromYear);
  return lanes;
}

export type GuideDensity = 'off' | 'decade' | 'fiveYears' | 'year';

export const GUIDE_DENSITIES: GuideDensity[] = ['off', 'decade', 'fiveYears', 'year'];
export const DEFAULT_GUIDE_DENSITY: GuideDensity = 'decade';
const GUIDE_STORAGE_KEY = 'timelineGuides';
const GUIDE_STEP: Record<Exclude<GuideDensity, 'off'>, number> = { decade: 10, fiveYears: 5, year: 1 };

/** Years inside the range that are multiples of `step`. */
export function yearTicks(range: TimelineRange, step: number): number[] {
  const first = Math.ceil(range.min / step) * step;
  const ticks: number[] = [];
  for (let y = first; y <= range.max; y += step) ticks.push(y);
  return ticks;
}

/** Years that get a vertical guide line. Nothing when guides are off. */
export function guideTicks(range: TimelineRange, density: GuideDensity): number[] {
  return density === 'off' ? [] : yearTicks(range, GUIDE_STEP[density]);
}

/**
 * Years that get a label on the axis. Labels follow the guide spacing but never get closer than
 * `minLabelPx`, so a line for every year does not become a row of overlapping numbers.
 */
export function labelTicks(range: TimelineRange, density: GuideDensity, widthPx = 720, minLabelPx = 44): number[] {
  const wanted = density === 'off' ? 10 : GUIDE_STEP[density];
  const span = Math.max(1, range.max - range.min);
  const step = [1, 5, 10].find((s) => s >= wanted && (widthPx / span) * s >= minLabelPx) ?? 10;
  return yearTicks(range, Math.max(step, wanted));
}

export function loadGuideDensity(): GuideDensity {
  try {
    const saved = localStorage.getItem(GUIDE_STORAGE_KEY);
    return GUIDE_DENSITIES.includes(saved as GuideDensity) ? (saved as GuideDensity) : DEFAULT_GUIDE_DENSITY;
  } catch {
    return DEFAULT_GUIDE_DENSITY;
  }
}

export function saveGuideDensity(density: GuideDensity) {
  try {
    localStorage.setItem(GUIDE_STORAGE_KEY, density);
  } catch {
    // Storage can be blocked; the choice then lasts until the page closes.
  }
}
