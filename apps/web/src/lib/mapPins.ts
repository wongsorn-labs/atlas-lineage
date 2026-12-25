import type { Person } from '@wongsorn-labs/atlas-lineage-shared';

/** One pin on the map: a person, or several who are too close together to label apart at this zoom. */
export interface MapPin {
  persons: Person[];
  /** Where the pin points, in the pixels of the current zoom. */
  x: number;
  y: number;
}

export interface PinLabel {
  names: string;
  /** People in the pin beyond the ones named. */
  more: number;
  /** The birthplaces of the people in the pin, each once. */
  place: string;
}

export const PIN_FACES = 3;
export const PIN_TEXT_MAX_WIDTH = 150;
const PIN_NAMES = 2;
const PIN_HEIGHT = 52;
const FACE_WIDTH = 36;
const FACE_STEP = 24;
const PIN_PADDING = 28;

export const shownName = (person: Person): string => person.nickname ?? person.name;

export function pinLabel(persons: Person[]): PinLabel {
  const places = new Set(persons.map((p) => p.birthPlace?.trim()).filter(Boolean));
  return {
    names: persons.slice(0, PIN_NAMES).map(shownName).join(' · '),
    more: Math.max(0, persons.length - PIN_NAMES),
    place: [...places].join(' · '),
  };
}

/** A generous guess at a text's width. Thai vowel and tone marks above or below a letter take no room of their own. */
const textWidth = (text: string, perLetter: number) => text.replace(/\p{M}/gu, '').length * perLetter;

function pinWidth(persons: Person[]): number {
  const { names, more, place } = pinLabel(persons);
  const text = Math.max(textWidth(more ? `${names} +${more}` : names, 8.5), textWidth(place, 7.5));
  return FACE_WIDTH + FACE_STEP * (Math.min(persons.length, PIN_FACES) - 1) + PIN_PADDING + Math.min(text, PIN_TEXT_MAX_WIDTH);
}

const overlap = (a: MapPin, b: MapPin) =>
  Math.abs(a.y - b.y) < PIN_HEIGHT && Math.abs(a.x - b.x) < (pinWidth(a.persons) + pinWidth(b.persons)) / 2;

/** A joined pin points at the middle of its people. */
const join = (a: MapPin, b: MapPin): MapPin => {
  const [m, n] = [a.persons.length, b.persons.length];
  return { persons: [...a.persons, ...b.persons], x: (a.x * m + b.x * n) / (m + n), y: (a.y * m + b.y * n) / (m + n) };
};

/**
 * Joins people whose pins would cover each other, until none do. `project`
 * gives a person's pixel position at the current zoom, so zooming in splits
 * the pins again.
 */
export function groupPins(persons: Person[], project: (person: Person) => { x: number; y: number }): MapPin[] {
  const pins: MapPin[] = [];
  for (const person of persons) {
    let pin: MapPin = { persons: [person], ...project(person) };
    // A joined pin is wider and has moved, so it may now cover one it did not before.
    for (let hit = pins.findIndex((p) => overlap(p, pin)); hit !== -1; hit = pins.findIndex((p) => overlap(p, pin))) {
      pin = join(pins[hit], pin);
      pins.splice(hit, 1);
    }
    pins.push(pin);
  }
  return pins;
}
