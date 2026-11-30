import { describe, expect, it } from 'vitest';
import type { KnowledgePeriod } from '@wongsorn-labs/atlas-lineage-shared';
import { groupLanes, guideTicks, labelTicks, loadGuideDensity, periodPosition, saveGuideDensity, timelineRange } from './timeline';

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

  it('keeps at least ten years of axis', () => {
    expect(timelineRange([p({ fromYear: 2000, toYear: 2001 })], 2000)).toEqual({ min: 2000, max: 2010 });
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

describe('guideTicks', () => {
  const range = { min: 2008, max: 2022 };
  it('draws nothing when off', () => expect(guideTicks(range, 'off')).toEqual([]));
  it('follows the chosen spacing', () => {
    expect(guideTicks(range, 'decade')).toEqual([2010, 2020]);
    expect(guideTicks(range, 'fiveYears')).toEqual([2010, 2015, 2020]);
    expect(guideTicks(range, 'year')).toHaveLength(15);
  });
});

describe('labelTicks', () => {
  it('labels every year when there is room', () => {
    expect(labelTicks({ min: 2008, max: 2022 }, 'year')).toHaveLength(15);
  });
  it('thins the labels, not the lines, on a long range', () => {
    const range = { min: 1970, max: 2025 };
    expect(guideTicks(range, 'year')).toHaveLength(56);
    expect(labelTicks(range, 'year').every((y) => y % 5 === 0)).toBe(true);
  });
  it('keeps decade labels when guides are off', () => {
    expect(labelTicks({ min: 2008, max: 2022 }, 'off')).toEqual([2010, 2020]);
  });
});

describe('guide density storage', () => {
  it('falls back to decades and round-trips a saved value', () => {
    localStorage.clear();
    expect(loadGuideDensity()).toBe('decade');
    saveGuideDensity('year');
    expect(loadGuideDensity()).toBe('year');
    localStorage.setItem('timelineGuides', 'nonsense');
    expect(loadGuideDensity()).toBe('decade');
  });
});
