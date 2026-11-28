import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { GroupsModule } from './groups.module';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { AuthService } from '../auth/auth.service';
import { TreeMemberGuard } from '../trees/tree-member.guard';

const groups = [
  { id: 1, treeId: 1, name: 'เพื่อนมัธยม', sortOrder: 0 },
  { id: 2, treeId: 1, name: 'เพื่อนชมรม', sortOrder: 1 },
];
const mockReorder = jest.fn();

jest.mock('@wongsorn-labs/atlas-lineage-db', () => ({
  findGroups: jest.fn(async () => groups),
  findGroupById: jest.fn(async (id: number) => groups.find((g) => g.id === id) ?? null),
  renameGroup: jest.fn(),
  setGroupSortOrder: jest.fn(async (id: number, _t: number, sortOrder: number) => ({ ...groups.find((g) => g.id === id), sortOrder })),
  mergeGroups: jest.fn(),
  countPeriodsInGroup: jest.fn(async () => 0),
  deleteGroup: jest.fn(),
  reorderGroups: (...args: unknown[]) => mockReorder(...args),
}));

describe('GroupsController (integration)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({ imports: [GroupsModule] })
      .overrideGuard(SupabaseAuthGuard).useValue({ canActivate: () => true })
      .overrideGuard(TreeMemberGuard).useValue({ canActivate: () => true })
      .overrideProvider(AuthService).useValue({})
      .compile();
    app = module.createNestApplication<NestExpressApplication>({ bodyParser: false });
    app.useBodyParser('json', { limit: '300kb' });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => { await app.close(); });
  beforeEach(() => mockReorder.mockClear());

  it('PATCH /api/groups/order is routed to reorder, not read as a group id', async () => {
    await request(app.getHttpServer()).patch('/api/groups/order?treeId=1').send({ groupIds: [2, 1] }).expect(200);
    expect(mockReorder).toHaveBeenCalledWith(1, [2, 1]);
  });

  it('PATCH /api/groups/order with a missing group → 400', () =>
    request(app.getHttpServer()).patch('/api/groups/order?treeId=1').send({ groupIds: [2] }).expect(400));

  it('PATCH /api/groups/:id still updates a single group', async () => {
    await request(app.getHttpServer()).patch('/api/groups/1?treeId=1').send({ sortOrder: 5 }).expect(200);
    expect(mockReorder).not.toHaveBeenCalled();
  });
});
