import { IsIn } from 'class-validator';
import { REMIND_DAYS_OPTIONS } from '@wongsorn-labs/atlas-lineage-shared';
import type { CalendarFeedSettings, CalendarLanguage, RemindDaysBefore } from '@wongsorn-labs/atlas-lineage-shared';

export class CalendarFeedDto implements CalendarFeedSettings {
  @IsIn(REMIND_DAYS_OPTIONS)
  remindDaysBefore: RemindDaysBefore;

  @IsIn(['en', 'th'])
  language: CalendarLanguage;
}
