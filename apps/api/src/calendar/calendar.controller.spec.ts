import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { type ExecutionContext, type INestApplication, UnauthorizedException, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { CalendarModule } from './calendar.module';

jest.mock('@wongsorn-labs/atlas-lineage-db', () => ({
  findCalendarFeed: jest.fn(async () => null),
  findCalendarFeedByToken: jest.fn(async (token: string) =>
    (token === 'good' ? { userId: 'user-1', remindDaysBefore: 3, language: 'en' } : null)),
  findBirthdayPeople: jest.fn(async () => []),
  saveCalendarFeed: jest.fn(async (_user: string, settings: object) => ({ token: 'good', ...settings })),
  replaceCalendarFeedToken: jest.fn(async () => null),
  deleteCalendarFeed: jest.fn(async () => undefined),
}));
const db = jest.requireMock('@wongsorn-labs/atlas-lineage-db') as Record<string, jest.Mock>;

describe('calendar routes', () => {
  let app: INestApplication;
  let signedIn = true;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [CalendarModule] })
      .overrideGuard(SupabaseAuthGuard).useValue({
        canActivate: (ctx: ExecutionContext) => {
          if (!signedIn) throw new UnauthorizedException();
          ctx.switchToHttp().getRequest().user = { id: 'user-1' };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => { signedIn = true; jest.clearAllMocks(); });

  it('serves the calendar to anyone with the link, without a session', async () => {
    signedIn = false;
    const res = await request(app.getHttpServer()).get('/calendar/birthdays/good.ics').expect(200);
    expect(res.headers['content-type']).toBe('text/calendar; charset=utf-8');
    expect(res.text).toMatch(/^BEGIN:VCALENDAR\r\n/);
    expect(db.findBirthdayPeople).toHaveBeenCalledWith('user-1');
  });

  it('answers 404 for a link that does not work, reading no one', async () => {
    await request(app.getHttpServer()).get('/calendar/birthdays/old.ics').expect(404);
    expect(db.findBirthdayPeople).not.toHaveBeenCalled();
  });

  it('keeps the link itself behind sign-in', async () => {
    signedIn = false;
    await request(app.getHttpServer()).get('/calendar/feed').expect(401);
    await request(app.getHttpServer()).put('/calendar/feed').send({ remindDaysBefore: 3, language: 'th' }).expect(401);
  });

  it('saves valid settings only', async () => {
    const put = (body: object) => request(app.getHttpServer()).put('/calendar/feed').send(body);
    await put({ remindDaysBefore: 7, language: 'th' }).expect(200, { feed: { token: 'good', remindDaysBefore: 7, language: 'th' } });
    await put({ remindDaysBefore: 5, language: 'th' }).expect(400);
    await put({ remindDaysBefore: 7, language: 'de' }).expect(400);
    expect(db.saveCalendarFeed).toHaveBeenCalledTimes(1);
  });

  it('says when there is no link', async () => {
    await request(app.getHttpServer()).get('/calendar/feed').expect(200, { feed: null });
    await request(app.getHttpServer()).post('/calendar/feed/replace-link').expect(404);
  });
});
