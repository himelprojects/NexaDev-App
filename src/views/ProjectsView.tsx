import { useMemo, useState } from 'react';
import {
  Plus,
  Upload,
  Search,
  FolderKanban,
  Download,
  Copy,
  Pencil,
  Trash2,
  Code2,
} from 'lucide-react';
import type { Project, WorkspaceNode } from '../types/workspace';
import { formatBytes, formatRelativeTime } from '../utils/language';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface ProjectsViewProps {
  projects: Project[];
  allNodes: WorkspaceNode[];
  activeProjectId: string | null;
  confirmBeforeDelete: boolean;
  onOpenProject: (projectId: string) => void;
  onCreateProject: (params: {
    name: string;
    description: string;
    template: Project['template'];
  }) => Promise<void>;
  onRenameProject: (projectId: string, name: string, description: string) => Promise<void>;
  onDuplicateProject: (projectId: string) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onExportZip: (project: Project) => Promise<void>;
  onTriggerImportZip: () => void;
  createModalOpen: boolean;
  onSetCreateModalOpen: (open: boolean) => void;
}

const TEMPLATES: { id: Project['template']; label: string; detail: string }[] = [
  { id: 'web', label: 'Web starter', detail: 'index.html, src/styles.css, and src/app.js' },
  { id: 'typescript', label: 'TypeScript', detail: 'tsconfig.json, src/index.ts, and README.md' },
  { id: 'blank', label: 'Blank project', detail: 'Empty folder structure with README.md' },
];

export function ProjectsView({
  projects,
  allNodes,
  activeProjectId,
  confirmBeforeDelete,
  onOpenProject,
  onCreateProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
  onExportZip,
  onTriggerImportZip,
  createModalOpen,
  onSetCreateModalOpen,
}: ProjectsViewProps) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'name'>('updated');
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [template, setTemplate] = useState<Project['template']>('web');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editTarget, setEditTarget] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const statsMap = useMemo(() => {
    const map = new Map<string, { files: number; folders: number; bytes: number }>();
    for (const node of allNodes) {
      const current = map.get(node.projectId) ?? { files: 0, folders: 0, bytes: 0 };
      if (node.kind === 'file') {
        current.files += 1;
        current.bytes += node.sizeBytes;
      } else {
        current.folders += 1;
      }
      map.set(node.projectId, current);
    }
    return map;
  }, [allNodes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = projects.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q),
    );
    return list.sort((a, b) =>
      sortBy === 'name' ? a.name.localeCompare(b.name) : b.updatedAt - a.updatedAt,
    );
  }, [projects, query, sortBy]);

  const openCreate = () => {
    setProjectName('');
    setProjectDesc('');
    setTemplate('web');
    setFormError(null);
    onSetCreateModalOpen(true);
  };

  const openEdit = (project: Project) => {
    setProjectName(project.name);
    setProjectDesc(project.description);
    setFormError(null);
    setEditTarget(project);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      await onCreateProject({ name: projectName, description: projectDesc, template });
      onSetCreateModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await onRenameProject(editTarget.id, projectName, projectDesc);
      setEditTarget(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to update project.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExport = async (project: Project) => {
    setExportingId(project.id);
    try {
      await onExportZip(project);
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#E8EEF5]">
            Local projects
          </h1>
          <p className="mt-1 text-xs text-[#8A96A8]">
            Manage offline repositories stored inside IndexedDB. Export any project as a ZIP archive
            for backup or iOS Files transfer.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTriggerImportZip}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#2C3543] bg-[#161B22] px-3.5 text-sm font-medium text-[#E8EEF5] hover:border-[#22D3EE]/50 hover:bg-[#1C222B] cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-4 w-4 text-[#22D3EE]" />
            <span>Import ZIP</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#22D3EE] px-3.5 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>New project</span>
          </button>
        </div>
      </div>

      {/* Search + Sort bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A96A8]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter projects..."
            aria-label="Filter projects"
            className="min-h-[42px] w-full rounded-lg border border-[#1F2630] bg-[#101318] pl-9 pr-3 text-base sm:text-sm text-[#E8EEF5] placeholder:text-[#5B6779] focus:border-[#22D3EE] focus:outline-none"
          />
        </div>

        <div className="inline-flex rounded-lg border border-[#1F2630] bg-[#101318] p-1 self-start">
          <button
            type="button"
            onClick={() => setSortBy('updated')}
            className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              sortBy === 'updated'
                ? 'bg-[#1C222B] text-[#E8EEF5]'
                : 'text-[#8A96A8] hover:text-[#E8EEF5]'
            }`}
          >
            Recently updated
          </button>
          <button
            type="button"
            onClick={() => setSortBy('name')}
            className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              sortBy === 'name'
                ? 'bg-[#1C222B] text-[#E8EEF5]'
                : 'text-[#8A96A8] hover:text-[#E8EEF5]'
            }`}
          >
            Name
          </button>
        </div>
      </div>

      {/* Project list */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#1F2630] bg-[#101318] p-10 text-center">
          <FolderKanban className="mx-auto h-7 w-7 text-[#5B6779]" />
          <p className="mt-3 text-sm font-medium text-[#E8EEF5]">
            {projects.length === 0 ? 'No local projects yet' : 'No matching projects'}
          </p>
          <p className="mt-1 text-xs text-[#8A96A8]">
            {projects.length === 0
              ? 'Create a fresh project or import a ZIP folder from your iPhone Files app.'
              : 'Try a different search query.'}
          </p>
          {projects.length === 0 && (
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 min-h-[42px] rounded-lg bg-[#22D3EE] px-4 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] cursor-pointer"
            >
              Create project
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((project) => {
            const stats = statsMap.get(project.id) ?? { files: 0, folders: 0, bytes: 0 };
            const isActive = project.id === activeProjectId;
            return (
              <article
                key={project.id}
                className={`flex flex-col justify-between rounded-xl border bg-[#101318] p-5 transition-colors ${
                  isActive ? 'border-[#22D3EE]/50' : 'border-[#1F2630] hover:border-[#2C3543]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-semibold text-[#E8EEF5] truncate">
                        {project.name}
                      </h2>
                      <p className="mt-1 font-mono text-xs tabular-nums text-[#8A96A8]">
                        {stats.files} files · {stats.folders} folders · {formatBytes(stats.bytes)}
                      </p>
                    </div>
                    {isActive && (
                      <span className="shrink-0 text-xs font-medium text-[#22D3EE]">Active</span>
                    )}
                  </div>

                  {project.description && (
                    <p className="mt-3 text-xs leading-relaxed text-[#B4BFCE] line-clamp-2">
                      {project.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#1F2630] pt-3.5">
                  <button
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#22D3EE]/12 px-3 text-xs font-semibold text-[#22D3EE] hover:bg-[#22D3EE]/20 cursor-pointer whitespace-nowrap"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>Open</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <span className="mr-1.5 font-mono text-[11px] tabular-nums text-[#8A96A8] hidden sm:inline">
                      {formatRelativeTime(project.updatedAt)}
                    </span>
                    <button
                      type="button"
                      title="Export ZIP"
                      aria-label={`Export ${project.name} as ZIP`}
                      disabled={exportingId === project.id}
                      onClick={() => void handleExport(project)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A96A8] hover:bg-[#1C222B] hover:text-[#E8EEF5] cursor-pointer disabled:opacity-40"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Rename project"
                      aria-label={`Rename ${project.name}`}
                      onClick={() => openEdit(project)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A96A8] hover:bg-[#1C222B] hover:text-[#E8EEF5] cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Duplicate project"
                      aria-label={`Duplicate ${project.name}`}
                      onClick={() => void onDuplicateProject(project.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A96A8] hover:bg-[#1C222B] hover:text-[#E8EEF5] cursor-pointer"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Delete project"
                      aria-label={`Delete ${project.name}`}
                      onClick={() => {
                        if (confirmBeforeDelete) setDeleteTarget(project);
                        else void onDeleteProject(project.id);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A96A8] hover:bg-[#EF4444]/15 hover:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Project Modal */}
      <Modal
        open={createModalOpen}
        onClose={() => onSetCreateModalOpen(false)}
        title="New local project"
        subtitle="Stored privately on this device in IndexedDB."
      >
        <form onSubmit={(e) => void handleCreateSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="new-project-name" className="block text-xs font-medium text-[#B4BFCE] mb-1.5">
              Project name
            </label>
            <input
              id="new-project-name"
              type="text"
              autoFocus
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="my-mobile-app"
              className="min-h-[44px] w-full rounded-lg border border-[#2C3543] bg-[#090B0E] px-3 py-2 text-base sm:text-sm text-[#E8EEF5] placeholder:text-[#5B6779] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="new-project-desc" className="block text-xs font-medium text-[#B4BFCE] mb-1.5">
              Description (optional)
            </label>
            <input
              id="new-project-desc"
              type="text"
              value={projectDesc}
              onChange={(e) => setProjectDesc(e.target.value)}
              placeholder="Short summary of this workspace"
              className="min-h-[44px] w-full rounded-lg border border-[#2C3543] bg-[#090B0E] px-3 py-2 text-base sm:text-sm text-[#E8EEF5] placeholder:text-[#5B6779] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#B4BFCE]">Template</span>
            <div className="space-y-2">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setTemplate(tpl.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    template === tpl.id
                      ? 'border-[#22D3EE] bg-[#22D3EE]/10'
                      : 'border-[#1F2630] bg-[#090B0E] hover:border-[#2C3543]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-medium text-[#E8EEF5]">{tpl.label}</p>
                    <p className="text-xs text-[#8A96A8]">{tpl.detail}</p>
                  </div>
                  <div
                    className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                      template === tpl.id ? 'border-[#22D3EE] bg-[#22D3EE]' : 'border-[#4B5563]'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          {formError && <p className="text-xs text-[#FCA5A5]">{formError}</p>}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => onSetCreateModalOpen(false)}
              className="min-h-[44px] rounded-lg border border-[#2C3543] bg-[#161B22] px-4 text-sm font-medium text-[#E8EEF5] hover:bg-[#1C222B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-[#22D3EE] px-4 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create project'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit / Rename Project Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Rename project"
      >
        <form onSubmit={(e) => void handleEditSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="edit-project-name" className="block text-xs font-medium text-[#B4BFCE] mb-1.5">
              Project name
            </label>
            <input
              id="edit-project-name"
              type="text"
              autoFocus
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#2C3543] bg-[#090B0E] px-3 py-2 text-base sm:text-sm text-[#E8EEF5] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="edit-project-desc" className="block text-xs font-medium text-[#B4BFCE] mb-1.5">
              Description
            </label>
            <input
              id="edit-project-desc"
              type="text"
              value={projectDesc}
              onChange={(e) => setProjectDesc(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#2C3543] bg-[#090B0E] px-3 py-2 text-base sm:text-sm text-[#E8EEF5] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>
          {formError && <p className="text-xs text-[#FCA5A5]">{formError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="min-h-[44px] rounded-lg border border-[#2C3543] bg-[#161B22] px-4 text-sm font-medium text-[#E8EEF5] hover:bg-[#1C222B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-[#22D3EE] px-4 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteProject(deleteTarget.id);
          }
        }}
        title={`Delete "${deleteTarget?.name ?? ''}"?`}
        description="This permanently removes the project and all of its local files and folders from IndexedDB. Export a ZIP archive first if you want a backup."
        confirmLabel="Delete project"
      />
    </div>
  );
}
