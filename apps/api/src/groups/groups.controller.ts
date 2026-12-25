import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, ParseIntPipe, Patch, Post, Req, UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { GroupsService } from './groups.service';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';

type AuthedRequest = Request & { user: { id: string } };

/** The groups of the signed-in user's own timeline, whichever Family is open. */
@Controller('groups')
@UseGuards(SupabaseAuthGuard)
export class GroupsController {
  constructor(@Inject(GroupsService) private readonly service: GroupsService) {}

  @Get()
  findAll(@Req() req: AuthedRequest) {
    return this.service.findAll(req.user.id);
  }

  /** Creates a subgroup. A group of its own is created by adding a period to it. */
  @Post()
  createSubgroup(@Req() req: AuthedRequest, @Body() body: unknown) {
    return this.service.createSubgroup(req.user.id, body);
  }

  // Declared before ':id' so "order" is not read as a group id.
  @Patch('order')
  reorder(@Req() req: AuthedRequest, @Body() body: unknown) {
    return this.service.reorder(req.user.id, body);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthedRequest,
    @Body() body: unknown,
  ) {
    return this.service.update(id, req.user.id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: AuthedRequest) {
    return this.service.remove(id, req.user.id);
  }
}
