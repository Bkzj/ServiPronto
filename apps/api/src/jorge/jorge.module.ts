import { Module } from '@nestjs/common';
import { JorgeOrchestrator } from './application/jorge-orchestrator.service.js';
import { MODEL_GATEWAY } from './domain/model-gateway.js';
import { UnconfiguredModelAdapter } from './infrastructure/adapters/unconfigured-model.adapter.js';
import { CapabilityModelGateway } from './application/capability-model-gateway.js';

@Module({
  providers: [
    JorgeOrchestrator,
    UnconfiguredModelAdapter,
    { provide: MODEL_GATEWAY, useFactory: (adapter: UnconfiguredModelAdapter) => new CapabilityModelGateway(adapter), inject: [UnconfiguredModelAdapter] },
  ],
  exports: [JorgeOrchestrator, MODEL_GATEWAY],
})
export class JorgeModule {}
