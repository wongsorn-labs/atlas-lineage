import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PersonsModule } from '../persons/persons.module';
import { McpAuthGuard } from './mcp-auth.guard';
import { McpController } from './mcp.controller';
import { McpDataService } from './mcp-data.service';

@Module({ imports: [AuthModule, PersonsModule], controllers: [McpController], providers: [McpDataService, McpAuthGuard] })
export class McpModule {}
