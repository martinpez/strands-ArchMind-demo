import { Injectable } from '@angular/core';
import { ChatEvent, ChatTurn } from '../contracts/Chat';
import { postSse } from './sse';

@Injectable({ providedIn: 'root' })
export class AdvisorService {
  private streamUrl = 'http://localhost:3000/api/chat/stream';

  /** Envía un mensaje con el historial reciente y recibe los eventos (agente, herramientas, respuesta) en vivo. */
  streamChat(payload: { message: string; history: ChatTurn[] }, onEvent: (event: ChatEvent) => void): Promise<void> {
    return postSse<ChatEvent>(this.streamUrl, payload, onEvent);
  }
}
