import 'reflect-metadata';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { GroupsService } from './groups.service';

const groups = [
  { id: 1, name: 'เพื่อนมัธยม', sortOrder: 0, parentId: null },
  { id: 2, name: 'เพื่อนชมรม', sortOrder: 1, parentId: 1 },
  { id: 3, name: 'ครู', sortOrder: 2, parentId: null },
];

const mockReorder = jest.fn();
const mockRename = jest.fn(async (id: number) => groups.find((g) => g.id === id));
const mockSetParent = jest.fn(async (id: number, _owner: string, parentId: number | null) => ({ ...groups.find((g) => g.id === id), parentId }));
const mockCreateSubgroup = jest.fn();
jest.mock('@wongsorn-labs/atlas-lineage-db', () => ({
  findGroups: jest.fn(async () => groups),
  findGroupById: jest.fn(async (id: number) => groups.find((g) => g.id === id) ?? null),
  renameGroup: (...args: [number]) => mockRename(...args),
  setGroupParent: (...args: [number, string, number | null]) => mockSetParent(...args),
  createSubgroup: (...args: unknown[]) => mockCreateSubgroup(...args),
  setGroupSortOrder: jest.fn(),
  mergeGroups: jest.fn(),
  countPeriodsInGroup: jest.fn(),
  deleteGroup: jest.fn(),
  reorderGroups: (...args: unknown[]) => mockReorder(...args),
}));

describe('GroupsService.reorder', () => {
  const service = new GroupsService();
  beforeEach(() => mockReorder.mockClear());

  it('saves a complete new order', async () => {
    await service.reorder('user-1', { groupIds: [3, 1, 2] });
    expect(mockReorder).toHaveBeenCalledWith('user-1', [3, 1, 2]);
  });

  it('rejects a list that leaves a group out', async () => {
    await expect(service.reorder('user-1', { groupIds: [3, 1] })).rejects.toBeInstanceOf(BadRequestException);
    expect(mockReorder).not.toHaveBeenCalled();
  });

  it('rejects an id of another user', async () => {
    await expect(service.reorder('user-1', { groupIds: [1, 2, 99] })).rejects.toBeInstanceOf(BadRequestException);
    expect(mockReorder).not.toHaveBeenCalled();
  });

  it('rejects duplicate ids', async () => {
    await expect(service.reorder('user-1', { groupIds: [1, 1, 2] })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an empty or malformed body', async () => {
    await expect(service.reorder('user-1', { groupIds: [] })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.reorder('user-1', {})).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('GroupsService subgroups', () => {
  const service = new GroupsService();
  beforeEach(() => jest.clearAllMocks());

  it('creates a subgroup and passes on which periods to move', async () => {
    mockCreateSubgroup.mockResolvedValue({ id: 9 });
    await service.createSubgroup('user-1', { name: ' Echo ', parentId: 1, periodIds: [4, 5] });
    expect(mockCreateSubgroup).toHaveBeenCalledWith('user-1', { name: 'Echo', parentId: 1, periodIds: [4, 5] });
  });

  it('refuses a name that is taken, an unknown parent, a subgroup as parent, and a blank name', async () => {
    mockCreateSubgroup.mockResolvedValue(null);
    await expect(service.createSubgroup('user-1', { name: 'ครู', parentId: 1 })).rejects.toBeInstanceOf(ConflictException);
    await expect(service.createSubgroup('user-1', { name: 'Echo', parentId: 99 })).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.createSubgroup('user-1', { name: 'Echo', parentId: 2 })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.createSubgroup('user-1', { name: ' ', parentId: 1 })).rejects.toBeInstanceOf(BadRequestException);
    expect(mockCreateSubgroup).toHaveBeenCalledTimes(1);
  });

  it('moves a group into another and back out', async () => {
    expect((await service.update(3, 'user-1', { parentId: 1 })).group).toMatchObject({ id: 3, parentId: 1 });
    expect((await service.update(2, 'user-1', { parentId: null })).group).toMatchObject({ id: 2, parentId: null });
  });

  it('never nests two deep, and saves nothing of a refused update', async () => {
    await expect(service.update(1, 'user-1', { name: 'ใหม่', parentId: 3 })).rejects.toBeInstanceOf(ConflictException);
    await expect(service.update(3, 'user-1', { parentId: 2 })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.update(3, 'user-1', { parentId: 3 })).rejects.toBeInstanceOf(BadRequestException);
    expect(mockSetParent).not.toHaveBeenCalled();
    expect(mockRename).not.toHaveBeenCalled();
  });
});
