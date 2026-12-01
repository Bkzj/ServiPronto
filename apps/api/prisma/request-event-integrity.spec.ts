import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('migración de integridad de eventos de solicitud', () => {
  it('vincula la solicitud y su titular en la misma clave foránea', () => {
    const sql = readFileSync(new URL('./migrations/20261029140000_request_event_owner_integrity/migration.sql', import.meta.url), 'utf8');
    expect(sql).toContain('UNIQUE INDEX "service_requests_id_client_id_key"');
    expect(sql).toContain('FOREIGN KEY ("request_id", "actor_id") REFERENCES "service_requests"("id", "client_id")');
  });
});
