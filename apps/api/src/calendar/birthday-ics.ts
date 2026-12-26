import { birthdayIn, toCalendarDay } from '@wongsorn-labs/atlas-lineage-shared';
import type {
  Birthday, BirthdayPerson, CalendarDay, CalendarFeedSettings,
} from '@wongsorn-labs/atlas-lineage-shared';

const TEXT = {
  en: {
    calendar: 'Birthdays – Atlas Lineage',
    title: (name: string, turns: number | null) => (turns == null ? `🎂 ${name}'s birthday` : `🎂 ${name} turns ${turns}`),
    born: (year: number) => `Born ${year}`,
  },
  th: {
    calendar: 'วันเกิด – Atlas Lineage',
    title: (name: string, turns: number | null) => (turns == null ? `🎂 วันเกิด${name}` : `🎂 วันเกิด${name} ครบ ${turns} ปี`),
    born: (year: number) => `เกิดปี ${year + 543}`,
  },
};

/** The hour of the day reminders come, in the phone's own time zone. */
const REMIND_HOUR = 9;
/** Birthdays that just passed stay a while, so they do not vanish from the week being looked at. */
const DAYS_BACK = 31;
const YEARS_AHEAD = 2;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');
const icsDate = ({ year, month, day }: CalendarDay) => `${pad(year, 4)}${pad(month)}${pad(day)}`;
const icsStamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const nextDay = ({ year, month, day }: CalendarDay): CalendarDay => {
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
};

// Names are typed by users: an unescaped line break would let one add its own lines to the calendar.
const escapeText = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n')
    .replace(/[\u0000-\u001f\u007f]/g, '');

/** Splits a line at 75 bytes, as RFC 5545 asks, without cutting a character in half. */
function fold(line: string): string {
  let out = '';
  let bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 75) {
      out += '\r\n ';
      bytes = 1;
    }
    out += char;
    bytes += size;
  }
  return out;
}

const alarm = (trigger: string, title: string) => [
  'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, `TRIGGER:${trigger}`, 'END:VALARM',
];

function birthdayEvent({ person, date, turns }: Birthday, { remindDaysBefore, language }: CalendarFeedSettings, now: Date): string[] {
  const text = TEXT[language];
  const shownName = person.nickname || person.name;
  const title = escapeText(text.title(shownName, turns));
  const details = [
    person.name !== shownName ? person.name : null,
    person.birthYear != null ? text.born(person.birthYear) : null,
  ].filter((line) => line != null);
  return [
    'BEGIN:VEVENT',
    // The same id at every refresh, so a changed name or date updates the event instead of adding one.
    `UID:birthday-${person.id}-${date.year}@atlas-lineage`,
    `DTSTAMP:${icsStamp(now)}`,
    `DTSTART;VALUE=DATE:${icsDate(date)}`,
    `DTEND;VALUE=DATE:${icsDate(nextDay(date))}`,
    `SUMMARY:${title}`,
    ...(details.length > 0 ? [`DESCRIPTION:${escapeText(details.join('\n'))}`] : []),
    'TRANSP:TRANSPARENT',
    // An all-day event starts at midnight, so both reminders count from there.
    ...alarm(`PT${REMIND_HOUR}H`, title),
    ...(remindDaysBefore > 0 ? alarm(`-PT${remindDaysBefore * 24 - REMIND_HOUR}H`, title) : []),
    'END:VEVENT',
  ];
}

/**
 * The birthdays as an iCalendar file. Each year is its own event rather than a yearly rule, so
 * the title can say the age; calendar apps read the file again long before the years run out.
 */
export function birthdayCalendar(people: BirthdayPerson[], settings: CalendarFeedSettings, now = new Date()): string {
  const today = toCalendarDay(now);
  const events = people.flatMap((person) =>
    Array.from({ length: YEARS_AHEAD + 2 }, (_, i) => birthdayIn(person, today.year - 1 + i, today))
      .filter((birthday): birthday is Birthday => birthday != null && birthday.daysAway >= -DAYS_BACK)
      .flatMap((birthday) => birthdayEvent(birthday, settings, now)));
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Wongsorn Labs//Atlas Lineage//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${TEXT[settings.language].calendar}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
    'X-PUBLISHED-TTL:PT12H',
    ...events,
    'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';
}
