import { Module } from '@nestjs/common';
import { AppAuthModule } from '../app-auth/app-auth.module.js';
import { OpportunityAccessGuard } from './opportunity-access.guard.js';
import { OpportunityController, SelectionController } from './opportunity.controller.js';
import { JobController } from './job.controller.js';
import { JobService } from './job.service.js';
import { OpportunityService } from './opportunity.service.js';

@Module({ imports: [AppAuthModule], controllers: [OpportunityController, SelectionController, JobController], providers: [OpportunityService, JobService, OpportunityAccessGuard] })
export class OpportunityModule {}
