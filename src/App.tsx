import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  db,
  createNode,
  createProject,
  DEFAULT_SESSION,
  DEFAULT_SETTINGS,
  deleteNode,
  deleteProject,
  duplicateProject,
  moveNode,
  renameNode,
  renameProject,
  resetEntireWorkspace,
  saveFileContent,
  setToolPolicyMode,
  updateSession,
  updateSettings,
} from './db/database';
import { ensureSeedPolicies, initializeWorkspace, seedStarterProject } from './db/seed';
import {
  exportFullWorkspaceBackup,
  exportProjectAsZip,
  exportSingleFile,
  importLocalFilesIntoProject,
  importZipAsProject,
} from './services/archive';
import type {
  NavSection,
  NodeKind,
  PermissionMode,
  Project,
  ToastItem,
  WorkspaceNode,
} from './types/workspace';
import { AppShell } from './components/AppShell';
import { ToastHost } from './components/ToastHost';
import { DashboardView } from './views/DashboardView';
import { ProjectsView } from './views/ProjectsView';
import { EditorView } from './views/EditorView';
import { TerminalView } from './views/TerminalView';
import { AgentsView } from './views/AgentsView';
import { ToolsView } from './views/ToolsView';
import { SettingsView } from './views/SettingsView';

function WorkspaceSkeleton() {
  return (
    <div className="flex h-[100dvh] w-full flex-col bg-[#090B0E] text-[#E8EEF5]">
      <div className="h-14 border-b border-[#1F2630] bg-[#101318] px-5 flex items-center gap-3">
        <div className="h-6 w-6 rounded-md bg-[#1F2630] animate-pulse" />
        <div className="h-4 w-28 rounded bg-[#1F2630] animate-pulse" />
      </div>
      <div className="mx-auto w-full max-w-5xl p-6 space-y-6">
        <div className="h-7 w-56 rounded bg-[#161B22] animate-pulse" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl border border-[#1F2630] bg-[#101318] animate-pulse" />
          ))}
        </div>
        <div className="h-56 rounded-xl border border-[#1F2630] bg-[#101318] animate-pulse" />
      </div>
    </div>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [createProjectModalOpen, setCreateProjectModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const zipInputRef = useRef<HTMLInputElement | null>(null);

  const notify = useCallback(
    (message: string, tone: ToastItem['tone'] = 'info') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    let cancelled = false;
    initializeWorkspace()
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setInitError(
            err instanceof Error
              ? err.message
              : 'Could not initialize local IndexedDB storage in this browser.',
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const projectsRaw = useLiveQuery(() => db.projects.orderBy('updatedAt').reverse().toArray(), []);
  const allNodesRaw = useLiveQuery(() => db.nodes.toArray(), []);
  const settingsRecord = useLiveQuery(() => db.settings.get('default'), []);
  const sessionRecord = useLiveQuery(() => db.editorSession.get('default'), []);
  const toolPolicies = useLiveQuery(() => db.toolPolicies.toArray(), []) ?? [];
  const restoredSectionRef = useRef(false);

  const projects = projectsRaw ?? [];
  const allNodes = allNodesRaw ?? [];
  const settings = settingsRecord ?? DEFAULT_SETTINGS;
  const session = sessionRecord ?? DEFAULT_SESSION;
  const dataHydrated =
    projectsRaw !== undefined &&
    allNodesRaw !== undefined &&
    settingsRecord !== undefined &&
    sessionRecord !== undefined;

  // Restore last active section once after IndexedDB hydrates
  useEffect(() => {
    if (!ready || !sessionRecord || restoredSectionRef.current) return;
    restoredSectionRef.current = true;
    if (sessionRecord.lastSection) {
      setActiveSection(sessionRecord.lastSection);
    }
  }, [ready, sessionRecord]);

  const navigateTo = useCallback((section: NavSection) => {
    setActiveSection(section);
    void updateSession({ lastSection: section });
  }, []);

  const pickPreferredEntryFile = (nodes: WorkspaceNode[]): WorkspaceNode | undefined => {
    const files = nodes.filter((n) => n.kind === 'file');
    if (files.length === 0) return undefined;
    const priority = ['src/app.ts', 'src/index.ts', 'index.html', 'src/app.js', 'README.md'];
    for (const candidate of priority) {
      const match = files.find((f) => f.path.toLowerCase() === candidate.toLowerCase());
      if (match) return match;
    }
    return [...files].sort((a, b) => a.path.localeCompare(b.path))[0];
  };

  const activeProject = useMemo(() => {
    if (projects.length === 0) return null;
    if (session.activeProjectId) {
      const found = projects.find((p) => p.id === session.activeProjectId);
      if (found) return found;
    }
    return projects[0];
  }, [projects, session.activeProjectId]);

  const activeProjectNodes = useMemo(
    () => (activeProject ? allNodes.filter((n) => n.projectId === activeProject.id) : []),
    [allNodes, activeProject],
  );

  const totalFilesCount = useMemo(
    () => allNodes.filter((n) => n.kind === 'file').length,
    [allNodes],
  );

  // Project actions
  const handleOpenProject = useCallback(
    async (projectId: string) => {
      const nextProjectTabs = { ...(session.projectTabs ?? {}) };
      if (session.activeProjectId && session.activeProjectId !== projectId) {
        nextProjectTabs[session.activeProjectId] = {
          openTabIds: session.openTabIds,
          activeFileId: session.activeFileId,
        };
      }

      const projNodes = allNodes.filter((n) => n.projectId === projectId);
      const validIds = new Set(projNodes.filter((n) => n.kind === 'file').map((n) => n.id));
      const remembered = nextProjectTabs[projectId];
      const baseTabs =
        session.activeProjectId === projectId
          ? session.openTabIds
          : remembered?.openTabIds ?? [];
      const existingTabs = baseTabs.filter((id) => validIds.has(id));
      const entryFile = pickPreferredEntryFile(projNodes);
      const nextTabs = existingTabs.length > 0 ? existingTabs : entryFile ? [entryFile.id] : [];
      const candidateActive =
        session.activeProjectId === projectId
          ? session.activeFileId
          : remembered?.activeFileId ?? null;
      const nextActiveFile =
        candidateActive && nextTabs.includes(candidateActive)
          ? candidateActive
          : nextTabs[0] ?? null;

      nextProjectTabs[projectId] = { openTabIds: nextTabs, activeFileId: nextActiveFile };
      await updateSession({
        activeProjectId: projectId,
        openTabIds: nextTabs,
        activeFileId: nextActiveFile,
        lastSection: 'editor',
        projectTabs: nextProjectTabs,
      });
      setActiveSection('editor');
    },
    [allNodes, session.activeProjectId, session.openTabIds, session.activeFileId, session.projectTabs],
  );

  const handleOpenFile = useCallback(
    async (projectId: string, fileId: string) => {
      const nextProjectTabs = { ...(session.projectTabs ?? {}) };
      if (session.activeProjectId && session.activeProjectId !== projectId) {
        nextProjectTabs[session.activeProjectId] = {
          openTabIds: session.openTabIds,
          activeFileId: session.activeFileId,
        };
      }

      const projNodes = allNodes.filter((n) => n.projectId === projectId);
      const validIds = new Set(projNodes.filter((n) => n.kind === 'file').map((n) => n.id));
      const baseTabs =
        session.activeProjectId === projectId
          ? session.openTabIds
          : nextProjectTabs[projectId]?.openTabIds ?? [];
      const existingTabs = baseTabs.filter((id) => validIds.has(id));
      const nextTabs = existingTabs.includes(fileId) ? existingTabs : [...existingTabs, fileId];
      nextProjectTabs[projectId] = { openTabIds: nextTabs, activeFileId: fileId };

      await updateSession({
        activeProjectId: projectId,
        activeFileId: fileId,
        openTabIds: nextTabs,
        lastSection: 'editor',
        projectTabs: nextProjectTabs,
      });
      setActiveSection('editor');
    },
    [allNodes, session.activeProjectId, session.openTabIds, session.activeFileId, session.projectTabs],
  );

  const handleSelectFileInEditor = useCallback(
    async (fileId: string) => {
      const nextTabs = session.openTabIds.includes(fileId)
        ? session.openTabIds
        : [...session.openTabIds, fileId];
      const nextProjectTabs = { ...(session.projectTabs ?? {}) };
      if (activeProject) {
        nextProjectTabs[activeProject.id] = { openTabIds: nextTabs, activeFileId: fileId };
      }
      await updateSession({
        activeFileId: fileId,
        openTabIds: nextTabs,
        projectTabs: nextProjectTabs,
      });
    },
    [session.openTabIds, session.projectTabs, activeProject],
  );

  const handleCloseTab = useCallback(
    async (fileId: string) => {
      const idx = session.openTabIds.indexOf(fileId);
      const nextTabs = session.openTabIds.filter((id) => id !== fileId);
      let nextActive = session.activeFileId;
      if (session.activeFileId === fileId) {
        nextActive = nextTabs[Math.max(0, idx - 1)] ?? nextTabs[0] ?? null;
      }
      const nextProjectTabs = { ...(session.projectTabs ?? {}) };
      if (activeProject) {
        nextProjectTabs[activeProject.id] = { openTabIds: nextTabs, activeFileId: nextActive };
      }
      await updateSession({
        openTabIds: nextTabs,
        activeFileId: nextActive,
        projectTabs: nextProjectTabs,
      });
    },
    [session.openTabIds, session.activeFileId, session.projectTabs, activeProject],
  );

  const handleToggleFolder = useCallback(
    async (folderId: string) => {
      const exists = session.expandedFolderIds.includes(folderId);
      const next = exists
        ? session.expandedFolderIds.filter((id) => id !== folderId)
        : [...session.expandedFolderIds, folderId];
      await updateSession({ expandedFolderIds: next });
    },
    [session.expandedFolderIds],
  );

  const handleCreateProject = useCallback(
    async (params: { name: string; description: string; template: Project['template'] }) => {
      const created = await createProject(params);
      const createdNodes = await db.nodes.where('projectId').equals(created.id).toArray();
      const firstFile = pickPreferredEntryFile(createdNodes);
      const folderIds = createdNodes.filter((n) => n.kind === 'folder').map((n) => n.id);
      const nextTabs = firstFile ? [firstFile.id] : [];
      const nextProjectTabs = { ...(session.projectTabs ?? {}) };
      if (activeProject) {
        nextProjectTabs[activeProject.id] = {
          openTabIds: session.openTabIds,
          activeFileId: session.activeFileId,
        };
      }
      nextProjectTabs[created.id] = { openTabIds: nextTabs, activeFileId: firstFile?.id ?? null };
      await updateSession({
        activeProjectId: created.id,
        activeFileId: firstFile?.id ?? null,
        openTabIds: nextTabs,
        expandedFolderIds: folderIds,
        lastSection: 'editor',
        projectTabs: nextProjectTabs,
      });
      notify(`Created project "${created.name}".`, 'success');
      setActiveSection('editor');
    },
    [notify, session.projectTabs, session.openTabIds, session.activeFileId, activeProject],
  );

  const handleRenameProject = useCallback(
    async (projectId: string, name: string, description: string) => {
      await renameProject(projectId, name, description);
      notify('Project updated.', 'success');
    },
    [notify],
  );

  const handleDuplicateProject = useCallback(
    async (projectId: string) => {
      try {
        const copy = await duplicateProject(projectId);
        notify(`Duplicated as "${copy.name}".`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to duplicate project.', 'error');
      }
    },
    [notify],
  );

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      await deleteProject(projectId);
      notify('Project deleted from local storage.', 'info');
    },
    [notify],
  );

  const handleExportProjectZip = useCallback(
    async (project: Project) => {
      try {
        await exportProjectAsZip(project);
        notify(`Exported "${project.name}.zip".`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'ZIP export failed.', 'error');
      }
    },
    [notify],
  );

  const handleTriggerImportZip = useCallback(() => {
    zipInputRef.current?.click();
  }, []);

  const handleZipSelected = useCallback(
    async (file: File) => {
      try {
        const summary = await importZipAsProject(file);
        const nodes = await db.nodes.where('projectId').equals(summary.project.id).toArray();
        const firstFile = pickPreferredEntryFile(nodes);
        const folderIds = nodes.filter((n) => n.kind === 'folder').map((n) => n.id);
        const nextTabs = firstFile ? [firstFile.id] : [];
        const nextProjectTabs = { ...(session.projectTabs ?? {}) };
        if (activeProject) {
          nextProjectTabs[activeProject.id] = {
            openTabIds: session.openTabIds,
            activeFileId: session.activeFileId,
          };
        }
        nextProjectTabs[summary.project.id] = {
          openTabIds: nextTabs,
          activeFileId: firstFile?.id ?? null,
        };
        await updateSession({
          activeProjectId: summary.project.id,
          activeFileId: firstFile?.id ?? null,
          openTabIds: nextTabs,
          expandedFolderIds: folderIds.slice(0, 12),
          lastSection: 'editor',
          projectTabs: nextProjectTabs,
        });
        const skippedNote =
          summary.skippedEntries.length > 0
            ? ` (${summary.skippedEntries.length} skipped)`
            : '';
        notify(
          `Imported ${summary.filesImported} files into "${summary.project.name}"${skippedNote}.`,
          summary.skippedEntries.length > 0 ? 'warning' : 'success',
        );
        setActiveSection('editor');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to import ZIP archive.', 'error');
      }
    },
    [notify, session.projectTabs, session.openTabIds, session.activeFileId, activeProject],
  );

  // Node CRUD inside active project
  const handleCreateNode = useCallback(
    async (parentId: string | null, name: string, kind: NodeKind) => {
      if (!activeProject) return;
      const created = await createNode({
        projectId: activeProject.id,
        parentId,
        name,
        kind,
        content: '',
      });
      if (kind === 'file') {
        const nextTabs = session.openTabIds.includes(created.id)
          ? session.openTabIds
          : [...session.openTabIds, created.id];
        const nextProjectTabs = {
          ...(session.projectTabs ?? {}),
          [activeProject.id]: { openTabIds: nextTabs, activeFileId: created.id },
        };
        await updateSession({
          activeFileId: created.id,
          openTabIds: nextTabs,
          expandedFolderIds: parentId
            ? Array.from(new Set([...session.expandedFolderIds, parentId]))
            : session.expandedFolderIds,
          projectTabs: nextProjectTabs,
        });
      } else {
        await updateSession({
          expandedFolderIds: Array.from(
            new Set([
              ...session.expandedFolderIds,
              created.id,
              ...(parentId ? [parentId] : []),
            ]),
          ),
        });
      }
      notify(`Created ${kind} "${created.name}".`, 'success');
    },
    [activeProject, session.openTabIds, session.expandedFolderIds, notify],
  );

  const handleRenameNode = useCallback(
    async (nodeId: string, newName: string) => {
      const updated = await renameNode(nodeId, newName);
      notify(`Renamed to "${updated.name}".`, 'success');
    },
    [notify],
  );

  const handleMoveNode = useCallback(
    async (nodeId: string, newParentId: string | null) => {
      const updated = await moveNode(nodeId, newParentId);
      if (newParentId && !session.expandedFolderIds.includes(newParentId)) {
        await updateSession({
          expandedFolderIds: [...session.expandedFolderIds, newParentId],
        });
      }
      notify(`Moved "${updated.name}".`, 'success');
    },
    [session.expandedFolderIds, notify],
  );

  const handleDeleteNode = useCallback(
    async (nodeId: string) => {
      await deleteNode(nodeId);
      notify('Deleted from local project.', 'info');
    },
    [notify],
  );

  const handleSaveFileContent = useCallback(async (fileId: string, content: string) => {
    await saveFileContent(fileId, content);
  }, []);

  const handleImportFiles = useCallback(
    async (parentId: string | null, files: FileList) => {
      if (!activeProject) return;
      try {
        const res = await importLocalFilesIntoProject(activeProject.id, parentId, files);
        if (res.imported.length > 0) {
          const first = res.imported[0];
          const nextTabs = session.openTabIds.includes(first.id)
            ? session.openTabIds
            : [...session.openTabIds, first.id];
          await updateSession({
            activeFileId: first.id,
            openTabIds: nextTabs,
            expandedFolderIds: parentId
              ? Array.from(new Set([...session.expandedFolderIds, parentId]))
              : session.expandedFolderIds,
          });
        }
        if (res.skipped.length > 0) {
          notify(
            `Imported ${res.imported.length} file(s); skipped ${res.skipped.length}: ${res.skipped[0]}`,
            'warning',
          );
        } else {
          notify(`Imported ${res.imported.length} file(s).`, 'success');
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'File import failed.', 'error');
      }
    },
    [activeProject, session.openTabIds, session.expandedFolderIds, notify],
  );

  const handleExportFile = useCallback(
    (node: WorkspaceNode) => {
      exportSingleFile(node);
      notify(`Downloaded "${node.name}".`, 'success');
    },
    [notify],
  );

  const handleUpdateSettings = useCallback(
    async (patch: Partial<Omit<typeof DEFAULT_SETTINGS, 'id'>>) => {
      await updateSettings(patch);
    },
    [],
  );

  const handleSetPolicyMode = useCallback(
    async (policyId: string, mode: PermissionMode) => {
      await setToolPolicyMode(policyId, mode);
      notify(`Permission updated to "${mode}".`, 'success');
    },
    [notify],
  );

  const handleExportBackup = useCallback(async () => {
    try {
      await exportFullWorkspaceBackup();
      notify('Workspace JSON backup downloaded.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Backup export failed.', 'error');
    }
  }, [notify]);

  const handleRestoreStarter = useCallback(async () => {
    try {
      await seedStarterProject();
      notify('Starter project added to your workspace.', 'success');
      setActiveSection('editor');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add starter project.', 'error');
    }
  }, [notify]);

  const handleResetWorkspace = useCallback(async () => {
    await resetEntireWorkspace();
    await ensureSeedPolicies();
    notify('Local workspace cleared.', 'info');
    setActiveSection('dashboard');
  }, [notify]);

  const handleTriggerNewProject = useCallback(() => {
    setCreateProjectModalOpen(true);
    setActiveSection('projects');
  }, []);

  if (initError) {
    return (
      <div className="flex h-[100dvh] items-center justify-center bg-[#090B0E] p-6 text-[#E8EEF5]">
        <div className="max-w-md rounded-xl border border-[#EF4444]/40 bg-[#101318] p-6 space-y-3">
          <h1 className="font-display text-lg font-semibold text-[#E8EEF5]">
            Storage unavailable
          </h1>
          <p className="text-sm leading-relaxed text-[#B4BFCE]">{initError}</p>
          <p className="text-xs text-[#8A96A8]">
            Ensure private browsing restrictions are not blocking IndexedDB in Safari, then reload.
          </p>
        </div>
      </div>
    );
  }

  if (!ready || !dataHydrated) {
    return <WorkspaceSkeleton />;
  }

  return (
    <>
      <AppShell
        activeSection={activeSection}
        onNavigate={navigateTo}
        sidebarCollapsed={settings.sidebarCollapsed}
        onToggleSidebar={() => {
          void handleUpdateSettings({ sidebarCollapsed: !settings.sidebarCollapsed });
        }}
        activeProjectName={activeProject?.name ?? null}
      >
        {activeSection === 'dashboard' && (
          <DashboardView
            projects={projects}
            allNodes={allNodes}
            activeProjectId={activeProject?.id ?? null}
            onNavigate={navigateTo}
            onOpenProject={(id) => void handleOpenProject(id)}
            onOpenFile={(projId, fileId) => void handleOpenFile(projId, fileId)}
            onTriggerNewProject={handleTriggerNewProject}
            onTriggerImportZip={handleTriggerImportZip}
          />
        )}

        {activeSection === 'projects' && (
          <ProjectsView
            projects={projects}
            allNodes={allNodes}
            activeProjectId={activeProject?.id ?? null}
            confirmBeforeDelete={settings.confirmBeforeDelete}
            onOpenProject={(id) => void handleOpenProject(id)}
            onCreateProject={handleCreateProject}
            onRenameProject={handleRenameProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onExportZip={handleExportProjectZip}
            onTriggerImportZip={handleTriggerImportZip}
            createModalOpen={createProjectModalOpen}
            onSetCreateModalOpen={setCreateProjectModalOpen}
          />
        )}

        {activeSection === 'editor' && (
          <EditorView
            project={activeProject}
            projects={projects}
            nodes={activeProjectNodes}
            openTabIds={session.openTabIds}
            activeFileId={session.activeFileId}
            expandedFolderIds={session.expandedFolderIds}
            settings={settings}
            onSwitchProject={(id) => void handleOpenProject(id)}
            onSelectFile={(id) => void handleSelectFileInEditor(id)}
            onCloseTab={(id) => void handleCloseTab(id)}
            onToggleFolder={(id) => void handleToggleFolder(id)}
            onSaveFileContent={handleSaveFileContent}
            onCreateNode={handleCreateNode}
            onRenameNode={handleRenameNode}
            onMoveNode={handleMoveNode}
            onDeleteNode={handleDeleteNode}
            onImportFiles={handleImportFiles}
            onExportFile={handleExportFile}
            onExportProjectZip={handleExportProjectZip}
            onTriggerNewProject={handleTriggerNewProject}
            onNotify={notify}
          />
        )}

        {activeSection === 'terminal' && <TerminalView />}
        {activeSection === 'agents' && <AgentsView />}
        {activeSection === 'tools' && (
          <ToolsView policies={toolPolicies} onSetPolicyMode={handleSetPolicyMode} />
        )}
        {activeSection === 'settings' && (
          <SettingsView
            settings={settings}
            projectCount={projects.length}
            fileCount={totalFilesCount}
            onUpdateSettings={handleUpdateSettings}
            onExportBackup={handleExportBackup}
            onRestoreStarter={handleRestoreStarter}
            onResetWorkspace={handleResetWorkspace}
          />
        )}
      </AppShell>

      {/* Hidden global ZIP uploader reachable from Dashboard & Projects */}
      <input
        ref={zipInputRef}
        type="file"
        accept=".zip,application/zip"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleZipSelected(file);
          }
          e.target.value = '';
        }}
      />

      <ToastHost toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
