import type { Person } from '@wongsorn-labs/atlas-lineage-shared';
import { groupPins, pinLabel } from './mapPins';

const person = (id: number, nickname: string, birthPlace: string | null = null) => ({ id, nickname, name: nickname, birthPlace }) as Person;
const at = (places: Record<number, [number, number]>) => (p: Person) => ({ x: places[p.id][0], y: places[p.id][1] });
const ids = (pins: { persons: Person[] }[]) => pins.map((pin) => pin.persons.map((p) => p.id).sort());

describe('groupPins', () => {
  const people = [person(1, 'A'), person(2, 'B'), person(3, 'C')];

  it('keeps pins that do not touch apart', () => {
    expect(ids(groupPins(people, at({ 1: [0, 0], 2: [300, 0], 3: [0, 60] })))).toEqual([[1], [2], [3]]);
  });

  it('joins pins that would cover each other, pointing between them', () => {
    const pins = groupPins(people, at({ 1: [0, 0], 2: [20, 10], 3: [900, 0] }));
    expect(ids(pins)).toEqual([[1, 2], [3]]);
    expect(pins[0]).toMatchObject({ x: 10, y: 5 });
  });

  it('joins a pin that only touches once two others have become wider', () => {
    // 3 is clear of both 1 and 2, but not of the wider pin they make together.
    const pins = groupPins([people[0], people[2], people[1]], at({ 1: [0, 0], 2: [10, 0], 3: [85, 0] }));
    expect(ids(pins)).toEqual([[1, 2, 3]]);
  });
});

describe('pinLabel', () => {
  it('names two people, counts the rest, and gives each birthplace once', () => {
    const people = [person(1, 'A', 'Lampang'), person(2, 'B', 'Lampang'), person(3, 'C', 'Chiang Mai'), person(4, 'D')];
    expect(pinLabel(people)).toEqual({ names: 'A · B', more: 2, place: 'Lampang · Chiang Mai' });
  });
});
