import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ProviderReviewController } from './provider-review.controller.js';
import { ProviderReviewService } from './provider-review.service.js';

@Module({ imports: [AuthModule], controllers: [ProviderReviewController], providers: [ProviderReviewService] })
export class ProviderReviewModule {}
