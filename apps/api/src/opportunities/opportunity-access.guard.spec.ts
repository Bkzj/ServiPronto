import { ConfigService } from '@nestjs/config';
import { describe, expect, it } from 'vitest';
import { OpportunityAccessGuard } from './opportunity-access.guard.js';

describe('publicación de oportunidades', () => {
  it('permanece cerrada por defecto y en producción aun con bandera activa', () => {
    expect(() => new OpportunityAccessGuard(new ConfigService({ NODE_ENV: 'test' })).canActivate()).toThrow();
    expect(() => new OpportunityAccessGuard(new ConfigService({ NODE_ENV: 'production', OPPORTUNITIES_TEST_ENABLED: 'true' })).canActivate()).toThrow();
  });
  it('permite solamente pruebas habilitadas fuera de producción', () => {
    expect(new OpportunityAccessGuard(new ConfigService({ NODE_ENV: 'test', OPPORTUNITIES_TEST_ENABLED: 'true' })).canActivate()).toBe(true);
  });
});
