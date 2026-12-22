import { LLMMessage } from './llm-provider';

export class ShortTermMemory {
  private messages: LLMMessage[] = [];
  private readonly maxMessages: number;

  constructor(maxMessages: number = 10) {
    this.maxMessages = maxMessages;
  }

  add(message: LLMMessage): void {
    this.messages.push(message);
    if (this.messages.length > this.maxMessages) {
      this.messages = this.messages.slice(-this.maxMessages);
    }
  }

  getHistory(): LLMMessage[] {
    return [...this.messages];
  }

  clear(): void {
    this.messages = [];
  }

  getContextWindow(): string {
    return this.messages
      .map(m => `[${m.role}]: ${m.content}`)
      .join('\n');
  }
}