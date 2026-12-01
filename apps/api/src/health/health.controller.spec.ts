import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../database/prisma.service.js';
import { HealthController } from './health.controller.js';

function controllerWithQuery(query: () => Promise<unknown>): HealthController {
  return new HealthController({ $queryRaw: query } as unknown as PrismaService);
}

describe('HealthController', () => {
  it('reports that the API process is alive', () => {
    expect(controllerWithQuery(vi.fn()).live()).toMatchObject({ status: 'ok', service: 'api' });
  });

  it('reports readiness only after PostgreSQL answers', async () => {
    const controller = controllerWithQuery(vi.fn().mockResolvedValue([{ value: 1 }]));
    await expect(controller.ready()).resolves.toMatchObject({ status: 'ok', service: 'database' });
  });

  it('fails honestly when PostgreSQL is unavailable', async () => {
    const controller = controllerWithQuery(vi.fn().mockRejectedValue(new Error('offline')));
    await expect(controller.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('returns unavailable when the database does not answer in time', async () => {
    vi.useFakeTimers();
    try {
      const controller = controllerWithQuery(() => new Promise(() => {}));
      const result = controller.ready();
      const assertion = expect(result).rejects.toBeInstanceOf(ServiceUnavailableException);
      await vi.advanceTimersByTimeAsync(3000);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not start additional queries while a timed-out probe remains pending', async () => {
    vi.useFakeTimers();
    try {
      let resolveQuery!: (value: unknown) => void;
      const query = vi.fn()
        .mockImplementationOnce(() => new Promise((resolve) => { resolveQuery = resolve; }))
        .mockResolvedValue([{ value: 1 }]);
      const controller = controllerWithQuery(query);
      const first = expect(controller.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
      await vi.advanceTimersByTimeAsync(3000);
      await first;
      const second = expect(controller.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
      await vi.advanceTimersByTimeAsync(3000);
      await second;
      expect(query).toHaveBeenCalledTimes(1);
      resolveQuery([{ value: 1 }]);
      await vi.advanceTimersByTimeAsync(0);
      await expect(controller.ready()).resolves.toMatchObject({ status: 'ok' });
      expect(query).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
