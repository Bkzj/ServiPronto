import { Module } from '@nestjs/common';
import { AppAuthModule } from '../app-auth/app-auth.module.js';
import { ServiceRequestController } from './service-request.controller.js';
import { ServiceRequestService } from './service-request.service.js';

@Module({ imports: [AppAuthModule], controllers: [ServiceRequestController], providers: [ServiceRequestService] })
export class ServiceRequestModule {}
