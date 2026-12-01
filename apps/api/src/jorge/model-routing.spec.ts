import { describe, expect, it, vi } from 'vitest';
import { CapabilityModelGateway } from './application/capability-model-gateway.js';

describe('enrutamiento de capacidades de Jorge', () => {
  it('rechaza combinaciones no verificadas antes de llamar al adaptador', async () => {
    const generate = vi.fn();
    const gateway = new CapabilityModelGateway({ capabilitySets: [['text', 'image'], ['text', 'tools']], generate });
    const result = await gateway.generate({ executionId: '1', contractVersion: '1', messages: [], requiredCapabilities: ['image', 'tools'] });
    expect(result.status).toBe('unavailable');
    expect(generate).not.toHaveBeenCalled();
  });

  it('envía una operación solo cuando una combinación incluye todas sus capacidades', async () => {
    const generate = vi.fn().mockResolvedValue({ status: 'completed', text: 'Hola', provider: 'fake', model: 'fake' });
    const gateway = new CapabilityModelGateway({ capabilitySets: [['text', 'image']], generate });
    const request = { executionId: '1', contractVersion: '1' as const, messages: [], requiredCapabilities: ['text', 'image'] as const };
    expect((await gateway.generate(request)).status).toBe('completed');
    expect(generate).toHaveBeenCalledWith(expect.objectContaining({ ...request, signal: expect.any(AbortSignal) }));
  });

  it('vence la operación y descarta una respuesta tardía', async () => {
    vi.useFakeTimers();
    try {
      let signal: AbortSignal | undefined;
      const gateway = new CapabilityModelGateway({ capabilitySets: [['text']], generate: async (request) => {
        signal = request.signal;
        return new Promise((resolve) => setTimeout(() => resolve({ status: 'completed', text: 'tarde', provider: 'fake', model: 'fake' }), 100));
      } }, 20);
      const result = gateway.generate({ executionId: '1', contractVersion: '1', messages: [], requiredCapabilities: ['text'] });
      await vi.advanceTimersByTimeAsync(20);
      expect(await result).toEqual({ status: 'unavailable', reason: 'La consulta demoró demasiado.' });
      expect(signal?.aborted).toBe(true);
      await vi.advanceTimersByTimeAsync(100);
    } finally { vi.useRealTimers(); }
  });

  it('cancela la operación cuando el llamador lo solicita', async () => {
    const controller = new AbortController();
    let signal: AbortSignal | undefined;
    const gateway = new CapabilityModelGateway({ capabilitySets: [['text']], generate: async (request) => {
      signal = request.signal;
      return new Promise(() => {});
    } });
    const result = gateway.generate({ executionId: '1', contractVersion: '1', messages: [], requiredCapabilities: ['text'], signal: controller.signal });
    controller.abort();
    expect(await result).toEqual({ status: 'unavailable', reason: 'La consulta fue cancelada.' });
    expect(signal?.aborted).toBe(true);
  });

  it('informa cancelación aunque el adaptador rechace al abortar', async () => {
    const controller = new AbortController();
    const gateway = new CapabilityModelGateway({ capabilitySets: [['text']], generate: async (request) =>
      new Promise((_resolve, reject) => request.signal!.addEventListener('abort', () => reject(new Error('cancelled')), { once: true }))
    });
    const result = gateway.generate({ executionId: '1', contractVersion: '1', messages: [], requiredCapabilities: ['text'], signal: controller.signal });
    controller.abort();
    await expect(result).resolves.toEqual({ status: 'unavailable', reason: 'La consulta fue cancelada.' });
  });

  it('no invoca el adaptador si la consulta ya fue cancelada', async () => {
    const controller = new AbortController();
    controller.abort();
    const generate = vi.fn();
    const gateway = new CapabilityModelGateway({ capabilitySets: [['text']], generate });
    await expect(gateway.generate({ executionId: '1', contractVersion: '1', messages: [], requiredCapabilities: ['text'], signal: controller.signal }))
      .resolves.toEqual({ status: 'unavailable', reason: 'La consulta fue cancelada.' });
    expect(generate).not.toHaveBeenCalled();
  });
});
