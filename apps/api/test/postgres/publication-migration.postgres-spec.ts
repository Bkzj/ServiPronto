import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Client } from 'pg';
import { expect, it } from 'vitest';

const isolatedUrl = 'postgresql://test_runner:disposable_test_only@127.0.0.1:55439/servipronto_isolated_test';
if (process.env.DATABASE_URL !== isolatedUrl) {
  throw new Error('DATABASE_URL debe apuntar exclusivamente a la base descartable de pruebas.');
}

it('rechaza la migración ante eventos históricos sin modificar su contenido', async () => {
  const client = new Client({ connectionString: isolatedUrl });
  const sql = await readFile(resolve('prisma/migrations/20261029190000_publication_event_sequence/migration.sql'), 'utf8');
  await client.connect();
  try {
    // La tabla temporal sombrea la real solo en esta conexión; no modifica datos existentes.
    await client.query('CREATE TEMP TABLE request_publication_events (id integer NOT NULL)');
    await client.query('INSERT INTO request_publication_events (id) VALUES (42)');
    await expect(client.query(sql)).rejects.toThrow('No se puede inferir el orden causal');
    const result = await client.query('SELECT id FROM request_publication_events');
    expect(result.rows).toEqual([{ id: 42 }]);
    const columns = await client.query("SELECT column_name FROM information_schema.columns WHERE table_schema = pg_my_temp_schema()::regnamespace::text AND table_name = 'request_publication_events'");
    expect(columns.rows.map((row: { column_name: string }) => row.column_name)).toEqual(['id']);
  } finally {
    await client.end();
  }
});

it('aplica la secuencia cuando no existen eventos previos', async () => {
  const client = new Client({ connectionString: isolatedUrl });
  const sql = await readFile(resolve('prisma/migrations/20261029190000_publication_event_sequence/migration.sql'), 'utf8');
  await client.connect();
  try {
    await client.query('CREATE TEMP TABLE request_publication_events (id integer NOT NULL)');
    await client.query(sql);
    await client.query('INSERT INTO request_publication_events (id) VALUES (1), (2)');
    const result = await client.query('SELECT sequence FROM request_publication_events ORDER BY id');
    expect(result.rows.map((row: { sequence: string }) => row.sequence)).toEqual(['1', '2']);
  } finally {
    await client.end();
  }
});
