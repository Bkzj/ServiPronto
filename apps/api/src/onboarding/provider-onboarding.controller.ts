import { Body, Controller, Get, Header, HttpCode, Post, Put, UseGuards, ValidationPipe } from '@nestjs/common';
import { AppAuthGuard, type AppSession } from '../app-auth/app-auth.guard.js';
import { CurrentApp } from '../app-auth/current-app.decorator.js';
import { ProviderDraftDto } from './provider-onboarding.dto.js';
import { ProviderOnboardingService } from './provider-onboarding.service.js';

@UseGuards(AppAuthGuard)
@Controller('onboarding/provider')
export class ProviderOnboardingController {
  constructor(private readonly service: ProviderOnboardingService) {}
  @Get('categories') categories() { return this.service.categories(); }
  @Get() @Header('Cache-Control', 'no-store') get(@CurrentApp() session: AppSession) { return this.service.get(session.identityId); }
  @Put() @Header('Cache-Control', 'no-store') save(@CurrentApp() session: AppSession, @Body(new ValidationPipe({ expectedType: ProviderDraftDto, whitelist: true, forbidNonWhitelisted: true, transform: true })) input: ProviderDraftDto) { return this.service.save(session.identityId, input); }
  @Post('submit') @Header('Cache-Control', 'no-store') @HttpCode(200) submit(@CurrentApp() session: AppSession) { return this.service.submit(session.identityId); }
}
