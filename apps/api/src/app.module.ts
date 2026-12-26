import { Module } from '@nestjs/common';
import { PersonsModule } from './persons/persons.module';
import { RelationshipsModule } from './relationships/relationships.module';
import { HealthController } from './health.controller';
import { AuthModule } from './auth/auth.module';
import { TreesModule } from './trees/trees.module';
import { FieldDefinitionsModule } from './field-definitions/field-definitions.module';
import { PeriodsModule } from './periods/periods.module';
import { GroupsModule } from './groups/groups.module';
import { TimelineModule } from './timeline/timeline.module';
import { OAuthModule } from './oauth/oauth.module';
import { CalendarModule } from './calendar/calendar.module';
import { McpModule } from './mcp/mcp.module';

@Module({
  imports: [AuthModule, TreesModule, PersonsModule, RelationshipsModule, FieldDefinitionsModule, PeriodsModule, GroupsModule, TimelineModule, CalendarModule, OAuthModule, McpModule],
  controllers: [HealthController],
})
export class AppModule {}
