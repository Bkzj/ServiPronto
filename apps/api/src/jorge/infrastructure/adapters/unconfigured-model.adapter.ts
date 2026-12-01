import { Injectable } from '@nestjs/common';
import type { ModelAdapter, ModelRequest, ModelResponse } from '../../domain/model-gateway.js';

@Injectable()
export class UnconfiguredModelAdapter implements ModelAdapter {
  readonly capabilitySets = [];
  async generate(_request: ModelRequest): Promise<ModelResponse> {
    return { status: 'unavailable', reason: 'No hay un proveedor de IA habilitado para esta operación.' };
  }
}
