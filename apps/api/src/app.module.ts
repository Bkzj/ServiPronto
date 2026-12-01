import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { validateEnvironment } from './config/environment.js';
import { serializeHttpRequest } from './config/http-logging.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { AdminModule } from './admin/admin.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BusinessModulesModule } from './modules/business-modules.module.js';
import { AppAuthModule } from './app-auth/app-auth.module.js';
import { ClientOnboardingModule } from './onboarding/client-onboarding.module.js';
import { ProviderOnboardingModule } from './onboarding/provider-onboarding.module.js';
import { ProviderReviewModule } from './admin-provider-review/provider-review.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { ServiceRequestModule } from './service-requests/service-request.module.js';
import { AdminCategoriesModule } from './admin-categories/admin-categories.module.js';
import { SavedAddressesModule } from './saved-addresses/saved-addresses.module.js';
import { OpportunityModule } from './opportunities/opportunity.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../../.env', '.env'], validate: validateEnvironment }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.get('LOG_LEVEL', 'info'),
          serializers: { req: serializeHttpRequest },
          redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers.set-cookie'],
        },
      }),
    }),
    DatabaseModule,
    HealthModule,
    AuthModule,
    AppAuthModule,
    ClientOnboardingModule,
    ProviderOnboardingModule,
    ProviderReviewModule,
    CatalogModule,
    ServiceRequestModule,
    AdminCategoriesModule,
    SavedAddressesModule,
    OpportunityModule,
    AdminModule,
    BusinessModulesModule,
  ],
})
export class AppModule {}
