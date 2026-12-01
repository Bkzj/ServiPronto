import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards, BadRequestException } from '@nestjs/common';
import { AppAuthGuard, type AppSession } from '../app-auth/app-auth.guard.js';
import { CurrentApp } from '../app-auth/current-app.decorator.js';
import { OpportunityAccessGuard } from './opportunity-access.guard.js';
import { isUUID } from 'class-validator';
import { JobService } from './job.service.js';
import { OpportunityService, PUBLICATION_CONSENT_TEXT, PUBLICATION_CONSENT_VERSION } from './opportunity.service.js';

@UseGuards(AppAuthGuard, OpportunityAccessGuard)
@Controller('opportunities')
export class OpportunityController {
  constructor(private readonly service: OpportunityService) {}

  @Post(':id/select') @Header('Cache-Control', 'no-store') @HttpCode(200)
  select(@CurrentApp() session: AppSession, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    if (!body || typeof body !== 'object' || Object.keys(body).length !== 1 || !('providerId' in body) ||
      typeof body.providerId !== 'string' || !isUUID(body.providerId)) throw new BadRequestException('Indicá el profesional elegido');
    return this.service.selectProvider(session.identityId, id, body.providerId.toLowerCase());
  }

  @Get('publication-consent')
  @Header('Cache-Control', 'no-store')
  publicationConsent() { return { version: PUBLICATION_CONSENT_VERSION, text: PUBLICATION_CONSENT_TEXT }; }

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@CurrentApp() session: AppSession, @Query('limit') limit?: string, @Query('cursor') cursor?: string) {
    if (limit !== undefined && !/^(?:[1-9]|[1-4]\d|50)$/.test(limit)) throw new BadRequestException('Límite inválido');
    if (cursor && !/^[A-Za-z0-9_-]{40,512}$/.test(cursor)) throw new BadRequestException('Cursor inválido');
    return this.service.listOpportunities(session.identityId, limit ? Number(limit) : 20, cursor);
  }

  @Post(':id/publish') @Header('Cache-Control', 'no-store') @HttpCode(200)
  publish(@CurrentApp() session: AppSession, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    return this.service.publish(session.identityId, id, body);
  }

  @Post(':id/revoke') @Header('Cache-Control', 'no-store') @HttpCode(200)
  revoke(@CurrentApp() session: AppSession, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    this.requireEmptyBody(body);
    return this.service.revoke(session.identityId, id);
  }

  @Post(':id/interest') @Header('Cache-Control', 'no-store') @HttpCode(200)
  interest(@CurrentApp() session: AppSession, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    this.requireEmptyBody(body);
    return this.service.expressInterest(session.identityId, id);
  }

  @Get(':id/interests')
  @Header('Cache-Control', 'no-store')
  interests(@CurrentApp() session: AppSession, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.listInterests(session.identityId, id);
  }

  @Get(':id/my-interest')
  @Header('Cache-Control', 'no-store')
  ownInterest(@CurrentApp() session: AppSession, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getOwnInterest(session.identityId, id);
  }

  private requireEmptyBody(body: unknown): void {
    if (body != null && (typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length)) throw new BadRequestException('No se admiten datos adicionales');
  }
}

@UseGuards(AppAuthGuard, OpportunityAccessGuard)
@Controller('opportunities')
export class SelectionController {
  constructor(private readonly jobs: JobService) {}

  @Get(':id/selection') @Header('Cache-Control', 'no-store')
  detail(@CurrentApp() session: AppSession, @Param('id', ParseUUIDPipe) id: string) {
    return this.jobs.selection(session.identityId, id);
  }
}
