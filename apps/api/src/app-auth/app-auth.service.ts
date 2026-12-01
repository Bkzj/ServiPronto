import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { randomInt } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service.js';
import { PHONE_VERIFICATION_GATEWAY, type PhoneVerificationGateway } from './phone-verification.gateway.js';

// A non-hash sentinel marks accounts with no password credential.
const socialOnly = 'social-only';

type AppProfile = { id: string; email: string; phone: string };
type ChallengeResponse = { challengeId: string; expiresAt: Date };
type ChallengePurpose = 'REGISTRATION' | 'SESSION';
type IdentityForProfile = AppProfile & { status: 'PENDING_PHONE_VERIFICATION' | 'ACTIVE' | 'SUSPENDED'; registeringProvider: boolean };

@Injectable()
export class AppAuthService {
  private static readonly codeLifetimeMs = 10 * 60 * 1000;
  private static readonly maxAttempts = 5;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    @Inject(PHONE_VERIFICATION_GATEWAY) private readonly phoneVerification: PhoneVerificationGateway,
  ) {}

  async beginRegistration(input: { email: string; password: string; phone: string; accountType?: 'CLIENT' | 'PROVIDER' }): Promise<ChallengeResponse> {
    return this.startRegistration(input, () => hash(input.password, 12), false);
  }

  beginSocialRegistration(email: string, phone: string, accountType: 'CLIENT' | 'PROVIDER') {
    return this.startRegistration({ email, phone, accountType }, async () => socialOnly, true);
  }

  private async startRegistration(input: { email: string; phone: string; accountType?: 'CLIENT' | 'PROVIDER' },
    passwordHash: () => Promise<string>, social: boolean): Promise<ChallengeResponse> {
    const email = this.normalizeEmail(input.email);
    const phone = this.normalizePhone(input.phone);
    const existing = await this.prisma.appIdentity.findUnique({ where: { email } });
    if (existing) {
      if (existing.status !== 'PENDING_PHONE_VERIFICATION' || existing.phone !== phone ||
          (existing.passwordHash === socialOnly) !== social ||
          Boolean(existing.registeringProvider) !== (input.accountType === 'PROVIDER')) {
        throw new ConflictException('No se puede iniciar el registro');
      }
      // Un reenvío solo renueva el desafío: nunca reemplaza la contraseña original sin autenticar.
      return this.createChallenge(existing.id, existing.phone, 'REGISTRATION');
    }

    let identity;
    try {
      identity = await this.prisma.appIdentity.create({
        data: { email, phone, passwordHash: await passwordHash(), status: 'PENDING_PHONE_VERIFICATION', ...(input.accountType === 'PROVIDER' ? { registeringProvider: true } : {}) },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('No se puede iniciar el registro');
      }
      throw error;
    }
    try {
      return await this.createChallenge(identity.id, identity.phone, 'REGISTRATION');
    } catch (error) {
      await this.prisma.appIdentity.delete({ where: { id: identity.id } });
      throw error;
    }
  }

  async beginSession(identifier: string, password: string, byPhone = false): Promise<ChallengeResponse> {
    const where = byPhone ? { phone: this.normalizePhone(identifier) } : { email: this.normalizeEmail(identifier) };
    const identity = await this.prisma.appIdentity.findUnique({ where });
    const accepted = identity?.status === 'ACTIVE' && identity.passwordHash !== socialOnly && await compare(password, identity.passwordHash);
    if (!identity || !accepted) throw new UnauthorizedException('Credenciales inválidas');
    return this.createChallenge(identity.id, identity.phone, 'SESSION');
  }

  async beginSocialSession(verifiedEmail: string): Promise<ChallengeResponse | { registrationRequired: true }> {
    const identity = await this.prisma.appIdentity.findUnique({ where: { email: verifiedEmail } });
    if (!identity || (identity.status === 'PENDING_PHONE_VERIFICATION' && identity.passwordHash === socialOnly)) {
      return { registrationRequired: true };
    }
    if (identity.status !== 'ACTIVE') throw new UnauthorizedException('Credenciales inválidas');
    return this.createChallenge(identity.id, identity.phone, 'SESSION');
  }

  async verifyRegistration(challengeId: string, code: string): Promise<{ accessToken: string; profile: AppProfile }> {
    const identity = await this.validateChallenge(challengeId, code, 'REGISTRATION');
    const activeIdentity = await this.prisma.$transaction(async (transaction) => {
      await this.consumeChallenge(challengeId, 'REGISTRATION', transaction);
      const updated = await transaction.appIdentity.updateMany({
        where: { id: identity.id, status: 'PENDING_PHONE_VERIFICATION' },
        data: { status: 'ACTIVE', phoneVerifiedAt: new Date() },
      });
      if (updated.count !== 1) throw new UnauthorizedException('Código inválido o vencido');
      if (identity.registeringProvider) await transaction.providerAccount.create({ data: { identityId: identity.id } });
      return { ...identity, status: 'ACTIVE' as const };
    });
    return this.createSession(activeIdentity);
  }

  async verifySession(challengeId: string, code: string): Promise<{ accessToken: string; profile: AppProfile }> {
    const identity = await this.validateChallenge(challengeId, code, 'SESSION');
    await this.consumeChallenge(challengeId, 'SESSION', this.prisma);
    return this.createSession(identity);
  }

  private async createChallenge(identityId: string, phone: string, purpose: ChallengePurpose): Promise<ChallengeResponse> {
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const expiresAt = new Date(Date.now() + AppAuthService.codeLifetimeMs);
    const challenge = await this.prisma.phoneVerificationChallenge.create({
      data: { identityId, purpose, codeHash: await hash(code, 12), expiresAt },
    });
    await this.phoneVerification.deliver({ phone, code, purpose, expiresAt });
    return { challengeId: challenge.id, expiresAt: challenge.expiresAt };
  }

  private async validateChallenge(challengeId: string, code: string, expectedPurpose: ChallengePurpose): Promise<IdentityForProfile> {
    const challenge = await this.prisma.phoneVerificationChallenge.findUnique({
      where: { id: challengeId },
      include: { identity: true },
    });
    const expired = !challenge || challenge.expiresAt <= new Date();
    if (expired || challenge.consumedAt || challenge.purpose !== expectedPurpose || challenge.attempts >= AppAuthService.maxAttempts) {
      throw new UnauthorizedException('Código inválido o vencido');
    }
    const accepted = await compare(code, challenge.codeHash);
    if (!accepted) {
      await this.prisma.phoneVerificationChallenge.updateMany({
        where: { id: challenge.id, purpose: expectedPurpose, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: AppAuthService.maxAttempts } },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Código inválido o vencido');
    }
    if (challenge.identity.status !== (expectedPurpose === 'REGISTRATION' ? 'PENDING_PHONE_VERIFICATION' : 'ACTIVE')) {
      throw new UnauthorizedException('Código inválido o vencido');
    }
    return challenge.identity;
  }

  private async consumeChallenge(
    challengeId: string, expectedPurpose: ChallengePurpose,
    transaction: Prisma.TransactionClient | PrismaService,
  ): Promise<void> {
    const consumed = await transaction.phoneVerificationChallenge.updateMany({
      where: { id: challengeId, purpose: expectedPurpose, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: AppAuthService.maxAttempts } },
      data: { consumedAt: new Date() },
    });
    if (consumed.count !== 1) throw new UnauthorizedException('Código inválido o vencido');
  }

  private async createSession(identity: AppProfile): Promise<{ accessToken: string; profile: AppProfile }> {
    const accessToken = await this.jwt.signAsync({ sub: identity.id, email: identity.email, role: 'APP' });
    return { accessToken, profile: this.toProfile(identity) };
  }

  private normalizeEmail(input: string): string {
    return input.trim().toLowerCase();
  }

  private normalizePhone(input: string): string {
    const phone = input.trim().replace(/[\s()-]/g, '');
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) throw new UnauthorizedException('Teléfono inválido');
    return phone;
  }

  private toProfile(identity: AppProfile): AppProfile {
    return { id: identity.id, email: identity.email, phone: identity.phone };
  }
}
