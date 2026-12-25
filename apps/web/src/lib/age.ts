import type { Person } from '@wongsorn-labs/atlas-lineage-shared';

type LifeDates = Pick<Person, 'birthYear' | 'birthMonth' | 'birthDay' | 'deathYear' | 'deathMonth' | 'deathDay'>;

export interface Age {
  years: number;
  /** The dates known leave it open whether that year's birthday had come. */
  approximate: boolean;
}

/** Past this, someone with no recorded death has more likely died than reached the age. */
const OLDEST = 120;

/** A person's age today, or their age at death. Null when the birth year is unknown or the age makes no sense. */
export function ageOf(person: LifeDates, today = new Date()): Age | null {
  const { birthYear, birthMonth, birthDay } = person;
  if (birthYear == null) return null;
  const end = person.deathYear != null
    ? { year: person.deathYear, month: person.deathMonth, day: person.deathDay }
    : { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() };

  const years = end.year - birthYear;
  let age: Age = { years, approximate: true };
  if (birthMonth != null && end.month != null) {
    if (birthMonth !== end.month) age = { years: end.month < birthMonth ? years - 1 : years, approximate: false };
    else if (birthDay != null && end.day != null) age = { years: end.day < birthDay ? years - 1 : years, approximate: false };
  }
  return age.years < 0 || age.years > OLDEST ? null : age;
}
