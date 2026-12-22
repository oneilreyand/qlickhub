import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { developerReportFixture } from '../../../../../features/myWork/__fixtures__/workReport.fixture';
import { mapMyWorkReport } from '../../../../../features/myWork/mapMyWorkReport';
import type { WorkItemRow, WorkPunctuality } from '../types';
import { WorkItemsTable } from '../WorkItemsTable';

const { items } = mapMyWorkReport(developerReportFixture);

function Harness({ rows }: { rows: WorkItemRow[] }) {
  const [filter, setFilter] = useState<'all' | WorkPunctuality>('all');
  return (
    <WorkItemsTable
      items={rows}
      onOpenItem={vi.fn()}
      statusFilter={filter}
      onStatusFilterChange={setFilter}
    />
  );
}
const titles = () => screen.getAllByRole('rowheader').map((cell) => cell.textContent);

describe('WorkItemsTable', () => {
  it('filters by punctuality and groups by Workspace', async () => {
    const user = userEvent.setup();
    render(<Harness rows={items} />);
    expect(titles()).toHaveLength(5);
    const filter = screen.getByRole('combobox', { name: 'Filter ketepatan' });
    await user.selectOptions(filter, 'waiting_on_others');
    expect(titles()).toEqual(['Auth dan hak aksesFondasi akun']);
    await user.selectOptions(filter, 'unscheduled');
    expect(screen.getByText('Tidak ada kerjaan dengan status ini.')).toBeInTheDocument();
    await user.selectOptions(filter, 'all');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Kelompokkan' }), 'workspace');
    expect(screen.getByRole('columnheader', { name: 'Payment · 3' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Mobile App · 2' })).toBeInTheDocument();
  });

  it('leaves out columns that say the same on every row, and shows fairness when known', () => {
    const { rerender } = render(<Harness rows={items.slice(0, 1)} />);
    const headers = () => screen.getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers()).toEqual(['Kerjaan', 'Effort', 'Jadwal', 'Ketepatan']);
    expect(screen.queryByRole('combobox', { name: 'Kelompokkan' })).not.toBeInTheDocument();
    rerender(
      <Harness
        rows={[{ ...items[0], timeFairness: 'tight', timeFairnessLabel: 'Terlalu ketat (0,4×)' }]}
      />,
    );
    expect(headers()).toContain('Kewajaran waktu');
    expect(screen.getByText('Terlalu ketat (0,4×)')).toBeInTheDocument();
  });

  it('shows ten rows first', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 12 }, (_, index) => ({ ...items[0], id: `row-${index}` }));
    render(<Harness rows={many} />);
    expect(within(screen.getByRole('table')).getAllByRole('rowheader')).toHaveLength(10);
    await user.click(screen.getByRole('button', { name: 'Tampilkan 2 lainnya' }));
    expect(titles()).toHaveLength(12);
  });
});
