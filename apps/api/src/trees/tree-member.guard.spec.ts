import 'reflect-metadata';
import { ExecutionContext, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequireRoles, TreeMemberGuard } from './tree-member.guard';
import { TreesService } from './trees.service';
import type { TreeRole } from '@wongsorn-labs/atlas-lineage-shared';

function makeContext(req: Record<string, unknown>, requiredRoles?: TreeRole[]): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => (requiredRoles as unknown as () => void),
  } as unknown as ExecutionContext;
}

describe('TreeMemberGuard', () => {
  let treesService: { getMemberRole: jest.Mock };
  let reflector: { get: jest.Mock };
  let guard: TreeMemberGuard;

  beforeEach(() => {
    treesService = { getMemberRole: jest.fn() };
    reflector = { get: jest.fn() };
    guard = new TreeMemberGuard(treesService as unknown as TreesService, reflector as unknown as Reflector);
  });

  it('throws ForbiddenException when there is no authenticated user', async () => {
    const ctx = makeContext({ params: {}, query: {}, body: {} });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('throws BadRequestException when no treeId can be resolved', async () => {
    const ctx = makeContext({ user: { id: 'user-1' }, params: {}, query: {}, body: {} });
    await expect(guard.canActivate(ctx)).rejects.toThrow(BadRequestException);
  });

  it('refuses a request that names one tree in the body and another in the query', async () => {
    treesService.getMemberRole.mockResolvedValue('owner');
    const ctx = makeContext({ user: { id: 'user-1' }, params: {}, query: { treeId: '9' }, body: { treeId: 1 } });
    await expect(guard.canActivate(ctx)).rejects.toThrow(BadRequestException);
    expect(treesService.getMemberRole).not.toHaveBeenCalled();
  });

  it('accepts the same tree in the body and the query', async () => {
    treesService.getMemberRole.mockResolvedValue('owner');
    const ctx = makeContext({ user: { id: 'user-1' }, params: {}, query: { treeId: '9' }, body: { treeId: 9 } });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('throws NotFoundException when the user has no membership on the tree', async () => {
    treesService.getMemberRole.mockResolvedValue(null);
    const ctx = makeContext({ user: { id: 'user-1' }, params: {}, query: { treeId: '5' }, body: {} });
    await expect(guard.canActivate(ctx)).rejects.toThrow(NotFoundException);
  });

  it('allows access when no roles are required and the user is any member', async () => {
    treesService.getMemberRole.mockResolvedValue('viewer');
    reflector.get.mockReturnValue(undefined);
    const ctx = makeContext({ user: { id: 'user-1' }, params: {}, query: { treeId: '5' }, body: {} });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('throws ForbiddenException when the member role is below the required role', async () => {
    treesService.getMemberRole.mockResolvedValue('viewer');
    reflector.get.mockReturnValue(['editor']);
    const ctx = makeContext({ user: { id: 'user-1' }, params: {}, query: { treeId: '5' }, body: {} });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('allows access when the member role meets the required role', async () => {
    treesService.getMemberRole.mockResolvedValue('editor');
    reflector.get.mockReturnValue(['editor']);
    const ctx = makeContext({ user: { id: 'user-1' }, params: {}, query: { treeId: '5' }, body: {} });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('resolves treeId from route params over query and body', async () => {
    treesService.getMemberRole.mockResolvedValue('owner');
    reflector.get.mockReturnValue(undefined);
    const ctx = makeContext({ user: { id: 'user-1' }, params: { treeId: '7' }, query: { treeId: '999' }, body: {} });
    await guard.canActivate(ctx);
    expect(treesService.getMemberRole).toHaveBeenCalledWith(7, 'user-1');
  });
});

describe('RequireRoles with the real Reflector', () => {
  class Handlers {
    @RequireRoles('editor')
    edit() {}
    @RequireRoles('viewer')
    read() {}
  }
  const contextFor = (handler: () => void) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ user: { id: 'user-1' }, params: {}, query: { treeId: '5' }, body: {} }) }),
      getHandler: () => handler,
    }) as unknown as ExecutionContext;
  const guardFor = (role: TreeRole) =>
    new TreeMemberGuard({ getMemberRole: async () => role } as unknown as TreesService, new Reflector());

  it('keeps a viewer out of an editor route, and lets an editor in', async () => {
    const { edit, read } = Handlers.prototype;
    await expect(guardFor('viewer').canActivate(contextFor(edit))).rejects.toThrow(ForbiddenException);
    await expect(guardFor('viewer').canActivate(contextFor(read))).resolves.toBe(true);
    await expect(guardFor('editor').canActivate(contextFor(edit))).resolves.toBe(true);
  });
});
