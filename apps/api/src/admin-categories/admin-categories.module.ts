import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AdminCategoriesController } from './admin-categories.controller.js';
import { AdminCategoriesService } from './admin-categories.service.js';

@Module({ imports: [AuthModule], controllers: [AdminCategoriesController], providers: [AdminCategoriesService] })
export class AdminCategoriesModule {}
