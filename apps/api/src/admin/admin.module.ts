import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AdminController } from './admin.controller.js';
import { AdminMetricsService } from './admin-metrics.service.js';

@Module({ imports: [AuthModule], controllers: [AdminController], providers: [AdminMetricsService] })
export class AdminModule {}
