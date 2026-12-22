import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MermaidViewer } from '../MermaidViewer';

type MermaidWindow = { __qlick_mermaid?: unknown };

/** Test double of the CDN engine: like Mermaid 11, it draws its own error into <body>. */
function failingEngine() {
  let config: Record<string, unknown> = {};
  return {
    initialize: vi.fn((next: Record<string, unknown>) => {
      config = next;
    }),
    render: vi.fn(async (id: string) => {
      if (!config.suppressErrorRendering) {
        const leftover = document.createElement('div');
        leftover.id = `d${id}`;
        leftover.textContent = 'Syntax error in text';
        document.body.appendChild(leftover);
      }
      throw new Error('Lexical error on line 4. Unrecognized text.');
    }),
  };
}

describe('MermaidViewer', () => {
  afterEach(() => {
    delete (window as unknown as MermaidWindow).__qlick_mermaid;
    document.querySelectorAll('[id^="dmmd-"]').forEach((node) => node.remove());
  });

  it('explains a syntax error in its own card and leaves nothing else on the page', async () => {
    const engine = failingEngine();
    (window as unknown as MermaidWindow).__qlick_mermaid = engine;
    const code = 'flowchart TD\n  R -->|admin| M1[/admin/master & /admin/bridging]';
    render(<MermaidViewer code={code} />);

    expect(await screen.findByText('Gagal Merender Diagram Alur')).toBeInTheDocument();
    expect(screen.getByText(/Lexical error on line 4/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Coba lagi' })).toBeInTheDocument();
    expect(engine.render).toHaveBeenCalledOnce();
    expect(screen.queryByText('Syntax error in text')).not.toBeInTheDocument();
  });
});
