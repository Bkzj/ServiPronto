import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ToolExecutor } from './tool-executor.js';

describe('frontera de herramientas de Jorge', () => {
  const identity = { identityId: 'owner' };
  it('rechaza herramientas no registradas sin ejecutar nada', async () => {
    const executor = new ToolExecutor([]);
    expect(await executor.execute(identity, { name: 'unknown', arguments: {} })).toEqual({ status: 'unavailable' });
  });
  it('valida argumentos y autorización antes de ejecutar', async () => {
    const run = vi.fn(async () => ({ ok: true }));
    const executor = new ToolExecutor([{ name: 'lookup', effect: 'read', schema: z.object({ query: z.string().min(1) }).strict(), authorize: () => false, run }]);
    expect(await executor.execute(identity, { name: 'lookup', arguments: { query: 'x', identityId: 'other' } })).toEqual({ status: 'invalid' });
    expect(await executor.execute(identity, { name: 'lookup', arguments: { query: 'x' } })).toEqual({ status: 'forbidden' });
    expect(run).not.toHaveBeenCalled();
  });
  it('pasa identidad confiable y oculta errores de la herramienta', async () => {
    const run = vi.fn(async (context: { identityId: string }) => ({ owner: context.identityId }));
    const executor = new ToolExecutor([{ name: 'lookup', effect: 'read', schema: z.object({}).strict(), authorize: () => true, run }]);
    expect(await executor.execute(identity, { name: 'lookup', arguments: {} })).toEqual({ status: 'completed', result: { owner: 'owner' } });
    const failed = new ToolExecutor([{ name: 'broken', effect: 'read', schema: z.object({}).strict(), authorize: () => true, run: async () => { throw new Error('secret'); } }]);
    expect(await failed.execute(identity, { name: 'broken', arguments: {} })).toEqual({ status: 'unavailable' });
  });

  it('no permite que argumentos suplanten la identidad de la sesión', async () => {
    const run = vi.fn(async (context: { identityId: string }) => ({ identity: context.identityId }));
    const executor = new ToolExecutor([{ name: 'lookup', effect: 'read', schema: z.object({ identityId: z.string() }).strict(), authorize: (context) => context.identityId === 'owner', run }]);
    expect(await executor.execute(identity, { name: 'lookup', arguments: { identityId: 'other' } })).toEqual({ status: 'completed', result: { identity: 'owner' } });
  });

  it('deniega ante un error de autorización sin ejecutar la herramienta', async () => {
    const run = vi.fn();
    const executor = new ToolExecutor([{ name: 'lookup', effect: 'read', schema: z.object({}).strict(), authorize: async () => { throw new Error('private'); }, run }]);
    expect(await executor.execute(identity, { name: 'lookup', arguments: {} })).toEqual({ status: 'unavailable' });
    expect(run).not.toHaveBeenCalled();
  });

  it('no admite registrar herramientas con efectos hasta implementar confirmación e idempotencia', () => {
    expect(() => new ToolExecutor([{ name: 'hire', effect: 'write', schema: z.object({}).strict(), authorize: () => true, run: () => ({}) }])).toThrow();
  });
});
