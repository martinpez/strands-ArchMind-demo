import { describe, it, expect } from 'vitest';
import { parseToolCallText } from './orchestrator';

describe('parseToolCallText', () => {
  it('lee el formato TOOL: nombre {json} del prompt', () => {
    const call = parseToolCallText('Voy a revisar.\nTOOL: scan_project {"projectPath": "/proyecto"}');

    expect(call).toEqual({ name: 'scan_project', args: { projectPath: '/proyecto' } });
  });

  it('lee la llamada en formato DSML que devolvió el modelo en el caso complejo', () => {
    const response =
      '\n\n<\uFF5CDSML\uFF5C calls>\n<\uFF5CDSML\uFF5C invoke name="fetch_url">\n' +
      '<\uFF5CDSML\uFF5C parameter name="url" string="true">https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html</\uFF5CDSML\uFF5C parameter>\n' +
      '</\uFF5CDSML\uFF5C invoke>\n</\uFF5CDSML\uFF5C calls>';

    const call = parseToolCallText(response);

    expect(call).toEqual({
      name: 'fetch_url',
      args: { url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate.html' },
    });
  });

  it('no interpreta texto sin llamada como herramienta', () => {
    expect(parseToolCallText('Recomiendo ECS Fargate para el backend.')).toBeNull();
  });
});
