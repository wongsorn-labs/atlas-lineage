import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { GroupsService } from './groups.service';

const groups = [
  { id: 1, name: 'เพื่อนมัธยม', sortOrder: 0 },
  { id: 2, name: 'เพื่อนชมรม', sortOrder: 1 },
  { id: 3, name: 'ครู', sortOrder: 2 },
];

const mockReorder = jest.fn();
jest.mock('@wongsorn-labs/atlas-lineage-db', () => ({
  findGroups: jest.fn(async () => groups),
  findGroupById: jest.fn(),
  renameGroup: jest.fn(),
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
