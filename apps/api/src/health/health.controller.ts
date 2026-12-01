import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../database/prisma.service.js';

type HealthStatus = {
  status: 'ok' | 'unavailable';
  service: 'api' | 'database';
  timestamp: string;
};

@ApiTags('health')
@Controller('health')
export class HealthController {
  private pendingProbe: Promise<unknown> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  private probeDatabase(): Promise<unknown> {
    if (this.pendingProbe) return this.pendingProbe;
    const probe = Promise.resolve().then(() => this.prisma.$queryRaw`SELECT 1`);
    this.pendingProbe = probe;
    void probe.then(
      () => { if (this.pendingProbe === probe) this.pendingProbe = null; },
      () => { if (this.pendingProbe === probe) this.pendingProbe = null; },
    );
    return probe;
  }

  @Get('live')
  @ApiOperation({ summary: 'Confirma que el proceso de API responde' })
  @ApiOkResponse({ description: 'Proceso disponible' })
  live(): HealthStatus {
    return { status: 'ok', service: 'api', timestamp: new Date().toISOString() };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Confirma que PostgreSQL responde' })
  @ApiOkResponse({ description: 'API y base listas' })
  @ApiServiceUnavailableResponse({ description: 'PostgreSQL no disponible' })
  async ready(): Promise<HealthStatus> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        this.probeDatabase(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Database readiness timeout')), 3000);
        }),
      ]);
      return { status: 'ok', service: 'database', timestamp: new Date().toISOString() };
    } catch {
      throw new ServiceUnavailableException({
        status: 'unavailable', service: 'database', timestamp: new Date().toISOString(),
      } satisfies HealthStatus);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
