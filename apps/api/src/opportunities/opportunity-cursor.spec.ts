import { describe, expect, it } from 'vitest';
import { OpportunityCursorCodec } from './opportunity-cursor.js';

describe('cursor de oportunidades', () => {
  it('oculta el identificador y lo vincula al proveedor', () => {
    const codec = new OpportunityCursorCodec('test-secret-with-at-least-32-characters');
    const token = codec.encode('provider-a', { id: 'secret-request', createdAt: new Date('2026-10-29T12:00:00Z') });
    expect(token).not.toContain('secret-request');
    expect(codec.decode('provider-a', token)).toEqual({ id: 'secret-request', createdAt: new Date('2026-10-29T12:00:00Z') });
    expect(() => codec.decode('provider-b', token)).toThrow();
    expect(() => codec.decode('provider-a', `${token}x`)).toThrow();
  });
  it('rechaza cursores anteriores después de rotar la clave', () => {
    const previous = new OpportunityCursorCodec('previous-secret-with-at-least-32-characters');
    const current = new OpportunityCursorCodec('current-secret-with-at-least-32-characters');
    const token = previous.encode('provider-a', { id: 'secret-request', createdAt: new Date('2026-10-29T12:00:00Z') });
    expect(() => current.decode('provider-a', token)).toThrow();
    expect(token).not.toContain('secret-request');
  });
});
