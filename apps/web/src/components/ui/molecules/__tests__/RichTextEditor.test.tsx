import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RichTextEditor } from '../RichTextEditor';

describe('RichTextEditor Molecule', () => {
  it('renders label, toolbar buttons, and textarea', () => {
    const handleChange = vi.fn();
    render(
      <RichTextEditor
        id="task-desc"
        label="Task Deskripsi"
        required
        value="Hello world"
        onChange={handleChange}
      />,
    );

    expect(screen.getByText('Task Deskripsi')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Hello world')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pratinjau/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /tulis/i })).toBeInTheDocument();
    expect(screen.getByTitle('Buka Layar Penuh / Mode Fokus')).toBeInTheDocument();
  });

  it('switches between Preview and Write tabs and defaults to pratinjau', () => {
    const handleChange = vi.fn();
    render(<RichTextEditor label="Task Deskripsi" value="# Big Heading" onChange={handleChange} />);

    // Starts in Preview mode by default
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Big Heading');

    const writeButton = screen.getByRole('button', { name: /tulis/i });
    fireEvent.click(writeButton);

    expect(screen.getByDisplayValue('# Big Heading')).toBeInTheDocument();

    const previewButton = screen.getByRole('button', { name: /pratinjau/i });
    fireEvent.click(previewButton);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Big Heading');
  });

  it('applies bold formatting when bold button is clicked in tulis mode', () => {
    const handleChange = vi.fn();
    render(
      <RichTextEditor label="Task Deskripsi" value="" onChange={handleChange} defaultTab="write" />,
    );

    const boldButton = screen.getByTitle('Tebal (Ctrl+B)');
    fireEvent.click(boldButton);

    expect(handleChange).toHaveBeenCalledWith('**bold**');
  });

  it('toggles fullscreen mode on and off', () => {
    const handleChange = vi.fn();
    render(
      <RichTextEditor label="Task Deskripsi" value="Long text here..." onChange={handleChange} />,
    );

    const expandButton = screen.getByTitle('Buka Layar Penuh / Mode Fokus');
    fireEvent.click(expandButton);

    expect(screen.getByTitle('Keluar dari Layar Penuh (Esc)')).toBeInTheDocument();
    expect(screen.getByText('Tekan Esc untuk keluar dari layar penuh')).toBeInTheDocument();

    const minimizeButton = screen.getByTitle('Keluar dari Layar Penuh (Esc)');
    fireEvent.click(minimizeButton);

    expect(screen.getByTitle('Buka Layar Penuh / Mode Fokus')).toBeInTheDocument();
  });

  it('keeps focus mode inside the application content below the sticky header', () => {
    render(<RichTextEditor label="Task Deskripsi" value="Long text here..." onChange={vi.fn()} />);

    fireEvent.click(screen.getByTitle('Buka Layar Penuh / Mode Fokus'));

    const focusModePanel = screen.getByTitle('Keluar dari Layar Penuh (Esc)').closest('.fixed');

    expect(focusModePanel).toHaveClass('top-24', 'inset-x-4', 'bottom-4');
    expect(focusModePanel).not.toHaveClass('inset-4');
  });

  it('fills an available column height without changing the default editor behavior', () => {
    render(
      <RichTextEditor
        label="Task Deskripsi"
        value="Column-aligned content"
        onChange={vi.fn()}
        fillHeight
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /tulis/i }));
    const textarea = screen.getByDisplayValue('Column-aligned content');
    expect(textarea).toHaveClass('flex-1', 'resize-none');
    expect(textarea.parentElement).toHaveClass('flex-1', 'flex-col');
  });

  it('disables textarea and formatting buttons when disabled is true without dimming the pratinjau', () => {
    const handleChange = vi.fn();
    render(
      <RichTextEditor
        id="task-desc"
        label="Task Deskripsi"
        value="![Sample](https://example.com/test.png)"
        onChange={handleChange}
        disabled
      />,
    );

    // In Preview mode, image is rendered
    const img = screen.getByAltText('Sample');
    expect(img).toBeInTheDocument();

    // Switch to write tab and verify textarea is disabled
    const writeButton = screen.getByRole('button', { name: /tulis/i });
    fireEvent.click(writeButton);

    const textarea = screen.getByDisplayValue('![Sample](https://example.com/test.png)');
    expect(textarea).toBeDisabled();

    // Formatting buttons are disabled
    const boldButton = screen.getByTitle('Tebal (Ctrl+B)');
    expect(boldButton).toBeDisabled();
  });

  it('inserts image link via Image Link modal', () => {
    const handleChange = vi.fn();
    render(
      <RichTextEditor label="Task Deskripsi" value="" onChange={handleChange} defaultTab="write" />,
    );

    const imageBtn = screen.getByTitle(/Sisipkan Tautan Gambar/i);
    fireEvent.click(imageBtn);

    expect(screen.getAllByText('Sisipkan Tautan Gambar').length).toBeGreaterThan(0);

    const urlInput = screen.getByPlaceholderText('https://example.com/screenshot.png');
    fireEvent.change(urlInput, { target: { value: 'https://example.com/ui-pratinjau.png' } });

    const insertBtn = screen.getByRole('button', { name: 'Sisipkan Tautan Gambar' });
    fireEvent.click(insertBtn);

    expect(handleChange).toHaveBeenCalledWith(
      expect.stringContaining('https://example.com/ui-pratinjau.png'),
    );
  });

  it('inserts video link via Video Link modal', () => {
    const handleChange = vi.fn();
    render(
      <RichTextEditor label="Task Deskripsi" value="" onChange={handleChange} defaultTab="write" />,
    );

    const videoBtn = screen.getByTitle(/Sisipkan Tautan Video/i);
    fireEvent.click(videoBtn);

    expect(screen.getAllByText('Sisipkan Tautan Video').length).toBeGreaterThan(0);

    const urlInput = screen.getByPlaceholderText(/demo\.mp4 atau tautan YouTube/i);
    fireEvent.change(urlInput, { target: { value: 'https://cdn.example.com/demo.mp4' } });

    const insertBtn = screen.getByRole('button', { name: 'Sisipkan Tautan Video' });
    fireEvent.click(insertBtn);

    expect(handleChange).toHaveBeenCalledWith(
      expect.stringContaining('https://cdn.example.com/demo.mp4'),
    );
  });

  it('renders Diagram & Grafik Studio button when onOpenDiagramStudio is provided and calls it on click', () => {
    const handleOpenStudio = vi.fn();
    const { rerender } = render(
      <RichTextEditor
        label="PRD Context"
        value=""
        onChange={vi.fn()}
        defaultTab="write"
        onOpenDiagramStudio={handleOpenStudio}
      />,
    );

    const studioBtn = screen.getByTestId('rich-text-diagram-studio-btn');
    expect(studioBtn).toBeInTheDocument();
    fireEvent.click(studioBtn);
    expect(handleOpenStudio).toHaveBeenCalledTimes(1);

    // When onOpenDiagramStudio is not passed, studio button does not render, but starter Mermaid snippet button is available
    rerender(<RichTextEditor label="PRD Context" value="" onChange={vi.fn()} defaultTab="write" />);
    expect(screen.queryByTestId('rich-text-diagram-studio-btn')).not.toBeInTheDocument();
    expect(screen.getByTestId('rich-text-mermaid-snippet-btn')).toBeInTheDocument();
  });

  it('inserts Markdown Table, Metric Chart JSON, starter Mermaid, and Callout snippets', () => {
    const handleChange = vi.fn();
    render(
      <RichTextEditor
        label="Plan Doc"
        ariaLabel="Dokumen Plan"
        value=""
        onChange={handleChange}
        defaultTab="write"
      />,
    );

    expect(screen.getByRole('textbox', { name: 'Dokumen Plan' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sisipkan Tabel' }));
    expect(handleChange).toHaveBeenLastCalledWith(
      expect.stringContaining('| Aspek | Target | Catatan |'),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sisipkan Grafik Metrik' }));
    expect(handleChange).toHaveBeenLastCalledWith(expect.stringContaining('```chart'));

    fireEvent.click(screen.getByRole('button', { name: 'Sisipkan Callout' }));
    expect(handleChange).toHaveBeenLastCalledWith(expect.stringContaining('> **Catatan:**'));

    fireEvent.click(screen.getByTestId('rich-text-mermaid-snippet-btn'));
    expect(handleChange).toHaveBeenLastCalledWith(expect.stringContaining('```mermaid'));
  });
});
