import { Pipe, PipeTransform } from '@angular/core';
import { marked } from 'marked';

/** Convierte markdown en HTML. Angular sanitiza el resultado al usarlo con [innerHTML]. */
@Pipe({ name: 'markdown', standalone: true })
export class MarkdownPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return marked.parse(value ?? '', { gfm: true, breaks: true }) as string;
  }
}
