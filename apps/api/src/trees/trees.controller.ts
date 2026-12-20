import {
  Controller, Get, Post, Patch, Delete, Body, Param, ParseIntPipe, UseGuards, Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { TreesService } from './trees.service';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { TreeMemberGuard, RequireRoles } from './tree-member.guard';
import { UpdateTreeDto } from './dto/update-tree.dto';
import { RequestPersonLinkDto } from './dto/request-person-link.dto';
import { AddTreeMemberDto, InviteTreeMemberDto, UpdateTreeMemberDto } from './dto/tree-member.dto';
import type { CreateTreeInput, TreeRole } from '@wongsorn-labs/atlas-lineage-shared';

type AuthedRequest = Request & { user: { id: string }; treeRole?: TreeRole };

/**
 * Where the invite email's link lands: the web app's /auth/callback on the origin the
 * owner is using. Supabase only redirects to allowlisted URLs, so an odd Origin header
 * falls back to the project's Site URL rather than going anywhere new.
 */
function inviteRedirect(req: Request): string | undefined {
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || !/^https?:\/\/[^/]+$/.test(origin)) return undefined;
  return `${origin}/auth/callback`;
}

@Controller('trees')
@UseGuards(SupabaseAuthGuard)
export class TreesController {
  constructor(private readonly treesService: TreesService) {}

  @Get()
  listTrees(@Req() req: Request & { user: { id: string } }) {
    return this.treesService.getTreesForUser(req.user.id);
  }

  @Get('trash')
  listTrash(@Req() req: Request & { user: { id: string } }) {
    return this.treesService.getTrash(req.user.id);
  }

  @Post()
  createTree(
    @Body() body: CreateTreeInput,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.treesService.createTree(body, req.user.id);
  }

  @Patch(':treeId')
  @UseGuards(TreeMemberGuard)
  @RequireRoles('owner')
  updateTree(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Body() body: UpdateTreeDto,
  ) {
    return this.treesService.updateTree(treeId, body);
  }

  @Delete(':treeId')
  @UseGuards(TreeMemberGuard)
  @RequireRoles('owner')
  deleteTree(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.treesService.deleteTree(treeId, req.user.id);
  }

  @Post(':treeId/restore')
  restoreTree(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.treesService.restoreTree(treeId, req.user.id);
  }

  @Delete(':treeId/purge')
  purgeTree(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.treesService.purgeTree(treeId, req.user.id);
  }

  @Post(':treeId/members')
  @UseGuards(TreeMemberGuard)
  @RequireRoles('owner')
  addMember(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Body() body: AddTreeMemberDto,
  ) {
    return this.treesService.addMember(treeId, body);
  }

  @Get(':treeId/members')
  @UseGuards(TreeMemberGuard)
  @RequireRoles('viewer')
  listMembers(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Req() req: AuthedRequest,
  ) {
    return this.treesService.listMembers(treeId, req.treeRole ?? 'viewer');
  }

  @Post(':treeId/invitations')
  @UseGuards(TreeMemberGuard)
  @RequireRoles('owner')
  inviteMember(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Body() body: InviteTreeMemberDto,
    @Req() req: AuthedRequest,
  ) {
    return this.treesService.inviteMember(treeId, body, req.user.id, inviteRedirect(req));
  }

  @Delete(':treeId/invitations/:invitationId')
  @UseGuards(TreeMemberGuard)
  @RequireRoles('owner')
  cancelInvitation(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Param('invitationId', ParseIntPipe) invitationId: number,
  ) {
    return this.treesService.cancelInvitation(treeId, invitationId);
  }

  @Patch(':treeId/members/:userId')
  @UseGuards(TreeMemberGuard)
  @RequireRoles('owner')
  changeMemberRole(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Param('userId') userId: string,
    @Body() body: UpdateTreeMemberDto,
    @Req() req: AuthedRequest,
  ) {
    return this.treesService.changeMemberRole(treeId, userId, body.role, req.user.id);
  }

  @Delete(':treeId/members/:userId')
  @UseGuards(TreeMemberGuard)
  @RequireRoles('owner')
  removeMember(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Param('userId') userId: string,
    @Req() req: AuthedRequest,
  ) {
    return this.treesService.removeMember(treeId, userId, req.user.id);
  }

  @Post(':treeId/person-links')
  @UseGuards(TreeMemberGuard)
  @RequireRoles('owner')
  requestPersonLink(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Body() body: RequestPersonLinkDto,
    @Req() req: Request & { user: { id: string } },
  ) {
    return this.treesService.requestPersonLink(treeId, { personId: body.personId, treeId }, req.user.id);
  }

  @Get(':treeId/person-links/:personId')
  @UseGuards(TreeMemberGuard)
  @RequireRoles('viewer')
  getPersonLink(
    @Param('treeId', ParseIntPipe) treeId: number,
    @Param('personId', ParseIntPipe) personId: number,
  ) {
    return this.treesService.getLinkForPerson(treeId, personId);
  }
}
