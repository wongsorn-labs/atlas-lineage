import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  findAllPersons,
  findPersonById,
  createPerson,
  updatePerson,
  deletePerson,
  findFieldDefinitions,
  ensureContactsSpace,
  findMemberRole,
  findTreeKind,
  movePerson,
} from '@wongsorn-labs/atlas-lineage-db';
import { MoveToFamilySchema, type FieldDefinition, type MoveToFamilyInput, type Person, type TreeRole } from '@wongsorn-labs/atlas-lineage-shared';
import type { CreatePersonDto } from './dto/create-person.dto';
import type { UpdatePersonDto } from './dto/update-person.dto';
import { validateAttributes, filterAttributesForRole } from '../field-definitions/field-attributes';

@Injectable()
export class PersonsService {
  async findAll(treeId: number, role?: TreeRole) {
    const people = await findAllPersons(treeId);
    return this.applyVisibility(people, role);
  }

  async findOne(id: number, treeId: number, role?: TreeRole) {
    const person = await findPersonById(id, treeId);
    if (!person) throw new NotFoundException(`Person #${id} not found`);
    const [shaped] = await this.applyVisibility([person], role);
    return shaped;
  }

  async create(dto: CreatePersonDto) {
    const attributes = dto.attributes
      ? validateAttributes(dto.attributes, await findFieldDefinitions(dto.treeId))
      : undefined;
    return createPerson({ ...dto, attributes });
  }

  async update(id: number, treeId: number, dto: UpdatePersonDto) {
    await this.assertWritable(id, treeId);
    const attributes = dto.attributes
      ? validateAttributes(dto.attributes, await findFieldDefinitions(treeId))
      : undefined;
    const person = await updatePerson(id, treeId, { ...dto, attributes });
    if (!person) throw new NotFoundException(`Person #${id} not found`);
    return person;
  }

  async remove(id: number, treeId: number) {
    await this.assertWritable(id, treeId);
    const deleted = await deletePerson(id, treeId);
    if (!deleted) throw new NotFoundException(`Person #${id} not found`);
    return { deleted: true };
  }

  /** For someone who was put in a Family only to be on a timeline: they go to the caller's own contacts. */
  async moveToContacts(id: number, treeId: number, userId: string) {
    await this.assertCanEdit(treeId, userId);
    await this.assertWritable(id, treeId);
    if ((await findTreeKind(treeId)) === 'contacts') throw new BadRequestException('This person is already a contact');
    return this.move(id, treeId, { treeId: await ensureContactsSpace(userId) }, userId);
  }

  /** Puts one of the caller's contacts in a Family they can edit, or in a new one named after them. */
  async moveToFamily(id: number, treeId: number, body: unknown, userId: string) {
    const parsed = MoveToFamilySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Give either familyId or newFamilyName');
    await this.assertCanEdit(treeId, userId);
    if ((await findTreeKind(treeId)) !== 'contacts') throw new BadRequestException('Only a contact can be moved to a Family');
    await this.assertWritable(id, treeId);
    const target: MoveToFamilyInput = parsed.data;
    if ('newFamilyName' in target) return this.move(id, treeId, target, userId);

    await this.assertCanEdit(target.familyId, userId);
    if ((await findTreeKind(target.familyId)) !== 'family') throw new BadRequestException('Choose a Family');
    return this.move(id, treeId, { treeId: target.familyId }, userId);
  }

  /** A move changes both the tree it leaves and the one it enters, so the caller must be able to edit each. */
  private async assertCanEdit(treeId: number, userId: string) {
    const role = await findMemberRole(treeId, userId);
    if (!role) throw new NotFoundException('Tree not found or no access');
    if (role === 'viewer') throw new ForbiddenException('Insufficient role');
  }

  private async move(id: number, fromTreeId: number, to: Parameters<typeof movePerson>[2], userId: string) {
    const result = await movePerson(id, fromTreeId, to, userId);
    if (result.ok) return result.person;
    if (result.reason === 'not_found') throw new NotFoundException(`Person #${id} not found`);
    throw new ConflictException(
      result.reason === 'linked'
        ? 'This person is linked to another Family, or a link request is waiting'
        : 'This person has relationships. Remove them first',
    );
  }

  /** Hides restricted attribute values from viewers. Definitions are loaded only when a viewer needs them. */
  private async applyVisibility(people: Person[], role?: TreeRole): Promise<Person[]> {
    if (role !== 'viewer') return people;
    const defsByTree = new Map<number, FieldDefinition[]>();
    for (const p of people) {
      if (!defsByTree.has(p.treeId)) defsByTree.set(p.treeId, await findFieldDefinitions(p.treeId));
    }
    return people.map((p) => ({
      ...p,
      attributes: filterAttributesForRole(p.attributes, defsByTree.get(p.treeId) ?? [], role),
    }));
  }

  /** A person visible to `treeId` only via a cross-tree link is read-only from that tree. */
  private async assertWritable(id: number, treeId: number) {
    const person = await findPersonById(id, treeId);
    if (!person) throw new NotFoundException(`Person #${id} not found`);
    if (person.treeId !== treeId) throw new ForbiddenException('Only the origin tree can edit this person');
  }
}
