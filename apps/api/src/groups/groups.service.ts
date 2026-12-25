import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  findGroups,
  findGroupById,
  renameGroup,
  setGroupSortOrder,
  setGroupParent,
  createSubgroup,
  mergeGroups,
  reorderGroups,
  countPeriodsInGroup,
  deleteGroup,
} from '@wongsorn-labs/atlas-lineage-db';
import { CreateSubgroupSchema, groupKey, ReorderGroupsSchema, UpdateGroupSchema } from '@wongsorn-labs/atlas-lineage-shared';

@Injectable()
export class GroupsService {
  findAll(ownerId: string) {
    return findGroups(ownerId);
  }

  /** Creates a subgroup and moves the chosen periods of its parent into it. */
  async createSubgroup(ownerId: string, body: unknown) {
    const parsed = CreateSubgroupSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.issues[0]?.message ?? 'Invalid subgroup');
    const { name, parentId, periodIds } = parsed.data;
    await this.assertCanHoldSubgroups(parentId, ownerId);
    const group = await createSubgroup(ownerId, { name, parentId, periodIds });
    if (!group) throw new ConflictException('You already have a group with this name');
    return group;
  }

  /**
   * Renaming to a name another group already uses merges the two: the periods
   * move to the existing group and this one is removed. Nothing is lost.
   */
  async update(id: number, ownerId: string, body: unknown) {
    const parsed = UpdateGroupSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.issues[0]?.message ?? 'Invalid group update');
    const { name, sortOrder, parentId } = parsed.data;

    const current = await findGroupById(id, ownerId);
    if (!current) throw new NotFoundException(`Group #${id} not found`);

    // Checked before anything is saved, so a refused move does not leave the rename behind.
    if (parentId != null) {
      if (parentId === id) throw new BadRequestException('A group cannot be its own subgroup');
      await this.assertCanHoldSubgroups(parentId, ownerId);
      if ((await findGroups(ownerId)).some((g) => g.parentId === id)) {
        throw new ConflictException('A group that has subgroups cannot become a subgroup');
      }
    }

    let group = current;
    if (name !== undefined) {
      const sameName = (await findGroups(ownerId)).find((g) => g.id !== id && groupKey(g.name) === groupKey(name));
      if (sameName) {
        await mergeGroups(id, sameName.id, ownerId);
        return { merged: true, group: sameName };
      }
      const renamed = await renameGroup(id, ownerId, name);
      if (!renamed) throw new NotFoundException(`Group #${id} not found`);
      group = renamed;
    }
    if (sortOrder !== undefined) {
      const moved = await setGroupSortOrder(id, ownerId, sortOrder);
      if (!moved) throw new NotFoundException(`Group #${id} not found`);
      group = moved;
    }
    if (parentId !== undefined) {
      const placed = await setGroupParent(id, ownerId, parentId);
      if (!placed) throw new NotFoundException(`Group #${id} not found`);
      group = placed;
    }
    return { merged: false, group };
  }

  /** Groups nest one level only, so a subgroup cannot hold others. */
  private async assertCanHoldSubgroups(parentId: number, ownerId: string) {
    const parent = await findGroupById(parentId, ownerId);
    if (!parent) throw new NotFoundException(`Group #${parentId} not found`);
    if (parent.parentId !== null) throw new BadRequestException('A subgroup cannot have subgroups of its own');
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
