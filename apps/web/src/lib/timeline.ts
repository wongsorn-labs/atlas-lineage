import type { GroupNode, KnowledgeGroup, KnowledgePeriod } from '@wongsorn-labs/atlas-lineage-shared';

export interface TimelineRange {
  min: number;
  max: number;
}

/**
 * Year range shown on the axis. It always ends at the current year, and starts at the earliest
 * period or ten years ago, whichever is earlier, so a few recent periods are still readable.
 */
export function timelineRange(periods: KnowledgePeriod[], currentYear: number): TimelineRange {
  return { min: Math.min(currentYear - 10, ...periods.map((p) => p.fromYear)), max: currentYear };
}

/** Width in percent below which a card could not be seen or tapped. */
const MIN_WIDTH = 4;

/** Left and width as percentages of the axis. Ongoing periods, and any that end in the future, run to its end. */
export function periodPosition(period: KnowledgePeriod, range: TimelineRange): { left: number; width: number } {
  const total = Math.max(1, range.max - range.min);
  const end = Math.min(period.toYear ?? range.max, range.max);
  const left = Math.min(((period.fromYear - range.min) / total) * 100, 100 - MIN_WIDTH);
  const width = Math.max(((end - period.fromYear) / total) * 100, MIN_WIDTH);
  return { left, width: Math.min(width, 100 - left) };
}

/** Groups periods by group id, earliest start first within each group. */
export function groupLanes(periods: KnowledgePeriod[]): Map<number, KnowledgePeriod[]> {
  const lanes = new Map<number, KnowledgePeriod[]>();
  for (const p of periods) lanes.set(p.groupId, [...(lanes.get(p.groupId) ?? []), p]);
  for (const list of lanes.values()) list.sort((a, b) => a.fromYear - b.fromYear);
  return lanes;
}

/** Decade ticks inside the range, e.g. 2540, 2550, ... */
export function decadeTicks(range: TimelineRange): number[] {
  const first = Math.ceil(range.min / 10) * 10;
  const ticks: number[] = [];
  for (let y = first; y <= range.max; y += 10) ticks.push(y);
  return ticks;
}

/**
 * Every group id in the order to save after the groups in `siblings` were rearranged: the top-level
 * groups when `parentId` is null, otherwise that group's subgroups. Subgroups follow their parent.
 */
export function orderAfterMove(tree: GroupNode<KnowledgeGroup>[], parentId: number | null, siblings: number[]): number[] {
  const nodes = parentId === null ? siblings.flatMap((id) => tree.filter((n) => n.group.id === id)) : tree;
  return nodes.flatMap(({ group, children }) => [
    group.id,
    ...(group.id === parentId ? siblings : children.map((c) => c.id)),
  ]);
}

/** The years written on the axis: its last year, and each decade that leaves room for it. */
export function axisYears(range: TimelineRange): number[] {
  const room = (range.max - range.min) * 0.06;
  return [...decadeTicks(range).filter((y) => range.max - y >= room), range.max];
}
