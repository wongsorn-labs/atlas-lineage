import { Module } from '@nestjs/common';
import { BirthdayCalendarController, CalendarFeedController } from './calendar.controller';

@Module({ controllers: [CalendarFeedController, BirthdayCalendarController] })
export class CalendarModule {}
