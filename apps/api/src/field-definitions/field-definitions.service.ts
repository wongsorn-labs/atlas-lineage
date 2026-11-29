import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  findFieldDefinitions,
  createFieldDefinition,
  updateFieldDefinition,
  deleteFieldDefinition,
} from '@wongsorn-labs/atlas-lineage-db';
import type { CreateFieldDefinitionDto, UpdateFieldDefinitionDto } from './dto/field-definition.dto';

@Injectable()
export class FieldDefinitionsService {
  findAll(treeId: number) {
    return findFieldDefinitions(treeId);
  }

  async create(treeId: number, dto: CreateFieldDefinitionDto, userId: string) {
    try {
      return await createFieldDefinition({
        treeId,
        key: dto.key,
        label: dto.label,
        category: dto.category ?? 'general',
        valueType: dto.valueType ?? 'text',
        visibility: dto.visibility ?? 'members',
        createdBy: userId,
      });
    } catch (error) {
      // 23505 = unique_violation on (tree_id, key)
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException(`A field with the key "${dto.key}" already exists in this tree`);
      }
      throw error;
    }
  }

  async update(id: number, treeId: number, dto: UpdateFieldDefinitionDto) {
    const row = await updateFieldDefinition(id, treeId, dto);
    if (!row) throw new NotFoundException(`Field #${id} not found`);
    return row;
  }

  async remove(id: number, treeId: number) {
    const deleted = await deleteFieldDefinition(id, treeId);
    if (!deleted) throw new NotFoundException(`Field #${id} not found`);
    return { deleted: true };
  }
}
