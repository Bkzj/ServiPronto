import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, errors, jwtVerify } from 'jose';
import { isEmail } from 'class-validator';

@Injectable()
export class SocialIdentityVerifier {
  private keys?: ReturnType<typeof createRemoteJWKSet>;

  constructor(private readonly config: ConfigService) {}

  async verifiedEmail(idToken: string): Promise<string> {
    const domain = this.config.get<string>('AUTH0_DOMAIN');
    const clientId = this.config.get<string>('AUTH0_CLIENT_ID');
    if (!domain || !clientId) throw new ServiceUnavailableException('Acceso social sin configurar');
    const issuer = `https://${domain}/`;
    this.keys ??= createRemoteJWKSet(new URL('.well-known/jwks.json', issuer), { timeoutDuration: 5000 });
    try {
      const { payload } = await jwtVerify(idToken, this.keys, {
        issuer, audience: clientId, algorithms: ['RS256'], maxTokenAge: '10m',
        requiredClaims: ['exp', 'iat', 'sub', 'email', 'email_verified'],
      });
      if (payload.aud !== clientId || (payload.azp !== undefined && payload.azp !== clientId) ||
          payload.email_verified !== true || typeof payload.email !== 'string' || !isEmail(payload.email) ||
          !/^(google-oauth2|apple|facebook)\|[^|]+$/.test(payload.sub ?? '')) {
        throw new UnauthorizedException('Identidad social inválida');
      }
      return payload.email.trim().toLowerCase();
    } catch (error) {
      if (error instanceof TypeError || error instanceof errors.JWKSTimeout ||
          (error instanceof errors.JOSEError && error.code === 'ERR_JOSE_GENERIC')) {
        throw new ServiceUnavailableException('No pudimos contactar al proveedor de identidad');
      }
      throw new UnauthorizedException('Identidad social inválida');
    }
  }
}
