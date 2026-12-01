import { Module } from '@nestjs/common';
import { AppAuthModule } from '../app-auth/app-auth.module.js';
import { SavedAddressesController } from './saved-addresses.controller.js';
import { SavedAddressesService } from './saved-addresses.service.js';

@Module({ imports: [AppAuthModule], controllers: [SavedAddressesController], providers: [SavedAddressesService] })
export class SavedAddressesModule {}
