import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { findTimelinePeople } from '@wongsorn-labs/atlas-lineage-db';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';

@Controller('timeline')
@UseGuards(SupabaseAuthGuard)
export class TimelineController {
  /** Everyone the signed-in user can put on their timeline: the people of all their Families, and their contacts. */
  @Get('people')
  findPeople(@Req() req: Request & { user: { id: string } }) {
    return findTimelinePeople(req.user.id);
  }
}
