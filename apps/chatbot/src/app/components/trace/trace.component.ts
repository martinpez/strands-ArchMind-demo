import { Component, input } from '@angular/core';
import { ToolActivity } from '../../contracts/Chat';

/** Lista de herramientas usadas por un agente: estado, agente, nombre y detalle. */
@Component({
  selector: 'app-trace',
  standalone: true,
  templateUrl: './trace.component.html',
})
export class TraceComponent {
  items = input.required<ToolActivity[]>();

  dotClass(state: ToolActivity['state']): string {
    switch (state) {
      case 'running':
        return 'animate-pulse bg-[#e0a33e]';
      case 'done':
        return 'bg-emerald-400';
      default:
        return 'bg-rose-500';
    }
  }
}
