import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { JorgeOrchestrator } from './application/jorge-orchestrator.service.js';
import { UnconfiguredModelAdapter } from './infrastructure/adapters/unconfigured-model.adapter.js';

describe('Jorge provider boundary', () => {
  it('detecta importaciones de SDK en formatos estáticos y dinámicos', () => {
    expect(providerSdkImports(`import 'openai'; const a = require('@google/generative-ai'); const b = import('@google/genai'); export * from '@anthropic-ai/sdk';`)).toEqual([
      'openai', '@google/generative-ai', '@google/genai', '@anthropic-ai/sdk',
    ]);
    expect(providerSdkImports(`// import 'openai'\nconst message = 'openai';`)).toEqual([]);
  });
  it('reports that no provider is configured without pretending to answer', async () => {
    const result = await new JorgeOrchestrator(new UnconfiguredModelAdapter()).assist({
      executionId: 'test-1', contractVersion: '1', messages: [{ role: 'user', text: 'Necesito ayuda' }], requiredCapabilities: ['text'],
    });
    expect(result).toEqual({ status: 'unavailable', reason: 'No hay un proveedor de IA habilitado para esta operación.' });
  });

  it('keeps provider SDK imports outside the business and orchestration layers', () => {
    const sourceRoot = join(process.cwd(), 'src');
    const files = walk(sourceRoot).filter((file) => extname(file) === '.ts' && !file.endsWith('.spec.ts'));
    const violations = files
      .filter((file) => !file.includes(`${join('infrastructure', 'adapters')}`))
      .filter((file) => providerSdkImports(readFileSync(file, 'utf8')).length > 0);
    expect(violations).toEqual([]);
  });

  it('no presenta una respuesta vacía del adaptador como éxito', async () => {
    const orchestrator = new JorgeOrchestrator({ generate: async () => ({ status: 'completed', text: '  ', provider: 'test', model: 'test' }) });
    const result = await orchestrator.assist({ executionId: 'test-2', contractVersion: '1', messages: [{ role: 'user', text: 'Ayuda' }], requiredCapabilities: ['text'] });
    expect(result.status).toBe('unavailable');
  });

  it('rechaza una ejecución sin identificador sin consultar el adaptador', async () => {
    let called = false;
    const orchestrator = new JorgeOrchestrator({ generate: async () => { called = true; return { status: 'unavailable', reason: 'test' }; } });
    const result = await orchestrator.assist({ executionId: ' ', contractVersion: '1', messages: [{ role: 'user', text: 'Ayuda' }], requiredCapabilities: ['text'] });
    expect(result.status).toBe('unavailable');
    expect(called).toBe(false);
  });

  it('rechaza una respuesta del adaptador con texto inválido', async () => {
    const orchestrator = new JorgeOrchestrator({ generate: async () => ({ status: 'completed', text: null, provider: 'test', model: 'test' }) as never });
    const result = await orchestrator.assist({ executionId: 'test-3', contractVersion: '1', messages: [{ role: 'user', text: 'Ayuda' }], requiredCapabilities: ['text'] });
    expect(result.status).toBe('unavailable');
  });

  it('rechaza historial vacío o malformado sin consultar el modelo', async () => {
    let calls = 0;
    const orchestrator = new JorgeOrchestrator({ generate: async () => { calls++; return { status: 'unavailable', reason: 'test' }; } });
    for (const messages of [[], [{ role: 'user', text: '  ' }], [{ role: 'tool', text: 'datos' }]]) {
      const result = await orchestrator.assist({ executionId: 'test', contractVersion: '1', messages, requiredCapabilities: ['text'] } as never);
      expect(result.status).toBe('unavailable');
    }
    expect(calls).toBe(0);
  });

  it('rechaza capacidades desconocidas sin enviarlas al adaptador', async () => {
    let calls = 0;
    const orchestrator = new JorgeOrchestrator({ generate: async () => { calls++; return { status: 'unavailable', reason: 'test' }; } });
    const result = await orchestrator.assist({ executionId: 'test', contractVersion: '1', messages: [{ role: 'user', text: 'Hola' }], requiredCapabilities: ['voice'] } as never);
    expect(result.status).toBe('unavailable');
    expect(calls).toBe(0);
  });

  it('rechaza mensajes y respuestas excesivos sin presentar una respuesta incompleta', async () => {
    let calls = 0;
    const orchestrator = new JorgeOrchestrator({ generate: async () => { calls++; return { status: 'completed', text: 'x'.repeat(5001), provider: 'test', model: 'test' }; } });
    const request = { executionId: 'test', contractVersion: '1' as const, messages: [{ role: 'user' as const, text: 'x'.repeat(4001) }], requiredCapabilities: ['text' as const] };
    expect((await orchestrator.assist(request)).status).toBe('unavailable');
    expect(calls).toBe(0);
    expect((await orchestrator.assist({ ...request, messages: [{ role: 'user', text: 'Hola' }] })).status).toBe('unavailable');
    expect(calls).toBe(1);
  });

  it('maneja respuestas malformadas del adaptador sin exponerlas', async () => {
    for (const response of [null, {}, { status: 'completed', text: 'Hola', provider: '', model: 'm' }, { status: 'unavailable', reason: '' }]) {
      const orchestrator = new JorgeOrchestrator({ generate: async () => response as never });
      const result = await orchestrator.assist({ executionId: 'test', contractVersion: '1', messages: [{ role: 'user', text: 'Hola' }], requiredCapabilities: ['text'] });
      expect(result).toEqual({ status: 'unavailable', reason: 'No se recibió una respuesta completa.' });
    }
  });

  it('no expone errores internos del adaptador al fallar una consulta', async () => {
    const orchestrator = new JorgeOrchestrator({ generate: async () => { throw new Error('secret-token-internal'); } });
    const result = await orchestrator.assist({ executionId: 'test', contractVersion: '1', messages: [{ role: 'user', text: 'Hola' }], requiredCapabilities: ['text'] });
    expect(result).toEqual({ status: 'unavailable', reason: 'No se pudo completar la consulta.' });
  });
});

function walk(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

function providerSdkImports(source: string): string[] {
  const found: string[] = [];
  const tree = ts.createSourceFile('source.ts', source, ts.ScriptTarget.Latest, true);
  const isProvider = (name: string) => /^(?:openai(?:\/|$)|@openai\/|@google\/(?:genai|generative-ai)(?:\/|$)|@anthropic-ai\/sdk(?:\/|$))/.test(name);
  const visit = (node: ts.Node): void => {
    let specifier: ts.Expression | undefined;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) specifier = node.moduleSpecifier;
    else if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require'))) specifier = node.arguments[0];
    if (specifier && ts.isStringLiteral(specifier) && isProvider(specifier.text)) found.push(specifier.text);
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}
