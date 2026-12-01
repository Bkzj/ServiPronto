export type ModelCapability = 'text' | 'image' | 'tools';

export type ModelRequest = {
  executionId: string;
  contractVersion: '1';
  messages: ReadonlyArray<{ role: 'system' | 'user' | 'assistant'; text: string }>;
  requiredCapabilities: ReadonlyArray<ModelCapability>;
  /** Señal cooperativa; el adaptador debe transmitirla a su cliente externo. */
  signal?: AbortSignal;
};

export type ModelResponse =
  | { status: 'completed'; text: string; provider: string; model: string }
  | { status: 'unavailable'; reason: string };

export interface ModelGateway {
  generate(request: ModelRequest): Promise<ModelResponse>;
}

/** Combinaciones verificadas para un destino concreto, no capacidades aisladas. */
export interface ModelAdapter extends ModelGateway {
  readonly capabilitySets: ReadonlyArray<ReadonlyArray<ModelCapability>>;
}

export const MODEL_GATEWAY = Symbol('MODEL_GATEWAY');
