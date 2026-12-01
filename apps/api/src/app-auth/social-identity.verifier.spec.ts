import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { SocialIdentityVerifier } from './social-identity.verifier.js';

describe('SocialIdentityVerifier', () => {
  const config = new ConfigService({ AUTH0_DOMAIN: 'tenant.example.test', AUTH0_CLIENT_ID: 'mobile' });
  let keys: Awaited<ReturnType<typeof generateKeyPair>>;
  let jwks: string;
  beforeAll(async () => {
    keys = await generateKeyPair('RS256');
    jwks = JSON.stringify({ keys: [{ ...await exportJWK(keys.publicKey), kid: 'test' }] });
  });
  afterEach(() => vi.unstubAllGlobals());

  async function token(claims: Record<string, unknown>, key = keys.privateKey) {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({ iss: 'https://tenant.example.test/', aud: 'mobile', sub: 'apple|123',
      email: 'Cliente@example.test', email_verified: true, iat: now, exp: now + 300, ...claims })
      .setProtectedHeader({ alg: 'RS256', kid: 'test' }).sign(key);
  }

  it.each(['google-oauth2', 'apple', 'facebook'])('valida una firma oficial para %s', async (connection) => {
    const fetchKeys = vi.fn().mockResolvedValue(new Response(jwks));
    vi.stubGlobal('fetch', fetchKeys);
    expect(await new SocialIdentityVerifier(config).verifiedEmail(await token({ sub: connection + '|123' }))).toBe('cliente@example.test');
    expect(fetchKeys.mock.calls[0][0]).toBe('https://tenant.example.test/.well-known/jwks.json');
  });

  it.each([{ iss: 'https://otro.example.test/' }, { aud: 'otra-app' }, { sub: 'auth0|123' },
    { email_verified: false }, { email_verified: 'true' }, { exp: 1 }, { iat: 1 }, { azp: 'otra-app' }])
  ('rechaza claims inadecuados %o', async (claims) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(jwks)));
    await expect(new SocialIdentityVerifier(config).verifiedEmail(await token(claims))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rechaza un token firmado por otra clave', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(jwks)));
    const other = await generateKeyPair('RS256');
    await expect(new SocialIdentityVerifier(config).verifiedEmail(await token({}, other.privateKey))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('responde sin conexión cuando falta la configuración', async () => {
    const fetchKeys = vi.fn();
    vi.stubGlobal('fetch', fetchKeys);
    await expect(new SocialIdentityVerifier(new ConfigService()).verifiedEmail('token')).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(fetchKeys).not.toHaveBeenCalled();
  });
});
