import { Module } from '@nestjs/common';
import { GroupsController } from './groups.controller';
import { GroupsService } from './groups.service';
import { TreesModule } from '../trees/trees.module';

@Module({
  imports: [TreesModule],
  controllers: [GroupsController],
  providers: [GroupsService],
})
export class GroupsModule {}
