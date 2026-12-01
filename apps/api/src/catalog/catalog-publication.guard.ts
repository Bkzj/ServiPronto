import { CanActivate, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** La habilitación de altas no implica autorización para publicar perfiles. */
@Injectable()
export class CatalogPublicationGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(): boolean {
    // La bandera es solo para desarrollo: aún no existe autorización de
    // publicación por categoría ni validación de oficios regulados.
    if (this.config.get<string>('NODE_ENV') === 'production' ||
        this.config.get<string>('CATALOG_PUBLICATION_ENABLED') !== 'true') {
      throw new ServiceUnavailableException('El catálogo de proveedores todavía no está disponible');
    }
    return true;
  }
}
