import { BadRequestException, Body, Controller, Get, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards, ValidationPipe } from '@nestjs/common';
import { AppAuthGuard, type AppSession } from '../app-auth/app-auth.guard.js';
import { CurrentApp } from '../app-auth/current-app.decorator.js';
import { CreateServiceRequestDto } from './service-request.dto.js';
import { ServiceRequestService } from './service-request.service.js';

@UseGuards(AppAuthGuard)
@Controller('service-requests')
export class ServiceRequestController {
  constructor(private readonly service: ServiceRequestService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  create(@CurrentApp() session: AppSession, @Headers('idempotency-key') key: string | undefined, @Body(new ValidationPipe({ expectedType: CreateServiceRequestDto, whitelist: true, forbidNonWhitelisted: true, transform: true })) input: CreateServiceRequestDto) {
    return this.service.create(session.identityId, key ?? '', input);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@CurrentApp() session: AppSession, @Query('limit') limitInput?: string, @Query('cursor') cursor?: string) {
    if (limitInput !== undefined && !/^(?:[1-9]|[1-4]\d|50)$/.test(limitInput)) throw new BadRequestException('Límite inválido');
    if (cursor && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(cursor)) throw new BadRequestException('Cursor inválido');
    return this.service.list(session.identityId, limitInput ? Number(limitInput) : 20, cursor);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  detail(@CurrentApp() session: AppSession, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.detail(session.identityId, id);
  }

  @Post(':id/withdraw')
  @Header('Cache-Control', 'no-store')
  @HttpCode(200)
  withdraw(@CurrentApp() session: AppSession, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    if (body != null && (typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 0)) {
      throw new BadRequestException('El retiro no admite datos adicionales');
    }
    return this.service.withdraw(session.identityId, id);
  }
}
