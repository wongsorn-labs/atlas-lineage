import type { BirthdayPerson } from '@wongsorn-labs/atlas-lineage-shared';
import { birthdayCalendar } from './birthday-ics';

const now = new Date(2026, 11, 26, 12);
const nan: BirthdayPerson = {
  id: 7, name: 'Nan Jaidee', nickname: 'Nan', birthYear: 1986, birthMonth: 12, birthDay: 31,
  deathYear: null, deathMonth: null, deathDay: null,
};
/** Undoes the folding, as a calendar app does. */
const linesOf = (ics: string) => ics.replace(/\r\n /g, '').split('\r\n');

describe('birthdayCalendar', () => {
  it('makes one all-day event a year, with the age and both reminders', () => {
    const lines = linesOf(birthdayCalendar([nan], { remindDaysBefore: 3, language: 'en' }, now));
    expect(lines.filter((l) => l.startsWith('SUMMARY:'))).toEqual([
      'SUMMARY:🎂 Nan turns 40', 'SUMMARY:🎂 Nan turns 41', 'SUMMARY:🎂 Nan turns 42',
    ]);
    expect(lines).toEqual(expect.arrayContaining([
      'UID:birthday-7-2026@atlas-lineage', 'DTSTART;VALUE=DATE:20261231', 'DTEND;VALUE=DATE:20270101',
      'DESCRIPTION:Nan Jaidee\\nBorn 1986', 'TRIGGER:PT9H', 'TRIGGER:-PT63H',
    ]));
  });

  it('reminds only on the day when asked to, and writes Thai with Buddhist years', () => {
    const lines = linesOf(birthdayCalendar([nan], { remindDaysBefore: 0, language: 'th' }, now));
    expect(lines).toContain('SUMMARY:🎂 วันเกิดNan ครบ 40 ปี');
    expect(lines.join('\n')).toContain('เกิดปี 2529');
    expect(lines.filter((l) => l.startsWith('TRIGGER:-'))).toEqual([]);
  });

  it('keeps a birthday that just passed and leaves out the dead', () => {
    const justPassed = { ...nan, id: 1, birthMonth: 12, birthDay: 1 };
    const dead = { ...nan, id: 2, deathYear: 2020 };
    const ics = birthdayCalendar([justPassed, dead], { remindDaysBefore: 1, language: 'en' }, now);
    expect(ics).toContain('UID:birthday-1-2026@');
    expect(ics).not.toContain('UID:birthday-2-');
  });

  it('escapes names, so one cannot add lines of its own', () => {
    const lines = linesOf(birthdayCalendar(
      [{ ...nan, nickname: 'A;b,c\\d\r\nEND:VEVENT' }], { remindDaysBefore: 0, language: 'en' }, now,
    ));
    expect(lines).toContain('SUMMARY:🎂 A\\;b\\,c\\\\d\\nEND:VEVENT turns 40');
    expect(lines.filter((l) => l === 'END:VEVENT')).toHaveLength(3);
  });

  it('folds lines at 75 bytes without breaking a Thai letter', () => {
    const name = 'สมชาย'.repeat(12);
    const ics = birthdayCalendar([{ ...nan, nickname: name }], { remindDaysBefore: 0, language: 'th' }, now);
    expect(Math.max(...ics.split('\r\n').map((l) => Buffer.byteLength(l)))).toBeLessThanOrEqual(75);
    expect(linesOf(ics).join('\n')).toContain(name);
  });
});
