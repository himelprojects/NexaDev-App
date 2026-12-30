import { useEffect, useState } from 'react';
import {
  Plus,
  Upload,
  Code2,
  FolderKanban,
  ArrowRight,
  HardDrive,
  FileCode2,
  ShieldCheck,
} from 'lucide-react';
import type { NavSection, Project, StorageEstimate, WorkspaceNode } from '../types/workspace';
import { estimateStorage } from '../db/database';
import { formatBytes, formatLanguageLabel, formatRelativeTime } from '../utils/language';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface DashboardViewProps {
  projects: Project[];
  allNodes: WorkspaceNode[];
  activeProjectId: string | null;
  onNavigate: (section: NavSection) => void;
  onOpenProject: (projectId: string) => void;
  onOpenFile: (projectId: string, fileId: string) => void;
  onTriggerNewProject: () => void;
  onTriggerImportZip: () => void;
}

export function DashboardView({
  projects,
  allNodes,
  activeProjectId,
  onNavigate,
  onOpenProject,
  onOpenFile,
  onTriggerNewProject,
  onTriggerImportZip,
}: DashboardViewProps) {
  const isOnline = useOnlineStatus();
  const [storage, setStorage] = useState<StorageEstimate>({
    usageBytes: null,
    quotaBytes: null,
    persisted: null,
  });

  useEffect(() => {
    void estimateStorage().then(setStorage);
  }, [allNodes.length, projects.length]);

  const files = allNodes.filter((n) => n.kind === 'file');
  const totalContentBytes = files.reduce((sum, f) => sum + f.sizeBytes, 0);
  const recentFiles = [...files].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-8">
      {/* Primary header row */}
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#E8EEF5]">
            Your local coding workspace
          </h1>
          <p className="text-sm leading-relaxed text-[#8A96A8]">
            Projects live on this device inside IndexedDB and remain editable offline in iOS Safari
            or standalone Home Screen mode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onTriggerNewProject}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#22D3EE] px-4 py-2 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>New project</span>
          </button>
          <button
            type="button"
            onClick={onTriggerImportZip}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#2C3543] bg-[#161B22] px-4 py-2 text-sm font-medium text-[#E8EEF5] hover:border-[#22D3EE]/50 hover:bg-[#1C222B] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-4 w-4 shrink-0 text-[#22D3EE]" />
            <span>Import ZIP</span>
          </button>
        </div>
      </section>

      {/* Clean single-row workspace metrics */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="rounded-xl border border-[#1F2630] bg-[#101318] p-4">
          <p className="text-xs text-[#8A96A8]">Projects</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#E8EEF5]">
            {projects.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#1F2630] bg-[#101318] p-4">
          <p className="text-xs text-[#8A96A8]">Local files</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#E8EEF5]">
            {files.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#1F2630] bg-[#101318] p-4">
          <p className="text-xs text-[#8A96A8]">Workspace size</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#E8EEF5]">
            {formatBytes(totalContentBytes)}
          </p>
        </div>
        <div className="rounded-xl border border-[#1F2630] bg-[#101318] p-4">
          <p className="text-xs text-[#8A96A8]">Connectivity</p>
          <p className="mt-1.5 font-display text-lg font-semibold text-[#E8EEF5]">
            {isOnline ? 'Online' : 'Offline'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#8A96A8]">
            {storage.usageBytes !== null ? `${formatBytes(storage.usageBytes)} browser cache` : 'IndexedDB active'}
          </p>
        </div>
      </section>

      {/* Main two-column balanced workspace area */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent files */}
        <section className="lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#1F2630]">
            <h2 className="font-display text-base font-semibold text-[#E8EEF5]">Recent files</h2>
            <button
              type="button"
              onClick={() => onNavigate('editor')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#22D3EE] hover:text-[#67E8F9] whitespace-nowrap cursor-pointer"
            >
              <span>Open editor</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentFiles.length === 0 ? (
            <div className="mt-4 rounded-xl border border-[#1F2630] bg-[#101318] p-6 text-center">
              <p className="text-sm text-[#B4BFCE]">No files yet</p>
              <p className="mt-1 text-xs text-[#8A96A8]">
                Create a project or import a ZIP archive to start editing code locally.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#1F2630]">
              {recentFiles.map((file) => {
                const proj = projectMap.get(file.projectId);
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => onOpenFile(file.projectId, file.id)}
                    className="flex min-h-[60px] w-full items-center gap-3.5 py-3 px-2 -mx-2 rounded-lg text-left hover:bg-[#101318] transition-colors cursor-pointer"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#161B22] text-[#22D3EE]">
                      <FileCode2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-sm font-medium text-[#E8EEF5] truncate">
                        {file.name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#8A96A8] truncate">
                        {proj?.name ?? 'Project'} · {formatLanguageLabel(file.language)} · {formatBytes(file.sizeBytes)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-[#8A96A8]">
                      {formatRelativeTime(file.updatedAt)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Active project + install / readiness */}
        <section className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-[#8A96A8]">Active project</p>
                <h2 className="mt-1 font-display text-lg font-semibold text-[#E8EEF5] truncate">
                  {activeProject ? activeProject.name : 'No project selected'}
                </h2>
              </div>
              <FolderKanban className="h-5 w-5 shrink-0 text-[#22D3EE]" />
            </div>

            {activeProject ? (
              <>
                <p className="text-xs leading-relaxed text-[#8A96A8]">
                  {activeProject.description || 'Local workspace stored in IndexedDB.'}
                </p>
                <div className="flex items-center gap-2 text-xs text-[#B4BFCE] font-mono tabular-nums">
                  <span>
                    {allNodes.filter((n) => n.projectId === activeProject.id && n.kind === 'file').length} files
                  </span>
                  <span aria-hidden="true" className="text-[#4B5563]">·</span>
                  <span>Updated {formatRelativeTime(activeProject.updatedAt)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenProject(activeProject.id)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#161B22] border border-[#2C3543] px-4 py-2 text-sm font-medium text-[#E8EEF5] hover:border-[#22D3EE]/60 hover:bg-[#1C222B] transition-colors cursor-pointer"
                >
                  <Code2 className="h-4 w-4 text-[#22D3EE]" />
                  <span>Continue editing</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onTriggerNewProject}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#22D3EE] px-4 py-2 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Create first project</span>
              </button>
            )}
          </div>

          <div className="rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <HardDrive className="h-5 w-5 shrink-0 text-[#22D3EE] mt-0.5" />
              <div className="min-w-0">
                <h3 className="font-display text-sm font-semibold text-[#E8EEF5]">
                  Local foundation status
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#8A96A8]">
                  CodeMirror 6, Dexie IndexedDB storage, ZIP import/export, and offline caching are
                  active. Terminal, AI Agents, GitHub, MCP, and Video Studio remain ready shells for
                  future server integrations.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#8A96A8] border-t border-[#1F2630] pt-3.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#22C55E]" />
              <span>Zero API keys or secrets stored in browser storage.</span>
            </div>

            <PWAInstallButton fullWidth />
          </div>
        </section>
      </div>
    </div>
  );
}
