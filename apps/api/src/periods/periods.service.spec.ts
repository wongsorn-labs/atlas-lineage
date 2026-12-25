import 'reflect-metadata';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { parsePeriodInput, PeriodsService } from './periods.service';

jest.mock('@wongsorn-labs/atlas-lineage-db', () => ({
  isPersonVisibleToUser: jest.fn(async (id: number) => id === 2),
  findOrCreateGroup: jest.fn(async () => ({ id: 9 })),
  createPeriod: jest.fn(async () => ({ id: 1 })),
  isPeriodVisibleToOwner: jest.fn(async (id: number) => id === 1),
  updatePeriod: jest.fn(async () => true),
}));
const db = jest.requireMock('@wongsorn-labs/atlas-lineage-db') as Record<string, jest.Mock>;

const base = { personId: 2, groupName: 'เพื่อนสมัยประถม', fromYear: 2550 };

describe('parsePeriodInput', () => {
  it('accepts an ongoing period (no toYear)', () => {
    expect(parsePeriodInput(base as any).toYear).toBeUndefined();
  });

  it('accepts a closed period where toYear equals fromYear', () => {
    expect(parsePeriodInput({ ...base, toYear: 2550 } as any).toYear).toBe(2550);
  });

  it('rejects toYear before fromYear', () => {
    expect(() => parsePeriodInput({ ...base, toYear: 2549 } as any)).toThrow(BadRequestException);
  });

  it('rejects an empty group name', () => {
    expect(() => parsePeriodInput({ ...base, groupName: '   ' } as any)).toThrow(BadRequestException);
  });

  it('rejects a year outside the supported range', () => {
    expect(() => parsePeriodInput({ ...base, fromYear: 1500 } as any)).toThrow(BadRequestException);
  });
});

describe('PeriodsService.create', () => {
  const service = new PeriodsService();
  beforeEach(() => jest.clearAllMocks());

  it("stores the period on the caller's own timeline", async () => {
    await service.create(base as any, 'user-1');
    expect(db.findOrCreateGroup).toHaveBeenCalledWith('user-1', base.groupName);
    expect(db.createPeriod).toHaveBeenCalledWith({ ownerId: 'user-1', personId: 2, groupId: 9, fromYear: 2550, toYear: null });
  });

  it('answers 404 for a person the caller cannot see, without making the group', async () => {
    await expect(service.create({ ...base, personId: 3 } as any, 'user-1')).rejects.toThrow(NotFoundException);
    expect(db.isPersonVisibleToUser).toHaveBeenCalledWith(3, 'user-1');
    expect(db.findOrCreateGroup).not.toHaveBeenCalled();
  });
});

describe('PeriodsService.update', () => {
  const service = new PeriodsService();
  const change = { groupName: 'Club', fromYear: 2010, toYear: 2014 };
  beforeEach(() => jest.clearAllMocks());

  it('changes the group and years, and can reopen a closed period', async () => {
    await service.update(1, change, 'user-1');
    expect(db.findOrCreateGroup).toHaveBeenCalledWith('user-1', 'Club');
    expect(db.updatePeriod).toHaveBeenCalledWith(1, 'user-1', { groupId: 9, fromYear: 2010, toYear: 2014 });
    await service.update(1, { ...change, toYear: null }, 'user-1');
    expect(db.updatePeriod).toHaveBeenLastCalledWith(1, 'user-1', { groupId: 9, fromYear: 2010, toYear: null });
  });

  it("answers 404 for a period that is not on the caller's timeline, without making the group", async () => {
    await expect(service.update(2, change, 'user-1')).rejects.toThrow(NotFoundException);
    expect(db.isPeriodVisibleToOwner).toHaveBeenCalledWith(2, 'user-1');
    expect(db.findOrCreateGroup).not.toHaveBeenCalled();
  });

  it.each([
    ['years out of order', { ...change, toYear: 2009 }],
    ['a year out of range', { ...change, fromYear: 1500 }],
    ['no toYear', { groupName: 'Club', fromYear: 2010 }],
    ['a blank group', { ...change, groupName: ' ' }],
  ])('refuses %s', async (_name, body) => {
    await expect(service.update(1, body, 'user-1')).rejects.toThrow(BadRequestException);
    expect(db.updatePeriod).not.toHaveBeenCalled();
  });
});
