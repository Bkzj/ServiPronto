import { Controller, Get, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AppAuthGuard } from '../app-auth/app-auth.guard.js';
import { CatalogService } from './catalog.service.js';
import { CatalogPublicationGuard } from './catalog-publication.guard.js';

@ApiTags('catalog')
@ApiBearerAuth('AppBearer')
@UseGuards(AppAuthGuard)
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('categories')
  categories() { return this.catalog.categories(); }

  @Get('providers')
  @UseGuards(CatalogPublicationGuard)
  providers(@Query('categoryId', new ParseUUIDPipe({ optional: true })) categoryId?: string) {
    return this.catalog.providers(categoryId);
  }
}
