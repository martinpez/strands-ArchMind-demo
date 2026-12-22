import { LLMMessage } from './llm-provider';
export declare class ShortTermMemory {
    private messages;
    private readonly maxMessages;
    constructor(maxMessages?: number);
    add(message: LLMMessage): void;
    getHistory(): LLMMessage[];
    clear(): void;
    getContextWindow(): string;
}
