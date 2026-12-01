import { BadRequestException } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export class OpportunityCursorCodec {
  private readonly key: Buffer;
  constructor(secret: string) {
    if (secret.length < 32) throw new Error('Clave de cursor inválida');
    this.key = createHash('sha256').update('servipronto-opportunity-cursor-v1\0').update(secret).digest();
  }
  encode(identityId: string, position: { id: string; createdAt: Date }): string {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, nonce);
    cipher.setAAD(Buffer.from(identityId));
    const data = Buffer.concat([cipher.update(JSON.stringify({ id: position.id, createdAt: position.createdAt.toISOString() }), 'utf8'), cipher.final()]);
    return Buffer.concat([nonce, cipher.getAuthTag(), data]).toString('base64url');
  }
  decode(identityId: string, token: string): { id: string; createdAt: Date } {
    try {
      if (!/^[A-Za-z0-9_-]{40,512}$/.test(token)) throw new Error('invalid');
      const bytes = Buffer.from(token, 'base64url');
      if (bytes.toString('base64url') !== token || bytes.length < 29) throw new Error('invalid');
      const decipher = createDecipheriv('aes-256-gcm', this.key, bytes.subarray(0, 12));
      decipher.setAAD(Buffer.from(identityId));
      decipher.setAuthTag(bytes.subarray(12, 28));
      const value: unknown = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8'));
      if (!value || typeof value !== 'object' || !('id' in value) || !('createdAt' in value) || typeof value.id !== 'string' || typeof value.createdAt !== 'string') throw new Error('invalid');
      const createdAt = new Date(value.createdAt);
      if (!Number.isFinite(createdAt.getTime())) throw new Error('invalid');
      return { id: value.id, createdAt };
    } catch {
      throw new BadRequestException('Cursor inválido');
    }
  }
}
