import { describe, expect, it } from 'vitest';
import { groupTree, type KnowledgeGroup, type KnowledgePeriod } from '@wongsorn-labs/atlas-lineage-shared';
import { axisYears, decadeTicks, groupLanes, orderAfterMove, periodPosition, timelineRange } from './timeline';

const p = (over: Partial<KnowledgePeriod>): KnowledgePeriod => ({
  id: 1, treeId: 1, personId: 1, groupId: 1, groupName: 'เพื่อน', fromYear: 2550, toYear: 2556, createdAt: '', ...over,
});

describe('timelineRange', () => {
  it('falls back to the last ten years when there are no periods', () => {
    expect(timelineRange([], 2026)).toEqual({ min: 2016, max: 2026 });
  });

  it('covers the earliest start and extends to the current year', () => {
    expect(timelineRange([p({ fromYear: 1997, toYear: 2003 })], 2026)).toEqual({ min: 1997, max: 2026 });
  });

  it('keeps at least ten years of axis by starting earlier, never by running past this year', () => {
    expect(timelineRange([p({ fromYear: 2022, toYear: null })], 2026)).toEqual({ min: 2016, max: 2026 });
    expect(timelineRange([p({ fromYear: 2010, toYear: 2040 })], 2026)).toEqual({ min: 2010, max: 2026 });
  });
});

describe('periodPosition', () => {
  const range = { min: 2540, max: 2560 };

  it('places a closed period by its years', () => {
    expect(periodPosition(p({ fromYear: 2550, toYear: 2560 }), range)).toEqual({ left: 50, width: 50 });
  });

  it('runs an ongoing period to the end of the axis', () => {
    expect(periodPosition(p({ fromYear: 2550, toYear: null }), range)).toEqual({ left: 50, width: 50 });
  });

  it('never runs past the axis and keeps a visible minimum width', () => {
    const pos = periodPosition(p({ fromYear: 2559, toYear: 2559 }), range);
    expect(pos.width).toBeGreaterThanOrEqual(4);
    expect(pos.left + pos.width).toBeLessThanOrEqual(100);
  });
});

describe('periods past the end of the axis', () => {
  const range = { min: 2010, max: 2020 };

  it('are cut off at its end, and stay visible when they start after it', () => {
    expect(periodPosition(p({ fromYear: 2015, toYear: 2040 }), range)).toEqual({ left: 50, width: 50 });
    expect(periodPosition(p({ fromYear: 2030, toYear: 2040 }), range)).toEqual({ left: 96, width: 4 });
  });
});

describe('axisYears', () => {
  it('ends with the last year, and drops a decade too close to it', () => {
    expect(axisYears({ min: 1996, max: 2026 })).toEqual([2000, 2010, 2020, 2026]);
    expect(axisYears({ min: 1971, max: 2021 })).toEqual([1980, 1990, 2000, 2010, 2021]);
    expect(axisYears({ min: 2010, max: 2020 })).toEqual([2010, 2020]);
  });
});

describe('groupLanes', () => {
  it('groups by name and sorts each lane by start year', () => {
    const lanes = groupLanes([
      p({ id: 1, groupId: 10, groupName: 'ครู', fromYear: 2555 }),
      p({ id: 2, groupId: 20, groupName: 'เพื่อน', fromYear: 2552 }),
      p({ id: 3, groupId: 20, groupName: 'เพื่อน', fromYear: 2550 }),
    ]);
    expect([...lanes.keys()]).toEqual([10, 20]);
    expect(lanes.get(20)!.map((x) => x.id)).toEqual([3, 2]);
  });
});

describe('decadeTicks', () => {
  it('lists each decade inside the range', () => {
    expect(decadeTicks({ min: 2543, max: 2565 })).toEqual([2550, 2560]);
  });
});

describe('orderAfterMove', () => {
  const g = (id: number, parentId: number | null): KnowledgeGroup => ({ id, name: String(id), sortOrder: 0, parentId });
  const tree = groupTree([g(1, null), g(2, null), g(3, 1), g(4, 1)]);

  it('carries subgroups along with their group', () => {
    expect(orderAfterMove(tree, null, [2, 1])).toEqual([2, 1, 3, 4]);
  });

  it('reorders only the subgroups of one group', () => {
    expect(orderAfterMove(tree, 1, [4, 3])).toEqual([1, 4, 3, 2]);
  });

  it('keeps a group in sight when its parent is missing or is a subgroup itself', () => {
    expect(groupTree([g(1, 9), g(2, null), g(3, 2), g(4, 3)]).map((n) => n.group.id)).toEqual([1, 2, 4]);
  });
});
