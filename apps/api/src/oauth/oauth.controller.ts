import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { readSessionToken } from '../auth/access-token';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { ConsentDto } from './dto/consent.dto';
import { OAuthService } from './oauth.service';

/** Backs the consent page, where a signed-in user lets an app such as Claude read their people. */
@Controller('oauth/authorizations')
@UseGuards(SupabaseAuthGuard)
export class OAuthController {
  constructor(private readonly oauthService: OAuthService) {}

  @Get(':id')
  getRequest(@Param('id') id: string, @Req() req: Request) {
    return this.oauthService.getRequest(id, readSessionToken(req)!);
  }

  @Post(':id/consent')
  @HttpCode(200)
  decide(@Param('id') id: string, @Body() body: ConsentDto, @Req() req: Request) {
    return this.oauthService.decide(id, body.action, readSessionToken(req)!);
  }
}
