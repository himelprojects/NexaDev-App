import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderTree,
  Search,
  Wand2,
  Save,
  Download,
  X,
  FileCode2,
  Check,
  Loader2,
  AlertCircle,
  Plus,
} from 'lucide-react';
import type {
  EditorSettings,
  NodeKind,
  Project,
  WorkspaceNode,
} from '../types/workspace';
import { CodeMirrorEditor, type CodeMirrorEditorHandle } from '../components/CodeMirrorEditor';
import { FileTree } from '../components/FileTree';
import { formatCode, formatLanguageLabel } from '../utils/language';

interface EditorViewProps {
  project: Project | null;
  projects: Project[];
  nodes: WorkspaceNode[];
  openTabIds: string[];
  activeFileId: string | null;
  expandedFolderIds: string[];
  settings: EditorSettings;
  onSwitchProject: (projectId: string) => void;
  onSelectFile: (fileId: string) => void;
  onCloseTab: (fileId: string) => void;
  onToggleFolder: (folderId: string) => void;
  onSaveFileContent: (fileId: string, content: string) => Promise<void>;
  onCreateNode: (parentId: string | null, name: string, kind: NodeKind) => Promise<void>;
  onRenameNode: (nodeId: string, newName: string) => Promise<void>;
  onMoveNode: (nodeId: string, newParentId: string | null) => Promise<void>;
  onDeleteNode: (nodeId: string) => Promise<void>;
  onImportFiles: (parentId: string | null, files: FileList) => Promise<void>;
  onExportFile: (node: WorkspaceNode) => void;
  onExportProjectZip: (project: Project) => Promise<void>;
  onTriggerNewProject: () => void;
  onNotify: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

type SaveState = 'saved' | 'dirty' | 'saving' | 'error';

export function EditorView({
  project,
  projects,
  nodes,
  openTabIds,
  activeFileId,
  expandedFolderIds,
  settings,
  onSwitchProject,
  onSelectFile,
  onCloseTab,
  onToggleFolder,
  onSaveFileContent,
  onCreateNode,
  onRenameNode,
  onMoveNode,
  onDeleteNode,
  onImportFiles,
  onExportFile,
  onExportProjectZip,
  onTriggerNewProject,
  onNotify,
}: EditorViewProps) {
  const editorRef = useRef<CodeMirrorEditorHandle | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saveStates, setSaveStates] = useState<Record<string, SaveState>>({});
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const fileMap = useMemo(() => {
    const map = new Map<string, WorkspaceNode>();
    for (const node of nodes) {
      if (node.kind === 'file') map.set(node.id, node);
    }
    return map;
  }, [nodes]);

  const openTabs = useMemo(
    () => openTabIds.map((id) => fileMap.get(id)).filter((n): n is WorkspaceNode => Boolean(n)),
    [openTabIds, fileMap],
  );

  const activeFile = activeFileId ? fileMap.get(activeFileId) ?? null : null;
  const activeValue = activeFile
    ? drafts[activeFile.id] !== undefined
      ? drafts[activeFile.id]
      : activeFile.content
    : '';
  const activeSaveState: SaveState = activeFile ? saveStates[activeFile.id] ?? 'saved' : 'saved';

  const draftsRef = useRef<Record<string, string>>({});
  const fileMapRef = useRef<Map<string, WorkspaceNode>>(fileMap);
  const saveFnRef = useRef(onSaveFileContent);
  draftsRef.current = drafts;
  fileMapRef.current = fileMap;
  saveFnRef.current = onSaveFileContent;

  const flushSave = useCallback(
    async (fileId: string, content: string) => {
      if (timersRef.current[fileId]) {
        clearTimeout(timersRef.current[fileId]);
        delete timersRef.current[fileId];
      }
      if (!fileMapRef.current.has(fileId)) {
        return;
      }
      setSaveStates((prev) => ({ ...prev, [fileId]: 'saving' }));
      try {
        await saveFnRef.current(fileId, content);
        setSaveStates((prev) => ({ ...prev, [fileId]: 'saved' }));
      } catch (err) {
        setSaveStates((prev) => ({ ...prev, [fileId]: 'error' }));
        onNotify(err instanceof Error ? err.message : 'Failed to save file.', 'error');
      }
    },
    [onNotify],
  );

  // Flush all dirty pending drafts immediately (used on unmount, visibilitychange, pagehide, beforeunload)
  const flushAllPending = useCallback(() => {
    const timers = timersRef.current;
    for (const [fileId, timer] of Object.entries(timers)) {
      clearTimeout(timer);
      delete timers[fileId];
      const latest = draftsRef.current[fileId];
      if (latest !== undefined && fileMapRef.current.has(fileId)) {
        void saveFnRef.current(fileId, latest);
      }
    }
  }, []);

  useEffect(() => {
    const handleHide = () => {
      if (document.visibilityState === 'hidden') {
        flushAllPending();
      }
    };
    window.addEventListener('pagehide', flushAllPending);
    window.addEventListener('beforeunload', flushAllPending);
    document.addEventListener('visibilitychange', handleHide);

    return () => {
      window.removeEventListener('pagehide', flushAllPending);
      window.removeEventListener('beforeunload', flushAllPending);
      document.removeEventListener('visibilitychange', handleHide);
      flushAllPending();
    };
  }, [flushAllPending]);

  // Clear stale timers/drafts when a file is deleted, and prune saved drafts only after useLiveQuery delivers the matching content
  useEffect(() => {
    setDrafts((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const id of Object.keys(next)) {
        const liveNode = fileMap.get(id);
        if (!liveNode) {
          if (timersRef.current[id]) {
            clearTimeout(timersRef.current[id]);
            delete timersRef.current[id];
          }
          delete next[id];
          changed = true;
        } else if (saveStates[id] === 'saved' && liveNode.content === next[id]) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [fileMap, saveStates]);

  const handleEditorChange = useCallback(
    (nextValue: string) => {
      if (!activeFile) return;
      const fileId = activeFile.id;
      draftsRef.current = { ...draftsRef.current, [fileId]: nextValue };
      setDrafts((prev) => ({ ...prev, [fileId]: nextValue }));
      setSaveStates((prev) => ({ ...prev, [fileId]: 'dirty' }));

      if (timersRef.current[fileId]) {
        clearTimeout(timersRef.current[fileId]);
      }

      if (settings.autoSaveMs > 0) {
        timersRef.current[fileId] = setTimeout(() => {
          void flushSave(fileId, nextValue);
        }, settings.autoSaveMs);
      }
    },
    [activeFile, settings.autoSaveMs, flushSave],
  );

  const handleManualSave = useCallback(() => {
    if (!activeFile) return;
    const contentToSave = draftsRef.current[activeFile.id] ?? activeFile.content;
    void flushSave(activeFile.id, contentToSave);
  }, [activeFile, flushSave]);

  const handleFormat = useCallback(() => {
    if (!activeFile) return;
    const currentText = draftsRef.current[activeFile.id] ?? activeFile.content;
    const result = formatCode(currentText, activeFile.language, settings.tabSize);
    if (result.error) {
      onNotify(`Format failed: ${result.error}`, 'error');
      return;
    }
    if (result.changed) {
      handleEditorChange(result.content);
      onNotify(result.message, 'success');
    } else {
      onNotify(result.message, 'info');
    }
  }, [activeFile, settings.tabSize, handleEditorChange, onNotify]);

  const handleSelectFileFromTree = (fileId: string) => {
    onSelectFile(fileId);
    setDrawerOpen(false);
  };

  const handleSwitchProjectWithFlush = (nextProjectId: string) => {
    flushAllPending();
    onSwitchProject(nextProjectId);
  };

  const handleCloseTabWithFlush = (fileId: string) => {
    if (timersRef.current[fileId] && draftsRef.current[fileId] !== undefined) {
      clearTimeout(timersRef.current[fileId]);
      delete timersRef.current[fileId];
      void saveFnRef.current(fileId, draftsRef.current[fileId]);
    }
    onCloseTab(fileId);
  };

  if (!project) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="max-w-sm rounded-xl border border-[#1F2630] bg-[#101318] p-6 text-center space-y-4">
          <FileCode2 className="mx-auto h-8 w-8 text-[#22D3EE]" />
          <div>
            <h2 className="font-display text-base font-semibold text-[#E8EEF5]">
              No project open
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#8A96A8]">
              Create a local project or select an existing one to start editing with CodeMirror 6.
            </p>
          </div>
          <button
            type="button"
            onClick={onTriggerNewProject}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#22D3EE] px-4 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create project</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      {/* Desktop persistent File Explorer */}
      <aside className="hidden md:flex md:w-[252px] md:shrink-0 md:flex-col border-r border-[#1F2630] bg-[#101318]">
        <div className="border-b border-[#1F2630] p-2.5">
          <label htmlFor="desktop-project-switch" className="sr-only">
            Switch active project
          </label>
          <select
            id="desktop-project-switch"
            value={project.id}
            onChange={(e) => handleSwitchProjectWithFlush(e.target.value)}
            className="min-h-[36px] w-full rounded-lg border border-[#2C3543] bg-[#090B0E] px-2.5 text-xs font-medium text-[#E8EEF5] focus:border-[#22D3EE] focus:outline-none"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-h-0 flex-1">
          <FileTree
            projectId={project.id}
            nodes={nodes}
            activeFileId={activeFileId}
            expandedFolderIds={expandedFolderIds}
            confirmBeforeDelete={settings.confirmBeforeDelete}
            onToggleFolder={onToggleFolder}
            onSelectFile={handleSelectFileFromTree}
            onCreateNode={onCreateNode}
            onRenameNode={onRenameNode}
            onMoveNode={onMoveNode}
            onDeleteNode={onDeleteNode}
            onImportFiles={onImportFiles}
            onExportFile={onExportFile}
          />
        </div>
      </aside>

      {/* Mobile slide-over File Explorer Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Project files"
        >
          <div className="relative z-10 flex h-full w-[82vw] max-w-[300px] flex-col border-r border-[#1F2630] bg-[#101318] pt-safe pb-safe shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-[#1F2630] px-3 py-2.5">
              <select
                aria-label="Switch active project"
                value={project.id}
                onChange={(e) => handleSwitchProjectWithFlush(e.target.value)}
                className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-[#2C3543] bg-[#090B0E] px-2.5 text-base sm:text-xs font-medium text-[#E8EEF5] focus:border-[#22D3EE] focus:outline-none"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close file explorer"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#8A96A8] hover:bg-[#1C222B] hover:text-[#E8EEF5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <FileTree
                projectId={project.id}
                nodes={nodes}
                activeFileId={activeFileId}
                expandedFolderIds={expandedFolderIds}
                confirmBeforeDelete={settings.confirmBeforeDelete}
                onToggleFolder={onToggleFolder}
                onSelectFile={handleSelectFileFromTree}
                onCreateNode={onCreateNode}
                onRenameNode={onRenameNode}
                onMoveNode={onMoveNode}
                onDeleteNode={onDeleteNode}
                onImportFiles={onImportFiles}
                onExportFile={onExportFile}
              />
            </div>
          </div>
          <button
            type="button"
            aria-label="Close drawer backdrop"
            onClick={() => setDrawerOpen(false)}
            className="flex-1 bg-black/65 backdrop-blur-[1px] cursor-default"
          />
        </div>
      )}

      {/* Right side: Editor toolbar, tabs, CodeMirror canvas */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#090B0E]">
        {/* Compact action toolbar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1F2630] bg-[#101318] px-2.5 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open file explorer"
              className="md:hidden inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2C3543] bg-[#161B22] px-2.5 text-xs font-medium text-[#E8EEF5] hover:border-[#22D3EE]/50 cursor-pointer shrink-0"
            >
              <FolderTree className="h-3.5 w-3.5 text-[#22D3EE]" />
              <span>Files</span>
            </button>

            {activeFile && (
              <div className="hidden sm:flex min-w-0 items-center gap-2 text-xs text-[#8A96A8] pl-1">
                <span className="truncate font-mono">{activeFile.path}</span>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{formatLanguageLabel(activeFile.language)}</span>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {activeFile && (
              <>
                <span
                  aria-live="polite"
                  className="mr-1 inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap"
                >
                  {activeSaveState === 'saving' && (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin text-[#22D3EE]" />
                      <span className="text-[#8A96A8] hidden sm:inline">Saving</span>
                    </>
                  )}
                  {activeSaveState === 'saved' && (
                    <>
                      <Check className="h-3 w-3 text-[#22C55E]" />
                      <span className="text-[#8A96A8] hidden sm:inline">Saved</span>
                    </>
                  )}
                  {activeSaveState === 'dirty' && (
                    <span className="text-[#F59E0B]">Unsaved</span>
                  )}
                  {activeSaveState === 'error' && (
                    <>
                      <AlertCircle className="h-3 w-3 text-[#EF4444]" />
                      <span className="text-[#FCA5A5]">Error</span>
                    </>
                  )}
                </span>

                <button
                  type="button"
                  title="Search and replace"
                  aria-label="Search and replace"
                  onClick={() => editorRef.current?.openSearch()}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#B4BFCE] hover:bg-[#1C222B] hover:text-[#22D3EE] transition-colors cursor-pointer"
                >
                  <Search className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Format document"
                  aria-label="Format document"
                  onClick={handleFormat}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#B4BFCE] hover:bg-[#1C222B] hover:text-[#22D3EE] transition-colors cursor-pointer"
                >
                  <Wand2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Save now"
                  aria-label="Save file now"
                  onClick={handleManualSave}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#B4BFCE] hover:bg-[#1C222B] hover:text-[#22D3EE] transition-colors cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                </button>
              </>
            )}

            <button
              type="button"
              title="Export project ZIP"
              aria-label="Export project ZIP"
              onClick={() => void onExportProjectZip(project)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#B4BFCE] hover:bg-[#1C222B] hover:text-[#22D3EE] transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Multi-file tab bar */}
        {openTabs.length > 0 && (
          <div className="flex shrink-0 items-center overflow-x-auto no-scrollbar border-b border-[#1F2630] bg-[#0D1014]">
            {openTabs.map((tab) => {
              const isActive = tab.id === activeFileId;
              const tabState = saveStates[tab.id];
              const isUnsaved = tabState === 'dirty' || tabState === 'saving';
              return (
                <div
                  key={tab.id}
                  className={`flex h-10 shrink-0 items-center border-r border-[#1F2630] transition-colors ${
                    isActive
                      ? 'bg-[#090B0E] text-[#E8EEF5] shadow-[inset_0_2px_0_#22D3EE]'
                      : 'bg-[#0D1014] text-[#8A96A8] hover:bg-[#13171E] hover:text-[#E8EEF5]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectFile(tab.id)}
                    className="flex h-full items-center gap-1.5 pl-3 pr-2 font-mono text-xs whitespace-nowrap cursor-pointer"
                  >
                    <span>{tab.name}</span>
                    {isUnsaved && (
                      <span
                        title="Unsaved changes"
                        className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={`Close ${tab.name}`}
                    onClick={() => handleCloseTabWithFlush(tab.id)}
                    className="flex h-7 w-7 mr-1 items-center justify-center rounded hover:bg-[#1C222B] text-[#8A96A8] hover:text-[#E8EEF5] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* CodeMirror 6 editing surface */}
        <div className="min-h-0 flex-1 overflow-hidden">
          {activeFile ? (
            <CodeMirrorEditor
              ref={editorRef}
              fileId={activeFile.id}
              openFileIds={openTabIds}
              value={activeValue}
              language={activeFile.language}
              settings={settings}
              onChange={handleEditorChange}
              onSaveRequest={handleManualSave}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <FileCode2 className="h-8 w-8 text-[#5B6779]" />
              <p className="mt-3 text-sm font-medium text-[#E8EEF5]">Select a file to edit</p>
              <p className="mt-1 max-w-xs text-xs text-[#8A96A8]">
                Open the file explorer to choose an existing file or create a new one inside{' '}
                <span className="font-mono text-[#B4BFCE]">{project.name}</span>.
              </p>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="md:hidden mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#22D3EE] px-4 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] cursor-pointer"
              >
                <FolderTree className="h-4 w-4" />
                <span>Browse files</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
