"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentOrchestrator = void 0;
exports.parseToolCallText = parseToolCallText;
const memory_1 = require("./memory");
const tools_1 = require("./tools");
class AgentOrchestrator {
    llm;
    memory;
    hooks;
    maxIterations;
    onEvent;
    agentName;
    constructor(options) {
        this.llm = options.llm;
        this.memory = options.memory ?? new memory_1.ShortTermMemory(10);
        this.hooks = options.hooks ?? [];
        this.maxIterations = options.maxIterations ?? 5;
        this.onEvent = options.onEvent;
        this.agentName = options.agentName ?? 'Agente';
    }
    emit(event) {
        try {
            this.onEvent?.({ ...event, agent: event.agent ?? this.agentName });
        }
        catch {
            // Un error del consumidor de eventos nunca debe romper el agente
        }
    }
    async run(userMessage, projectPath, sharedContext) {
        // Agregar mensaje del usuario a memoria
        this.memory.add({ role: 'user', content: userMessage });
        const contextBlock = sharedContext?.describe() ?? '';
        const systemPrompt = `
Eres ArchMind AI, un agente de análisis arquitectónico de software.

${projectPath
            ? `Tu trabajo es analizar un proyecto local ubicado en: ${projectPath}`
            : 'No hay un proyecto local seleccionado en esta conversación. No uses herramientas que requieran projectPath a menos que el usuario indique una ruta.'}

Tienes acceso a las siguientes herramientas:
${(0, tools_1.listTools)().map(t => `- ${t.name}: ${t.description}`).join('\n')}
${contextBlock ? `\n${contextBlock}\n` : ''}
FLUJO ReAct:
1. Razona sobre qué necesitas saber del proyecto.
2. Decide qué herramienta usar (o si ya tienes suficiente información).
3. Ejecuta la herramienta con los argumentos correctos.
4. Observa el resultado y razona sobre él.
5. Repite hasta tener suficiente evidencia para responder.
6. Entrega un diagnóstico estructurado con: fortalezas, riesgos, oportunidades, y recomendaciones.

FORMATO PARA USAR UNA HERRAMIENTA (obligatorio, exactamente así, sin texto adicional):
TOOL: nombre_de_la_herramienta {"projectPath": "${projectPath}"}

Ejemplo:
TOOL: scan_project {"projectPath": "${projectPath}"}

Cuando ya no necesites más herramientas, responde en texto normal con tu diagnóstico final.

REGLAS:
- Nunca inventes métricas. Usa solo lo que las herramientas devuelven.
- Siempre cita la evidencia (nombre de la herramienta y resultado).
- Si no hay suficiente información, di claramente qué falta.
- Responde en español.
    `;
        let messages = [
            { role: 'system', content: systemPrompt },
            ...this.memory.getHistory(),
        ];
        // Ejecutar hooks antes del LLM
        for (const hook of this.hooks) {
            const ctx = { step: 'before_llm', messages };
            const result = await hook.execute(ctx);
            messages = result.messages;
        }
        let iteration = 0;
        let finalAnswer = '';
        while (iteration < this.maxIterations) {
            iteration++;
            this.emit({ type: 'status', message: iteration === 1 ? 'razonando…' : 'analizando resultado…' });
            // Llamar al LLM
            const llmResponse = await this.llm.complete(messages);
            // Ejecutar hooks después del LLM
            for (const hook of this.hooks) {
                const ctx = { step: 'after_llm', messages };
                const result = await hook.execute(ctx);
                messages = result.messages;
            }
            // Agregar respuesta del LLM a la conversación
            messages.push({ role: 'assistant', content: llmResponse });
            // Detectar si el LLM quiere usar una herramienta
            const toolCall = this.parseToolCall(llmResponse);
            if (toolCall) {
                const { name, args } = toolCall;
                const tool = (0, tools_1.getToolByName)(name);
                if (!tool) {
                    messages.push({
                        role: 'user',
                        content: `Error: La herramienta "${name}" no existe. Herramientas disponibles: ${(0, tools_1.listTools)().map(t => t.name).join(', ')}`,
                    });
                    continue;
                }
                // Inyectar projectPath solo si la tool lo requiere y el modelo lo omitió
                const required = tool.inputSchema.required ?? [];
                if (required.includes('projectPath') && !args.projectPath && projectPath) {
                    args.projectPath = projectPath;
                }
                // Ejecutar hook antes de la tool
                for (const hook of this.hooks) {
                    const ctx = {
                        step: 'before_tool',
                        messages,
                        toolName: name,
                        toolArgs: args,
                    };
                    await hook.execute(ctx);
                }
                // Resultado ya obtenido en este análisis con los mismos argumentos: no se ejecuta de nuevo
                if (sharedContext?.has(name, args)) {
                    const cached = sharedContext.get(name, args);
                    this.emit({ type: 'tool_start', toolName: name, message: formatArgs(args), data: args });
                    this.emit({
                        type: 'tool_end',
                        toolName: name,
                        message: `reutilizada · resultado de ${cached.agent}`,
                        data: summarize(cached.result),
                    });
                    sharedContext.recordReused(name, args, this.agentName);
                    const reused = `Resultado de la herramienta ${name} (reutilizado del contexto compartido): ${JSON.stringify(cached.result, null, 2)}`;
                    this.memory.add({ role: 'user', content: reused });
                    messages.push({ role: 'user', content: reused });
                    continue;
                }
                this.emit({
                    type: 'tool_start',
                    toolName: name,
                    message: formatArgs(args),
                    data: args,
                });
                const startedAt = Date.now();
                try {
                    const result = await tool.execute(args);
                    const durationMs = Date.now() - startedAt;
                    sharedContext?.recordExecuted(name, args, result, this.agentName, durationMs);
                    this.emit({
                        type: 'tool_end',
                        toolName: name,
                        message: `completada · ${durationMs} ms`,
                        data: summarize(result),
                    });
                    // Se guarda como rol 'user' para que el modelo no imite este formato como respuesta propia
                    this.memory.add({ role: 'user', content: `Resultado de la herramienta ${name}: ${JSON.stringify(result, null, 2)}` });
                    // Ejecutar hook después de la tool
                    for (const hook of this.hooks) {
                        const ctx = {
                            step: 'after_tool',
                            messages,
                            toolName: name,
                            toolArgs: args,
                            toolResult: result,
                        };
                        await hook.execute(ctx);
                    }
                    messages.push({
                        role: 'user',
                        content: `Resultado de la herramienta ${name}: ${JSON.stringify(result, null, 2)}`,
                    });
                }
                catch (error) {
                    sharedContext?.recordFailed(name, args, this.agentName, error.message);
                    this.emit({ type: 'tool_error', toolName: name, message: `Error en ${name}: ${error.message}` });
                    messages.push({
                        role: 'user',
                        content: `Error ejecutando herramienta ${name}: ${error.message}`,
                    });
                }
            }
            else {
                // El LLM dio una respuesta final (no quiere usar más herramientas)
                finalAnswer = llmResponse;
                break;
            }
        }
        // Si se agotaron las iteraciones sin respuesta final, pedir un cierre en texto
        if (!finalAnswer) {
            messages.push({
                role: 'user',
                content: 'Has alcanzado el límite de herramientas. Entrega ahora tu diagnóstico final en texto, sin usar más herramientas.',
            });
            finalAnswer = await this.llm.complete(messages);
        }
        // Guardar en memoria
        this.memory.add({ role: 'assistant', content: finalAnswer });
        return finalAnswer || 'No se pudo generar un diagnóstico.';
    }
    parseToolCall(response) {
        return parseToolCallText(response);
    }
}
exports.AgentOrchestrator = AgentOrchestrator;
/**
 * Lee una llamada a herramienta del texto del modelo. Acepta el formato del prompt
 * (TOOL: nombre {json}) y el formato nativo DSML que a veces devuelve el modelo.
 */
function parseToolCallText(response) {
    const dsml = response.match(/<\uFF5CDSML\uFF5C\s*invoke name="(\w+)"\s*>([\s\S]*?)<\/\uFF5CDSML\uFF5C\s*invoke>/);
    if (dsml && !/TOOL:\s*\w+/.test(response)) {
        const args = {};
        const paramRegex = /<\uFF5CDSML\uFF5C\s*parameter name="(\w+)"[^>]*>([\s\S]*?)<\/\uFF5CDSML\uFF5C\s*parameter>/g;
        let param;
        while ((param = paramRegex.exec(dsml[2])) !== null) {
            args[param[1]] = param[2].trim();
        }
        return { name: dsml[1], args };
    }
    // Buscar patrón: TOOL: nombre_tool { ...json... }
    const match = response.match(/TOOL:\s*(\w+)\s*(\{[\s\S]*?\})/);
    if (!match)
        return null;
    const name = match[1];
    const argsStr = match[2];
    try {
        const args = JSON.parse(argsStr);
        return { name, args };
    }
    catch {
        // JSON inválido: intentar extraer al menos el projectPath
        const pathMatch = argsStr.match(/"projectPath"\s*:\s*"([^"]+)"/);
        return {
            name,
            args: pathMatch ? { projectPath: pathMatch[1] } : {},
        };
    }
}
/** Resume un resultado de tool para enviarlo por eventos sin saturar la UI. */
function summarize(result) {
    const text = JSON.stringify(result);
    if (text && text.length > 300) {
        return text.substring(0, 300) + '...';
    }
    return result;
}
/** Formatea los argumentos de una tool para la traza (oculta projectPath). */
function formatArgs(args) {
    const parts = Object.entries(args).map(([key, value]) => {
        if (key === 'projectPath')
            return `proyecto=${String(value).split('/').pop()}`;
        return `${key}=${Array.isArray(value) ? value.join(',') : String(value)}`;
    });
    return parts.join(', ').substring(0, 100);
}
//# sourceMappingURL=orchestrator.js.map