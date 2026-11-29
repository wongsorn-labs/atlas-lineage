import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, ParseIntPipe, Patch, Query, UseGuards,
} from '@nestjs/common';
import { GroupsService } from './groups.service';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { TreeMemberGuard, RequireRoles } from '../trees/tree-member.guard';

@Controller('groups')
@UseGuards(SupabaseAuthGuard, TreeMemberGuard)
export class GroupsController {
  constructor(@Inject(GroupsService) private readonly service: GroupsService) {}

  @Get()
  @RequireRoles('viewer')
  findAll(@Query('treeId', ParseIntPipe) treeId: number) {
    return this.service.findAll(treeId);
  }

  // Declared before ':id' so "order" is not read as a group id.
  @Patch('order')
  @RequireRoles('editor')
  reorder(@Query('treeId', ParseIntPipe) treeId: number, @Body() body: unknown) {
    return this.service.reorder(treeId, body);
  }

  @Patch(':id')
  @RequireRoles('editor')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Query('treeId', ParseIntPipe) treeId: number,
    @Body() body: unknown,
  ) {
    return this.service.update(id, treeId, body);
  }

  @Delete(':id')
  @RequireRoles('editor')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseIntPipe) id: number, @Query('treeId', ParseIntPipe) treeId: number) {
    return this.service.remove(id, treeId);
  }
}
