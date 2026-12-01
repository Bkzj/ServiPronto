import type { ModelAdapter, ModelGateway, ModelRequest, ModelResponse } from '../domain/model-gateway.js';

/** Enruta solo cuando se verificó la combinación completa solicitada. */
export class CapabilityModelGateway implements ModelGateway {
  constructor(private readonly adapter: ModelAdapter, private readonly timeoutMs = 30_000) {}

  async generate(request: ModelRequest): Promise<ModelResponse> {
    const supported = this.adapter.capabilitySets.some((set) =>
      request.requiredCapabilities.every((capability) => set.includes(capability)),
    );
    if (!supported) {
      return { status: 'unavailable', reason: 'No hay un proveedor de IA habilitado para esta operación.' };
    }
    if (request.signal?.aborted) return { status: 'unavailable', reason: 'La consulta fue cancelada.' };
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancel: (() => void) | undefined;
    const interruption = new Promise<ModelResponse>((resolve) => {
      cancel = () => {
        controller.abort();
        resolve({ status: 'unavailable', reason: 'La consulta fue cancelada.' });
      };
      request.signal?.addEventListener('abort', cancel, { once: true });
      timer = setTimeout(() => {
        controller.abort();
        resolve({ status: 'unavailable', reason: 'La consulta demoró demasiado.' });
      }, this.timeoutMs);
    });
    try {
      return await Promise.race([this.adapter.generate({ ...request, signal: controller.signal }), interruption]);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      if (cancel) request.signal?.removeEventListener('abort', cancel);
    }
  }
}
