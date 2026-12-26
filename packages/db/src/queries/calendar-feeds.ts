import { createHash, randomBytes } from 'crypto';
import { eq, inArray } from 'drizzle-orm';
import { db } from '../client';
import { decrypt, encrypt } from '../crypto';
import { calendarFeeds, persons } from '../schema';
import { visiblePersonIds } from './timeline-people';
import type {
  BirthdayPerson, CalendarFeed, CalendarFeedSettings, CalendarLanguage, RemindDaysBefore,
} from '@wongsorn-labs/atlas-lineage-shared';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

function newToken() {
  const token = randomBytes(32).toString('base64url');
  return { tokenHash: hashToken(token), token: encrypt(token, process.env.ENCRYPTION_KEY!) };
}

type FeedRow = typeof calendarFeeds.$inferSelect;

const mapSettings = (row: FeedRow): CalendarFeedSettings => ({
  remindDaysBefore: row.remindDaysBefore as RemindDaysBefore,
  language: row.language as CalendarLanguage,
});

const mapFeed = (row: FeedRow): CalendarFeed => ({
  token: decrypt(row.token, process.env.ENCRYPTION_KEY!),
  ...mapSettings(row),
});

export async function findCalendarFeed(userId: string): Promise<CalendarFeed | null> {
  const [row] = await db.select().from(calendarFeeds).where(eq(calendarFeeds.userId, userId)).limit(1);
  return row ? mapFeed(row) : null;
}

/** Whose feed a link opens, or null when the link was never made, was replaced or was turned off. */
export async function findCalendarFeedByToken(token: string): Promise<(CalendarFeedSettings & { userId: string }) | null> {
  const [row] = await db.select().from(calendarFeeds).where(eq(calendarFeeds.tokenHash, hashToken(token))).limit(1);
  return row ? { userId: row.userId, ...mapSettings(row) } : null;
}

/** Changes the settings, making the link the first time. An existing link stays the same. */
export async function saveCalendarFeed(userId: string, settings: CalendarFeedSettings): Promise<CalendarFeed> {
  const [row] = await db
    .insert(calendarFeeds)
    .values({ userId, ...settings, ...newToken() })
    .onConflictDoUpdate({ target: calendarFeeds.userId, set: settings })
    .returning();
  return mapFeed(row);
}

/** Gives the feed a new link, so the old one stops working. Null when the user has no feed. */
export async function replaceCalendarFeedToken(userId: string): Promise<CalendarFeed | null> {
  const [row] = await db.update(calendarFeeds).set(newToken()).where(eq(calendarFeeds.userId, userId)).returning();
  return row ? mapFeed(row) : null;
}

export async function deleteCalendarFeed(userId: string): Promise<void> {
  await db.delete(calendarFeeds).where(eq(calendarFeeds.userId, userId));
}

/** Names and life dates of everyone the user can see. Leaves the encrypted columns unread: calendars ask often. */
export async function findBirthdayPeople(userId: string): Promise<BirthdayPerson[]> {
  return db
    .select({
      id: persons.id,
      name: persons.name,
      nickname: persons.nickname,
      birthYear: persons.birthYear,
      birthMonth: persons.birthMonth,
      birthDay: persons.birthDay,
      deathYear: persons.deathYear,
      deathMonth: persons.deathMonth,
      deathDay: persons.deathDay,
    })
    .from(persons)
    .where(inArray(persons.id, visiblePersonIds(userId)));
}
