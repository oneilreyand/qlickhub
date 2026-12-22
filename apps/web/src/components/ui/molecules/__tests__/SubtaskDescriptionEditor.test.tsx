import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TASK_DESCRIPTION_MAX_LENGTH } from '@qlick/contracts';
import { SubtaskDescriptionEditor } from '../SubtaskDescriptionEditor';

describe('SubtaskDescriptionEditor', () => {
  it('blocks saving above the shared limit and saves again once the text fits', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<SubtaskDescriptionEditor description="Awal" onSave={onSave} deliveryArea="qa" />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Deskripsi' }));

    const field = screen.getByRole('textbox');
    fireEvent.change(field, { target: { value: 'a'.repeat(TASK_DESCRIPTION_MAX_LENGTH + 1) } });
    expect(screen.getByRole('alert')).toHaveTextContent('Teks melebihi batas 20.000 karakter.');
    expect(screen.getByRole('button', { name: 'Simpan Deskripsi' })).toBeDisabled();

    const fits = 'a'.repeat(TASK_DESCRIPTION_MAX_LENGTH);
    fireEvent.change(field, { target: { value: fits } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Deskripsi' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(fits));
  });
});
