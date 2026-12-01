import { describe, expect, it } from 'vitest';
import { serializeHttpRequest } from './http-logging.js';

describe('registro HTTP', () => {
  it('excluye cabeceras, ruta, parámetros y cuerpo de la solicitud', () => {
    const request = {
      id: 4, method: 'POST', url: '/access?token=secreto',
      headers: { authorization: 'Bearer secreto' }, body: { password: 'secreto' },
      query: { phone: '+5492494000000' },
    };
    const result = serializeHttpRequest(request);
    expect(result).toEqual({ id: 4, method: 'POST' });
    expect(JSON.stringify(result)).not.toContain('secreto');
  });
});
