import type { ModelRequest } from '../domain/model-gateway.js';

/** Valida el contrato interno antes de cruzar la frontera del adaptador. */
export function isValidModelRequest(value: ModelRequest): boolean {
  if (!value || typeof value !== 'object' || typeof value.executionId !== 'string' || !value.executionId.trim() || value.executionId.length > 128 || value.contractVersion !== '1') return false;
  if (!Array.isArray(value.messages) || value.messages.length === 0 || value.messages.length > 50) return false;
  if (!value.messages.every((message) => message && ['system', 'user', 'assistant'].includes(message.role) && typeof message.text === 'string' && !!message.text.trim() && message.text.length <= 4000)) return false;
  if (value.messages.reduce((total, message) => total + message.text.length, 0) > 20000) return false;
  if (!Array.isArray(value.requiredCapabilities) || value.requiredCapabilities.length === 0) return false;
  return value.requiredCapabilities.every((capability) => ['text', 'image', 'tools'].includes(capability));
}
