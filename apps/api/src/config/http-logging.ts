/** Evita registrar identificadores, consultas o credenciales del usuario. */
export function serializeHttpRequest(request: { id?: unknown; method?: unknown }): { id: unknown; method: unknown } {
  return { id: request.id, method: request.method };
}
