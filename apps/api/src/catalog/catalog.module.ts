import { Module } from '@nestjs/common';
import { AppAuthModule } from '../app-auth/app-auth.module.js';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';
import { CatalogPublicationGuard } from './catalog-publication.guard.js';

@Module({ imports: [AppAuthModule], controllers: [CatalogController], providers: [CatalogService, CatalogPublicationGuard] })
export class CatalogModule {}
