// When people's birthdays fall, shared by the web app's list and the calendar feed.

import type { Person } from './types';

export type BirthdayPerson = Pick<
  Person,
  'id' | 'name' | 'nickname' | 'birthYear' | 'birthMonth' | 'birthDay' | 'deathYear' | 'deathMonth' | 'deathDay'
>;

/** How many days ahead a calendar reminder may come. 0 means only on the day. */
export const REMIND_DAYS_OPTIONS = [0, 1, 3, 7, 14] as const;
export type RemindDaysBefore = (typeof REMIND_DAYS_OPTIONS)[number];
export type CalendarLanguage = 'en' | 'th';

export interface CalendarFeedSettings {
  remindDaysBefore: RemindDaysBefore;
  language: CalendarLanguage;
}

/** The user's calendar link. `token` is its secret part: anyone who has it can read the birthdays. */
export interface CalendarFeed extends CalendarFeedSettings {
  token: string;
}

export interface CalendarDay {
  year: number;
  month: number;
  day: number;
}

export interface Birthday<P extends BirthdayPerson = BirthdayPerson> {
  person: P;
  date: CalendarDay;
  /** The age reached that day, or null when the birth year is unknown. */
  turns: number | null;
  /** Days from today; negative for a birthday that has passed. */
  daysAway: number;
}

/** Past this, someone with no recorded death has more likely died than has a birthday. */
export const OLDEST_AGE = 120;

const DAY_MS = 86_400_000;
const toUtc = ({ year, month, day }: CalendarDay) => Date.UTC(year, month - 1, day);

/** The calendar day it is where `now` is read, in the machine's own time zone. */
export const toCalendarDay = (now: Date): CalendarDay => ({
  year: now.getFullYear(),
  month: now.getMonth() + 1,
  day: now.getDate(),
});

const lastDayOfMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Someone still alive, as far as is recorded, whose day and month of birth are known. */
export function hasBirthday(person: BirthdayPerson): boolean {
  return person.birthMonth != null && person.birthDay != null
    && person.deathYear == null && person.deathMonth == null && person.deathDay == null;
}

/** The person's birthday in one year, or null when they have none then. 29 February falls on the 28th in common years. */
export function birthdayIn<P extends BirthdayPerson>(person: P, year: number, today: CalendarDay): Birthday<P> | null {
  if (!hasBirthday(person)) return null;
  const turns = person.birthYear == null ? null : year - person.birthYear;
  if (turns != null && (turns < 1 || turns > OLDEST_AGE)) return null;
  const month = person.birthMonth!;
  const date = { year, month, day: Math.min(person.birthDay!, lastDayOfMonth(year, month)) };
  return { person, date, turns, daysAway: Math.round((toUtc(date) - toUtc(today)) / DAY_MS) };
}

/** Everyone's next birthday, today's included, soonest first. */
export function upcomingBirthdays<P extends BirthdayPerson>(people: P[], today: CalendarDay): Birthday<P>[] {
  return people
    .flatMap((person) => {
      // This year, or next year when it has passed (or a baby has not turned one yet).
      for (const year of [today.year, today.year + 1]) {
        const birthday = birthdayIn(person, year, today);
        if (birthday && birthday.daysAway >= 0) return [birthday];
      }
      return [];
    })
    .sort((a, b) => a.daysAway - b.daysAway || (a.person.nickname ?? a.person.name).localeCompare(b.person.nickname ?? b.person.name));
}
