import { BadRequestException, Controller, Get, Header, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { AppAuthGuard, type AppSession } from '../app-auth/app-auth.guard.js';
import { CurrentApp } from '../app-auth/current-app.decorator.js';
import { OpportunityAccessGuard } from './opportunity-access.guard.js';
import { JobService } from './job.service.js';

@UseGuards(AppAuthGuard, OpportunityAccessGuard)
@Controller('jobs')
export class JobController {
  constructor(private readonly jobs: JobService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@CurrentApp() session: AppSession, @Query('limit') limit?: string, @Query('cursor') cursor?: string) {
    if (limit !== undefined && (typeof limit !== 'string' || !/^(?:[1-9]|[1-4]\d|50)$/.test(limit))) throw new BadRequestException('Límite inválido');
    if (cursor !== undefined && !isUUID(cursor)) throw new BadRequestException('Cursor inválido');
    return this.jobs.list(session.identityId, Number(limit ?? 20), cursor);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  detail(@CurrentApp() session: AppSession, @Param('id', ParseUUIDPipe) id: string) {
    return this.jobs.detail(session.identityId, id);
  }
}
