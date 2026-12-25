import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  findPeriods,
  createPeriod,
  deletePeriod,
  isPersonVisibleToUser,
  findOrCreateGroup,
} from '@wongsorn-labs/atlas-lineage-db';
import { CreatePeriodSchema } from '@wongsorn-labs/atlas-lineage-shared';
import type { CreatePeriodDto } from './dto/create-period.dto';

/** Shared schema check: group name, year range, and to-year not before from-year. */
export function parsePeriodInput(dto: CreatePeriodDto) {
  const result = CreatePeriodSchema.safeParse(dto);
  if (!result.success) throw new BadRequestException(result.error.issues[0]?.message ?? 'Invalid period');
  return result.data;
}

@Injectable()
export class PeriodsService {
  findAll(ownerId: string) {
    return findPeriods(ownerId);
  }

  async create(dto: CreatePeriodDto, ownerId: string) {
    const input = parsePeriodInput(dto);
    if (!(await isPersonVisibleToUser(input.personId, ownerId))) throw new NotFoundException(`Person #${input.personId} not found`);
    const group = await findOrCreateGroup(ownerId, input.groupName);
    return createPeriod({
      ownerId,
      personId: input.personId,
      groupId: group.id,
      fromYear: input.fromYear,
      toYear: input.toYear ?? null,
    });
  }

  async remove(id: number, ownerId: string) {
    const deleted = await deletePeriod(id, ownerId);
    if (!deleted) throw new NotFoundException(`Period #${id} not found`);
    return { deleted: true };
  }
}
