import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, UseGuards, ValidationPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { AdminAuthGuard } from '../auth/admin-auth.guard.js';
import { CurrentAdmin } from '../auth/current-admin.decorator.js';
import type { SafeAdminProfile } from '../auth/auth.types.js';
import { ProviderReviewService, type ReviewOutcome } from './provider-review.service.js';

class ReviewDecisionDto {
  @IsIn(['APPROVED', 'CHANGES_REQUIRED', 'REJECTED'])
  status!: ReviewOutcome;

  @IsInt()
  @Min(1)
  presentationVersion!: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

@ApiTags('provider-reviews')
@ApiBearerAuth()
@UseGuards(AdminAuthGuard)
@Controller('admin/provider-reviews')
export class ProviderReviewController {
  constructor(private readonly service: ProviderReviewService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list() { return this.service.list(); }

  @Get(':providerId')
  @Header('Cache-Control', 'no-store')
  detail(@Param('providerId', ParseUUIDPipe) providerId: string) { return this.service.detail(providerId); }

  @Post(':providerId/decision')
  @Header('Cache-Control', 'no-store')
  @HttpCode(200)
  decide(@Param('providerId', ParseUUIDPipe) providerId: string, @CurrentAdmin() admin: SafeAdminProfile, @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })) input: ReviewDecisionDto) {
    return this.service.decide(providerId, admin.id, input.status, input.presentationVersion, input.reason);
  }
}
