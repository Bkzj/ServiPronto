import { Module } from '@nestjs/common';
import { AppAuthModule } from '../app-auth/app-auth.module.js';
import { ProviderOnboardingController } from './provider-onboarding.controller.js';
import { ProviderOnboardingService } from './provider-onboarding.service.js';

@Module({ imports: [AppAuthModule], controllers: [ProviderOnboardingController], providers: [ProviderOnboardingService] })
export class ProviderOnboardingModule {}
