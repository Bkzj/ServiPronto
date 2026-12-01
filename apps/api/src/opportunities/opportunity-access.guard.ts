import { CanActivate, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** La difusión real permanece deshabilitada hasta verificar las categorías. */
@Injectable()
export class OpportunityAccessGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(): boolean {
    if (this.config.get<string>('NODE_ENV') === 'production' ||
        this.config.get<string>('OPPORTUNITIES_TEST_ENABLED') !== 'true') {
      throw new ServiceUnavailableException('Las oportunidades aún no están disponibles');
    }
    return true;
  }
}
