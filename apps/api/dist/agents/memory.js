"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShortTermMemory = void 0;
class ShortTermMemory {
    messages = [];
    maxMessages;
    constructor(maxMessages = 10) {
        this.maxMessages = maxMessages;
    }
    add(message) {
        this.messages.push(message);
        if (this.messages.length > this.maxMessages) {
            this.messages = this.messages.slice(-this.maxMessages);
        }
    }
    getHistory() {
        return [...this.messages];
    }
    clear() {
        this.messages = [];
    }
    getContextWindow() {
        return this.messages
            .map(m => `[${m.role}]: ${m.content}`)
            .join('\n');
    }
}
exports.ShortTermMemory = ShortTermMemory;
//# sourceMappingURL=memory.js.map