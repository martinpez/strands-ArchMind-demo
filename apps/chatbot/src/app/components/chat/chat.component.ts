import { ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DiagnosisService } from '../../services/diagnosis.service';
import { McpService } from '../../services/mcp.service';
import { AdvisorService } from '../../services/advisor.service';
import { ChatEvent, ChatMessage, ChatTurn, McpStatus, ToolActivity } from '../../contracts/Chat';
import { applyTraceEvent } from '../../utils/trace';
import { TraceComponent } from '../trace/trace.component';
import { MarkdownPipe } from '../../pipes/markdown.pipe';

/** Turnos previos que se envían al backend para dar contexto a la conversación */
const HISTORY_TURNS = 10;

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule, TraceComponent, MarkdownPipe],
  templateUrl: './chat.component.html',
  providers: [DiagnosisService, McpService, AdvisorService],
})
export class ChatComponent implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  @ViewChild('chatScroll') chatScroll?: ElementRef<HTMLElement>;
  @ViewChild('chatInputEl') chatInputEl?: ElementRef<HTMLTextAreaElement>;

  // Estado MCP + modelo
  mcpStatus: McpStatus | null = null;

  // Conversación
  chatMessages: ChatMessage[] = [];
  chatInput = '';
  chatBusy = false;
  activeAgent = '';
  statusMessage = '';
  liveTrace: ToolActivity[] = [];

  suggestions: string[] = [
    'Recomiéndame un stack para una app pequeña',
    'Compara Angular y React para un dashboard',
    'Analiza el proyecto /ruta/a/mi-proyecto',
  ];

  constructor(
    private diagnosisService: DiagnosisService,
    private mcpService: McpService,
    private advisorService: AdvisorService
  ) {}

  ngOnInit(): void {
    this.loadMcpStatus();
  }

  /* ---------- MCP ---------- */

  loadMcpStatus(): void {
    this.mcpService.getStatus().subscribe({
      next: (status) => {
        this.mcpStatus = status;
        this.refresh();
      },
      error: () => {
        this.mcpStatus = null;
        this.refresh();
      },
    });
  }

  get llmConnected(): boolean {
    return this.mcpStatus?.llm.connected ?? false;
  }

  get mcpServers() {
    return this.mcpStatus?.mcpServers ?? [];
  }

  /* ---------- Chat ---------- */

  onEnter(event: Event): void {
    const keyboard = event as KeyboardEvent;
    if (!keyboard.shiftKey) {
      event.preventDefault();
      this.sendChat();
    }
  }

  useSuggestion(text: string): void {
    this.chatInput = text;
    this.sendChat();
  }

  async sendChat(): Promise<void> {
    const message = this.chatInput.trim();
    if (!message || this.chatBusy) return;

    const history = this.recentTurns();

    this.chatMessages.push({ role: 'user', content: message });
    this.chatInput = '';
    if (this.chatInputEl) this.chatInputEl.nativeElement.value = '';
    this.chatBusy = true;
    this.activeAgent = '';
    this.statusMessage = '';
    this.liveTrace = [];
    this.refresh();

    try {
      await this.advisorService.streamChat({ message, history }, (event) => this.handleChatEvent(event));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.chatMessages.push({
        role: 'assistant',
        content: `⚠️ No se pudo conectar con el backend: ${msg}`,
      });
    } finally {
      this.chatBusy = false;
      this.activeAgent = '';
      this.statusMessage = '';
      this.liveTrace = [];
      this.refresh();
    }
  }

  /** Últimos turnos de la conversación, sin trazas, para que el modelo recuerde el contexto. */
  private recentTurns(): ChatTurn[] {
    return this.chatMessages
      .slice(-HISTORY_TURNS)
      .map((m) => ({ role: m.role, content: m.content }));
  }

  private handleChatEvent(event: ChatEvent): void {
    if (event.agent) this.activeAgent = event.agent;

    switch (event.type) {
      case 'status':
        this.statusMessage = event.message ?? '';
        break;
      case 'tool_start':
      case 'tool_end':
      case 'tool_error':
        applyTraceEvent(this.liveTrace, event);
        break;
      case 'final':
        this.chatMessages.push({
          role: 'assistant',
          content: event.content ?? '',
          trace: [...this.liveTrace],
          report: event.result,
          reportId: event.reportId,
        });
        this.liveTrace = [];
        this.activeAgent = '';
        break;
      case 'error':
        this.chatMessages.push({
          role: 'assistant',
          content: `⚠️ ${event.message ?? 'Error inesperado'}`,
        });
        break;
    }

    this.refresh();
  }

  async onExport(id: number): Promise<void> {
    try {
      const markdown = await this.diagnosisService.exportMarkdown(id).toPromise();
      const blob = new Blob([markdown ?? ''], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `archmind-informe-${id}.md`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      this.chatMessages.push({ role: 'assistant', content: '⚠️ No se pudo exportar el informe.' });
      this.refresh();
    }
  }

  /* ---------- Render ---------- */

  /** Fuerza el render y baja el scroll del chat al último mensaje. */
  private refresh(): void {
    this.cdr.detectChanges();
    const el = this.chatScroll?.nativeElement;
    if (el) el.scrollTop = el.scrollHeight;
  }
}
