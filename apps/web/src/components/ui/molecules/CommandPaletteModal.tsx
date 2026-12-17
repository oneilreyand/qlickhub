import React, { useEffect, useMemo, useState } from 'react';
import type { Task } from '@qlick/contracts';
import {
  ArrowRight,
  Bug,
  Calendar,
  FolderKanban,
  Home,
  Inbox,
  LayoutGrid,
  ListTodo,
  Search,
} from 'lucide-react';
import { Modal } from './Modal';
import { TaskStatusBadge } from './TaskStatusBadge';

export interface CommandPaletteItem {
  id: string;
  label: string;
  subtitle: string;
  path: string;
  category: 'Navigasi' | 'Feature Aktif';
  icon: React.ReactNode;
  status?: Task['status'];
}

export interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeRole: string;
  tasks: Task[];
  activeWorkspaceId?: string | null;
  onNavigate: (path: string) => void;
}

/**
 * Palet perintah cepat bergaya ClickUp (`⌘K` / `Ctrl+K`) untuk loncat antar-halaman
 * dan Feature yang sudah dimuat di workspace aktif tanpa mengubah kontrak API.
 */
export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  activeRole,
  tasks,
  activeWorkspaceId,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [isOpen]);

  const items = useMemo<CommandPaletteItem[]>(() => {
    const normalizedRole = activeRole.toLowerCase();
    const navigationItems: CommandPaletteItem[] =
      normalizedRole === 'support'
        ? [
            {
              id: 'nav-tickets',
              label: 'Tiket User',
              subtitle: 'Daftar tiket dan keluhan pengguna',
              path: '/tickets',
              category: 'Navigasi',
              icon: <Bug className="h-4 w-4 text-stone-500 dark:text-stone-400" />,
            },
          ]
        : [
            {
              id: 'nav-overview',
              label: 'Beranda Workspace',
              subtitle: 'Ringkasan KPI, grafik distribusi & Feature prioritas',
              path: '/work?tab=overview',
              category: 'Navigasi',
              icon: <Home className="h-4 w-4 text-stone-500 dark:text-stone-400" />,
            },
            {
              id: 'nav-tasks-list',
              label: 'Task Hub · Daftar',
              subtitle: 'Kelola Feature, Group By & Nested Subtasks',
              path: '/work?tab=tasks&view=table',
              category: 'Navigasi',
              icon: <ListTodo className="h-4 w-4 text-stone-500 dark:text-stone-400" />,
            },
            {
              id: 'nav-tasks-kanban',
              label: 'Task Hub · Kanban Board',
              subtitle: 'Papan status Feature & Subtask',
              path: '/work?tab=tasks&view=kanban',
              category: 'Navigasi',
              icon: <LayoutGrid className="h-4 w-4 text-stone-500 dark:text-stone-400" />,
            },
            {
              id: 'nav-tasks-timeline',
              label: 'Task Hub · Jadwal Gantt',
              subtitle: 'Timeline jadwal Feature dan rentang kerja tim',
              path: '/work?tab=tasks&view=timeline',
              category: 'Navigasi',
              icon: <Calendar className="h-4 w-4 text-stone-500 dark:text-stone-400" />,
            },
            {
              id: 'nav-my-tasks',
              label: 'Tugas Saya (Inbox)',
              subtitle: 'Antrean aksi pribadi dan serah-terima tim',
              path: '/my-tasks',
              category: 'Navigasi',
              icon: <Inbox className="h-4 w-4 text-stone-500 dark:text-stone-400" />,
            },
            {
              id: 'nav-bugs',
              label: 'Bug & Tiket',
              subtitle: 'Daftar temuan bug lintas workspace',
              path: '/bugs',
              category: 'Navigasi',
              icon: <Bug className="h-4 w-4 text-stone-500 dark:text-stone-400" />,
            },
          ];

    const featureItems: CommandPaletteItem[] =
      normalizedRole === 'support'
        ? []
        : tasks
            .filter(
              (task) =>
                !task.parentTaskId &&
                (!activeWorkspaceId || task.workspaceId === activeWorkspaceId),
            )
            .map((task) => ({
              id: `feature-${task.id}`,
              label: task.title,
              subtitle: task.dueDate ? `Feature · Tenggat ${task.dueDate}` : 'Feature',
              path: `/work/features/${task.id}`,
              category: 'Feature Aktif' as const,
              icon: <FolderKanban className="h-4 w-4 text-[#3F6212] dark:text-[#B1E743]" />,
              status: task.status,
            }));

    const q = query.trim().toLowerCase();
    const combined = [...navigationItems, ...featureItems];
    if (!q) {
      return [...navigationItems, ...featureItems.slice(0, 6)];
    }

    return combined
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [activeRole, activeWorkspaceId, query, tasks]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleSelect = (item: CommandPaletteItem) => {
    onClose();
    onNavigate(item.path);
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (items.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = items[activeIndex] ?? items[0];
      if (target) handleSelect(target);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Cari Cepat"
      description="Loncat ke halaman atau Feature di workspace aktif (⌘K / Ctrl+K)"
      size="lg"
    >
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Ketik nama Feature atau tujuan (mis. Kanban, Jadwal, Tugas Saya)…"
            aria-label="Cari Feature atau menu cepat"
            className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pr-4 pl-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#B1E743] focus:outline-none focus:ring-2 focus:ring-[#B1E743]/30 dark:border-stone-700 dark:bg-[#1C1A19] dark:text-stone-100"
          />
        </div>

        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-200 px-4 py-6 text-center text-sm text-stone-500 dark:border-stone-800 dark:text-stone-400">
            Tidak ada menu atau Feature yang cocok dengan &ldquo;{query}&rdquo;.
          </p>
        ) : (
          <ul
            role="listbox"
            aria-label="Hasil pencarian cepat"
            className="max-h-80 space-y-1 overflow-y-auto pr-1"
          >
            {items.map((item, index) => {
              const isSelected = index === activeIndex;
              return (
                <li key={item.id} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => handleSelect(item)}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#F1F9DC] text-[#141413] dark:bg-[#253014] dark:text-[#B1E743]'
                        : 'text-stone-800 hover:bg-stone-100/80 dark:text-stone-200 dark:hover:bg-stone-800/70'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-stone-200/80 bg-white dark:border-stone-700 dark:bg-stone-900">
                        {item.icon}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{item.label}</p>
                        <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                          {item.category} · {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.status && <TaskStatusBadge state={item.status} size="sm" />}
                      <ArrowRight className="h-4 w-4 text-stone-400" aria-hidden="true" />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
};
