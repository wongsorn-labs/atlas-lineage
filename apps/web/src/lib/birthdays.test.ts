import { birthdayIn, upcomingBirthdays, type BirthdayPerson } from '@wongsorn-labs/atlas-lineage-shared';
import { calendarLinks } from './calendarLinks';

const person = (id: number, birth: [number | null, number | null, number | null], extra: Partial<BirthdayPerson> = {}): BirthdayPerson => ({
  id, name: `P${id}`, nickname: null, birthYear: birth[0], birthMonth: birth[1], birthDay: birth[2],
  deathYear: null, deathMonth: null, deathDay: null, ...extra,
});
const today = { year: 2026, month: 12, day: 26 };

describe('upcomingBirthdays', () => {
  it('lists the next birthday of each person, today first, across the new year', () => {
    const list = upcomingBirthdays([person(1, [1990, 12, 25]), person(2, [null, 1, 1]), person(3, [1986, 12, 26])], today);
    expect(list.map((b) => [b.person.id, b.daysAway, b.turns])).toEqual([[3, 0, 40], [2, 6, null], [1, 364, 37]]);
  });

  it('leaves out the dead, incomplete dates and ages nobody reaches', () => {
    expect(upcomingBirthdays([
      person(1, [1950, 12, 27], { deathYear: 2001 }),
      person(2, [1990, 12, null]),
      person(3, [1990, null, null]),
      person(4, [1880, 12, 27]),
    ], today)).toEqual([]);
  });

  it('skips the day someone was born', () => {
    expect(upcomingBirthdays([person(1, [2026, 12, 26])], today)[0]).toMatchObject({ turns: 1, daysAway: 365 });
  });
});

describe('birthdayIn', () => {
  it('puts 29 February on the 28th in a common year', () => {
    const leap = person(1, [2000, 2, 29]);
    expect(birthdayIn(leap, 2027, today)?.date).toEqual({ year: 2027, month: 2, day: 28 });
    expect(birthdayIn(leap, 2028, today)?.date).toEqual({ year: 2028, month: 2, day: 29 });
  });
});

describe('calendarLinks', () => {
  it('subscribes through webcal and hands Google the same address', () => {
    const links = calendarLinks('abc', 'https://example.com');
    expect(links.https).toBe('https://example.com/api/calendar/birthdays/abc.ics');
    expect(links.webcal).toBe('webcal://example.com/api/calendar/birthdays/abc.ics');
    expect(new URL(links.google).searchParams.get('cid')).toBe(links.webcal);
  });
});
