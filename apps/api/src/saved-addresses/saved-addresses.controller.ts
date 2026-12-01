import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { AppAuthGuard, type AppSession } from '../app-auth/app-auth.guard.js';
import { CurrentApp } from '../app-auth/current-app.decorator.js';
import { SavedAddressDto } from './saved-addresses.dto.js';
import { SavedAddressesService } from './saved-addresses.service.js';

@UseGuards(AppAuthGuard)
@Controller('saved-addresses')
export class SavedAddressesController {
  constructor(private readonly service: SavedAddressesService) {}
  @Get() @Header('Cache-Control', 'no-store') list(@CurrentApp() session: AppSession) {
    return this.service.list(session.identityId);
  }
  @Post() @Header('Cache-Control', 'no-store') create(
    @CurrentApp() session: AppSession,
    @Body(
      new ValidationPipe({
        expectedType: SavedAddressDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    input: SavedAddressDto,
  ) {
    return this.service.create(session.identityId, input);
  }
  @Delete(':id') @Header('Cache-Control', 'no-store') @HttpCode(204) remove(
    @CurrentApp() session: AppSession,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.remove(session.identityId, id);
  }
  @Put(':id') @Header('Cache-Control', 'no-store') update(
    @CurrentApp() session: AppSession,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(
      new ValidationPipe({
        expectedType: SavedAddressDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    input: SavedAddressDto,
  ) {
    return this.service.update(session.identityId, id, input);
  }
}
