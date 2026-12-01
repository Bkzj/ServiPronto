import { Controller, Get, Header, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AdminAuthGuard } from '../auth/admin-auth.guard.js';
import { moduleRegistry } from '../modules/module-registry.js';
import { AdminMetricsService } from './admin-metrics.service.js';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(AdminAuthGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly metrics: AdminMetricsService) {}

  @Get('metrics')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ description: 'Cantidades operativas agregadas; no representa servicios realizados' })
  summary() { return this.metrics.summary(); }

  @Get('modules')
  @ApiOkResponse({ description: 'Fronteras modulares y estado real' })
  modules() {
    return { modules: moduleRegistry };
  }
}
