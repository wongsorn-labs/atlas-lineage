import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  findGroups,
  findGroupById,
  renameGroup,
  setGroupSortOrder,
  mergeGroups,
  reorderGroups,
  countPeriodsInGroup,
  deleteGroup,
} from '@wongsorn-labs/atlas-lineage-db';
import { groupKey, ReorderGroupsSchema, UpdateGroupSchema } from '@wongsorn-labs/atlas-lineage-shared';
import { BadRequestException } from '@nestjs/common';

@Injectable()
export class GroupsService {
  findAll(ownerId: string) {
    return findGroups(ownerId);
  }

  /**
   * Renaming to a name another group already uses merges the two: the periods
   * move to the existing group and this one is removed. Nothing is lost.
   */
  async update(id: number, ownerId: string, body: unknown) {
    const parsed = UpdateGroupSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.issues[0]?.message ?? 'Invalid group update');
    const { name, sortOrder } = parsed.data;

    const current = await findGroupById(id, ownerId);
    if (!current) throw new NotFoundException(`Group #${id} not found`);

    if (name !== undefined) {
      const sameName = (await findGroups(ownerId)).find((g) => g.id !== id && groupKey(g.name) === groupKey(name));
      if (sameName) {
        await mergeGroups(id, sameName.id, ownerId);
        return { merged: true, group: sameName };
      }
      const renamed = await renameGroup(id, ownerId, name);
      if (!renamed) throw new NotFoundException(`Group #${id} not found`);
      if (sortOrder === undefined) return { merged: false, group: renamed };
    }
    if (sortOrder !== undefined) {
      const moved = await setGroupSortOrder(id, ownerId, sortOrder);
      if (!moved) throw new NotFoundException(`Group #${id} not found`);
      return { merged: false, group: moved };
    }
    return { merged: false, group: current };
  }

  /** Saves the whole lane order in one call. The ids must be exactly this user's groups. */
  async reorder(ownerId: string, body: unknown) {
    const parsed = ReorderGroupsSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.issues[0]?.message ?? 'Invalid order');
    const ids = parsed.data.groupIds;
    const existing = await findGroups(ownerId);
    const existingIds = new Set(existing.map((g) => g.id));
    if (ids.length !== existingIds.size || ids.some((id) => !existingIds.has(id))) {
      throw new BadRequestException('The order must list every group of your timeline exactly once');
    }
    await reorderGroups(ownerId, ids);
    return findGroups(ownerId);
  }

  async remove(id: number, ownerId: string) {
    const group = await findGroupById(id, ownerId);
    if (!group) throw new NotFoundException(`Group #${id} not found`);
    if ((await countPeriodsInGroup(id, ownerId)) > 0) {
      throw new ConflictException('This group still has periods. Rename it to another group to merge, or remove its periods first.');
    }
    await deleteGroup(id, ownerId);
    return { deleted: true };
  }
}
