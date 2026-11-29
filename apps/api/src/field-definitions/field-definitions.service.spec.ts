import 'reflect-metadata';
import { ConflictException } from '@nestjs/common';
import { FieldDefinitionsService } from './field-definitions.service';

const mockCreate = jest.fn();
jest.mock('@wongsorn-labs/atlas-lineage-db', () => ({
  findFieldDefinitions: jest.fn(),
  createFieldDefinition: (...args: unknown[]) => mockCreate(...args),
  updateFieldDefinition: jest.fn(),
  deleteFieldDefinition: jest.fn(),
}));

describe('FieldDefinitionsService.create', () => {
  const service = new FieldDefinitionsService();
  const dto = { key: 'school', label: 'School' };
  beforeEach(() => mockCreate.mockReset());

  it('applies the defaults for category, type and visibility', async () => {
    mockCreate.mockResolvedValue({ id: 1 });
    await service.create(1, dto as never, 'u1');
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({ treeId: 1, category: 'general', valueType: 'text', visibility: 'members', createdBy: 'u1' }),
    );
  });

  it('turns a duplicate key (unique violation) into 409 Conflict', async () => {
    mockCreate.mockRejectedValue(Object.assign(new Error('duplicate key value'), { code: '23505' }));
    await expect(service.create(1, dto as never, 'u1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('lets other database errors through unchanged', async () => {
    const boom = Object.assign(new Error('connection lost'), { code: '08006' });
    mockCreate.mockRejectedValue(boom);
    await expect(service.create(1, dto as never, 'u1')).rejects.toBe(boom);
  });
});
