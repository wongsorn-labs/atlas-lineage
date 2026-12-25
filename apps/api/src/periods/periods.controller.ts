import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, ParseIntPipe, Patch, Post, Req, UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { PeriodsService } from './periods.service';
import { CreatePeriodDto } from './dto/create-period.dto';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';

type AuthedRequest = Request & { user: { id: string } };

/** The signed-in user's own timeline, whichever Family is open. */
@Controller('periods')
@UseGuards(SupabaseAuthGuard)
export class PeriodsController {
  constructor(@Inject(PeriodsService) private readonly service: PeriodsService) {}

  @Get()
  findAll(@Req() req: AuthedRequest) {
    return this.service.findAll(req.user.id);
  }

  @Post()
  create(@Body() dto: CreatePeriodDto, @Req() req: AuthedRequest) {
    return this.service.create(dto, req.user.id);
  }

  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() body: unknown, @Req() req: AuthedRequest) {
    return this.service.update(id, body, req.user.id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: AuthedRequest) {
    return this.service.remove(id, req.user.id);
  }
}
