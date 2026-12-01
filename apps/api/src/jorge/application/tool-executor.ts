import type { z } from 'zod';

/** Contexto aportado por la sesión del servidor, nunca por el modelo. */
export type ToolContext = Readonly<{ identityId: string }>;
export type ToolCall = Readonly<{ name: string; arguments: unknown }>;
export type ToolDefinition = Readonly<{
  name: string;
  effect: 'read' | 'write';
  schema: z.ZodType;
  authorize: (context: ToolContext, input: unknown) => boolean | Promise<boolean>;
  run: (context: ToolContext, input: unknown) => unknown;
}>;
export type ToolResult =
  | { status: 'completed'; result: unknown }
  | { status: 'invalid' | 'forbidden' | 'unavailable' };

/** Frontera interna; no contiene herramientas registradas por defecto. */
export class ToolExecutor {
  private readonly tools: ReadonlyMap<string, ToolDefinition>;

  constructor(definitions: readonly ToolDefinition[]) {
    const tools = new Map<string, ToolDefinition>();
    for (const definition of definitions) {
      if (!definition.name.trim() || tools.has(definition.name) || definition.effect !== 'read') throw new Error('Registro de herramientas inválido');
      tools.set(definition.name, definition);
    }
    this.tools = tools;
  }

  async execute(context: ToolContext, call: ToolCall): Promise<ToolResult> {
    const tool = this.tools.get(call.name);
    if (!tool || !context.identityId.trim()) return { status: 'unavailable' };
    try {
      const input = tool.schema.safeParse(call.arguments);
      if (!input.success) return { status: 'invalid' };
      if (!await tool.authorize(context, input.data)) return { status: 'forbidden' };
      return { status: 'completed', result: await tool.run(context, input.data) };
    } catch {
      return { status: 'unavailable' };
    }
  }
}
