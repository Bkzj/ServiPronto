import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, UseGuards, ValidationPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsDefined, IsOptional, IsString, MaxLength } from 'class-validator';
import { AdminAuthGuard } from '../auth/admin-auth.guard.js';
import { AdminCategoriesService } from './admin-categories.service.js';
import { CurrentAdmin } from '../auth/current-admin.decorator.js';
import type { SafeAdminProfile } from '../auth/auth.types.js';

class CategoryAvailabilityDto {
  @IsDefined()
  @IsBoolean()
  enabled!: boolean;
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

@ApiTags('admin-categories')
@ApiBearerAuth()
@UseGuards(AdminAuthGuard)
@Controller('admin/categories')
export class AdminCategoriesController {
  constructor(private readonly categories: AdminCategoriesService) {}

  @Get()
  list() { return this.categories.list(); }

  @Patch(':id/availability')
  setEnabled(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: SafeAdminProfile,
    @Body(new ValidationPipe({ expectedType: CategoryAvailabilityDto, whitelist: true, forbidNonWhitelisted: true })) input: CategoryAvailabilityDto,
  ) { return this.categories.setEnabled(id, input.enabled, admin.id, input.reason); }

  @Patch(':id/opportunities-authorization')
  setOpportunitiesEnabled(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: SafeAdminProfile,
    @Body(new ValidationPipe({ expectedType: CategoryAvailabilityDto, whitelist: true, forbidNonWhitelisted: true })) input: CategoryAvailabilityDto,
  ) { return this.categories.setOpportunitiesEnabled(id, input.enabled, admin.id, input.reason); }
}
