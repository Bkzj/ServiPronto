import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../database/prisma.service.js';

export type AppSession = { identityId: string; email: string };
export type AppRequest = Request & { appSession: AppSession };

@Injectable()
export class AppAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AppRequest>();
    const token = /^Bearer ([^\s]+)$/.exec(request.headers.authorization ?? '')?.[1];
    if (!token) throw new UnauthorizedException('Sesión inválida');

    let payload: unknown;
    try {
      payload = await this.jwt.verifyAsync<Record<string, unknown>>(token);
    } catch {
      throw new UnauthorizedException('Sesión inválida');
    }
    if (!isAppTokenPayload(payload)) throw new UnauthorizedException('Sesión inválida');
    const identity = await this.prisma.appIdentity.findUnique({
      where: { id: payload.sub }, select: { status: true, phoneVerifiedAt: true, email: true },
    });
    if (!identity || identity.status !== 'ACTIVE' || !identity.phoneVerifiedAt) throw new UnauthorizedException('Sesión inválida');
    request.appSession = { identityId: payload.sub, email: identity.email };
    return true;
  }
}

function isAppTokenPayload(value: unknown): value is { sub: string; email: string; role: 'APP'; exp: number } {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const payload = value as Record<string, unknown>;
  return payload.role === 'APP'
    && typeof payload.sub === 'string'
    && payload.sub.trim().length > 0
    && typeof payload.email === 'string'
    && payload.email.trim().length > 0
    && typeof payload.exp === 'number'
    && Number.isFinite(payload.exp)
    && payload.exp > Date.now() / 1000;
}
