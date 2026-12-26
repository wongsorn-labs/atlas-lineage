import {
  Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, NotFoundException, Param, Post, Put, Req, UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  deleteCalendarFeed, findBirthdayPeople, findCalendarFeed, findCalendarFeedByToken, replaceCalendarFeedToken, saveCalendarFeed,
} from '@wongsorn-labs/atlas-lineage-db';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { birthdayCalendar } from './birthday-ics';
import { CalendarFeedDto } from './dto/calendar-feed.dto';

type AuthedRequest = Request & { user: { id: string } };

/** The signed-in user's own calendar link. */
@Controller('calendar/feed')
@UseGuards(SupabaseAuthGuard)
export class CalendarFeedController {
  @Get()
  async find(@Req() req: AuthedRequest) {
    // Wrapped, because Nest sends a bare null as an empty body.
    return { feed: await findCalendarFeed(req.user.id) };
  }

  @Put()
  async save(@Body() dto: CalendarFeedDto, @Req() req: AuthedRequest) {
    const { remindDaysBefore, language } = dto;
    return { feed: await saveCalendarFeed(req.user.id, { remindDaysBefore, language }) };
  }

  @Post('replace-link')
  @HttpCode(HttpStatus.OK)
  async replaceLink(@Req() req: AuthedRequest) {
    const feed = await replaceCalendarFeedToken(req.user.id);
    if (!feed) throw new NotFoundException('There is no calendar link to replace');
    return { feed };
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Req() req: AuthedRequest) {
    return deleteCalendarFeed(req.user.id);
  }
}

/** What a calendar app reads. It cannot sign in, so the secret in the address is the only key. */
@Controller('calendar/birthdays')
export class BirthdayCalendarController {
  @Get(':file')
  @Header('Content-Type', 'text/calendar; charset=utf-8')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex')
  async read(@Param('file') file: string) {
    const feed = await findCalendarFeedByToken(file.replace(/\.ics$/, ''));
    if (!feed) throw new NotFoundException('Calendar not found');
    return birthdayCalendar(await findBirthdayPeople(feed.userId), feed);
  }
}
