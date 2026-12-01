import { Inject, Injectable } from '@nestjs/common';
import { MODEL_GATEWAY, type ModelGateway, type ModelRequest, type ModelResponse } from '../domain/model-gateway.js';
import { isValidModelRequest } from './model-request-validation.js';

@Injectable()
export class JorgeOrchestrator {
  constructor(@Inject(MODEL_GATEWAY) private readonly gateway: ModelGateway) {}

  async assist(request: ModelRequest): Promise<ModelResponse> {
    if (!isValidModelRequest(request)) {
      return { status: 'unavailable', reason: 'No se pudo preparar la consulta.' };
    }
    let response: ModelResponse;
    try {
      response = await this.gateway.generate(request);
    } catch {
      return { status: 'unavailable', reason: 'No se pudo completar la consulta.' };
    }
    if (!response || typeof response !== 'object' || !(
      (response.status === 'completed' && typeof response.text === 'string' && !!response.text.trim() && response.text.length <= 5000 && typeof response.provider === 'string' && !!response.provider.trim() && response.provider.length <= 128 && typeof response.model === 'string' && !!response.model.trim() && response.model.length <= 128) ||
      (response.status === 'unavailable' && typeof response.reason === 'string' && !!response.reason.trim() && response.reason.length <= 500)
    )) {
      return { status: 'unavailable', reason: 'No se recibió una respuesta completa.' };
    }
    return response;
  }
}
