import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Textarea } from '../Textarea';

describe('Textarea characterLimit', () => {
  it('shows the used length and stays valid up to the limit', () => {
    render(
      <Textarea id="note" label="Deskripsi" value="12345" characterLimit={5} onChange={vi.fn()} />,
    );
    const field = screen.getByLabelText('Deskripsi');
    expect(field).not.toHaveAttribute('aria-invalid');
    expect(field).toHaveAccessibleDescription('5 / 5 karakter');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the whole text, marks the field invalid, and says how much to cut', () => {
    const value = 'a'.repeat(6_161);
    render(
      <Textarea
        id="note"
        label="Deskripsi"
        value={value}
        characterLimit={5_000}
        onChange={vi.fn()}
      />,
    );
    const field = screen.getByLabelText('Deskripsi');
    expect(field).toHaveValue(value);
    expect(field).not.toHaveAttribute('maxlength');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Teks melebihi batas 5.000 karakter.');
    expect(screen.getByText(/6\.161 \/ 5\.000 karakter · kurangi 1\.161/)).toBeInTheDocument();
  });

  it('renders no counter without a limit', () => {
    render(<Textarea id="note" label="Catatan" value="abc" onChange={vi.fn()} />);
    expect(screen.queryByText(/karakter/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Catatan')).not.toHaveAttribute('aria-describedby');
  });
});
