import { useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  FileCode2,
  FileJson,
  FileText,
  FilePlus2,
  FolderPlus,
  Upload,
  Pencil,
  Trash2,
  Download,
  FolderInput,
} from 'lucide-react';
import type { NodeKind, WorkspaceNode } from '../types/workspace';
import { formatBytes } from '../utils/language';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';

interface FileTreeProps {
  projectId: string;
  nodes: WorkspaceNode[];
  activeFileId: string | null;
  expandedFolderIds: string[];
  confirmBeforeDelete: boolean;
  onToggleFolder: (folderId: string) => void;
  onSelectFile: (fileId: string) => void;
  onCreateNode: (parentId: string | null, name: string, kind: NodeKind) => Promise<void>;
  onRenameNode: (nodeId: string, newName: string) => Promise<void>;
  onMoveNode: (nodeId: string, newParentId: string | null) => Promise<void>;
  onDeleteNode: (nodeId: string) => Promise<void>;
  onImportFiles: (parentId: string | null, files: FileList) => Promise<void>;
  onExportFile: (node: WorkspaceNode) => void;
}

function FileIcon({ node, expanded }: { node: WorkspaceNode; expanded: boolean }) {
  if (node.kind === 'folder') {
    return expanded ? (
      <FolderOpen className="h-4 w-4 shrink-0 text-[#22D3EE]" />
    ) : (
      <Folder className="h-4 w-4 shrink-0 text-[#8A96A8]" />
    );
  }
  switch (node.language) {
    case 'json':
      return <FileJson className="h-4 w-4 shrink-0 text-[#FBBF24]" />;
    case 'markdown':
    case 'plaintext':
      return <FileText className="h-4 w-4 shrink-0 text-[#B4BFCE]" />;
    default:
      return <FileCode2 className="h-4 w-4 shrink-0 text-[#67E8F9]" />;
  }
}

export function FileTree({
  nodes,
  activeFileId,
  expandedFolderIds,
  confirmBeforeDelete,
  onToggleFolder,
  onSelectFile,
  onCreateNode,
  onRenameNode,
  onMoveNode,
  onDeleteNode,
  onImportFiles,
  onExportFile,
}: FileTreeProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importTargetFolder, setImportTargetFolder] = useState<string | null>(null);
  const [createState, setCreateState] = useState<{ kind: NodeKind; parentId: string | null } | null>(null);
  const [renameTarget, setRenameTarget] = useState<WorkspaceNode | null>(null);
  const [moveTarget, setMoveTarget] = useState<WorkspaceNode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkspaceNode | null>(null);
  const [actionMenuNode, setActionMenuNode] = useState<WorkspaceNode | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [selectedMoveParent, setSelectedMoveParent] = useState<string>('__root__');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const expandedSet = useMemo(() => new Set(expandedFolderIds), [expandedFolderIds]);

  const childrenMap = useMemo(() => {
    const map = new Map<string, WorkspaceNode[]>();
    for (const node of nodes) {
      const key = node.parentId ?? '__root__';
      const list = map.get(key) ?? [];
      list.push(node);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
    }
    return map;
  }, [nodes]);

  const folderOptions = useMemo(() => {
    const folders = nodes.filter((n) => n.kind === 'folder');
    if (!moveTarget) return folders;
    return folders.filter(
      (f) => f.id !== moveTarget.id && !f.path.startsWith(`${moveTarget.path}/`),
    );
  }, [nodes, moveTarget]);

  const openCreateModal = (kind: NodeKind, parentId: string | null) => {
    setActionMenuNode(null);
    setNameInput('');
    setFormError(null);
    setCreateState({ kind, parentId });
  };

  const openRenameModal = (node: WorkspaceNode) => {
    setActionMenuNode(null);
    setNameInput(node.name);
    setFormError(null);
    setRenameTarget(node);
  };

  const openMoveModal = (node: WorkspaceNode) => {
    setActionMenuNode(null);
    setSelectedMoveParent(node.parentId ?? '__root__');
    setFormError(null);
    setMoveTarget(node);
  };

  const handleDeleteClick = (node: WorkspaceNode) => {
    setActionMenuNode(null);
    if (confirmBeforeDelete) {
      setDeleteTarget(node);
    } else {
      void onDeleteNode(node.id);
    }
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createState) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await onCreateNode(createState.parentId, nameInput, createState.kind);
      setCreateState(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create item.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await onRenameNode(renameTarget.id, nameInput);
      setRenameTarget(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not rename item.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitMove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTarget) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const nextParent = selectedMoveParent === '__root__' ? null : selectedMoveParent;
      await onMoveNode(moveTarget.id, nextParent);
      setMoveTarget(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not move item.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderBranch = (parentKey: string, depth: number) => {
    const items = childrenMap.get(parentKey) ?? [];
    return items.map((node) => {
      const isFolder = node.kind === 'folder';
      const isExpanded = isFolder && expandedSet.has(node.id);
      const isActive = !isFolder && node.id === activeFileId;

      return (
        <div key={node.id}>
          <div
            className={`group flex min-h-[40px] items-center gap-1 pr-1.5 rounded-lg transition-colors ${
              isActive
                ? 'bg-[#22D3EE]/12 text-[#22D3EE]'
                : 'text-[#B4BFCE] hover:bg-[#161B22] hover:text-[#E8EEF5]'
            }`}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
          >
            <button
              type="button"
              onClick={() => {
                if (isFolder) onToggleFolder(node.id);
                else onSelectFile(node.id);
              }}
              className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left text-[13px] cursor-pointer"
            >
              {isFolder ? (
                isExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8A96A8]" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#8A96A8]" />
                )
              ) : (
                <span className="w-3.5 shrink-0" />
              )}
              <FileIcon node={node} expanded={isExpanded} />
              <span className="truncate font-mono text-[12.5px]">{node.name}</span>
            </button>

            <button
              type="button"
              onClick={() => setActionMenuNode(node)}
              aria-label={`Actions for ${node.name}`}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[#8A96A8] opacity-80 hover:bg-[#1C222B] hover:text-[#E8EEF5] hover:opacity-100 cursor-pointer"
            >
              <span className="text-xs leading-none tracking-widest">···</span>
            </button>
          </div>

          {isFolder && isExpanded && <div>{renderBranch(node.id, depth + 1)}</div>}
        </div>
      );
    });
  };

  return (
    <div className="flex h-full flex-col bg-[#101318]">
      {/* Explorer Action Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-[#1F2630] px-3 py-2">
        <span className="text-xs font-medium text-[#8A96A8] truncate">Explorer</span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            title="New file"
            aria-label="New file"
            onClick={() => openCreateModal('file', null)}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#8A96A8] hover:bg-[#1C222B] hover:text-[#22D3EE] transition-colors cursor-pointer"
          >
            <FilePlus2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="New folder"
            aria-label="New folder"
            onClick={() => openCreateModal('folder', null)}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#8A96A8] hover:bg-[#1C222B] hover:text-[#22D3EE] transition-colors cursor-pointer"
          >
            <FolderPlus className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Import files"
            aria-label="Import files"
            onClick={() => {
              setImportTargetFolder(null);
              fileInputRef.current?.click();
            }}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#8A96A8] hover:bg-[#1C222B] hover:text-[#22D3EE] transition-colors cursor-pointer"
          >
            <Upload className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tree list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {nodes.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs text-[#8A96A8]">This project has no files yet.</p>
            <button
              type="button"
              onClick={() => openCreateModal('file', null)}
              className="mt-3 min-h-[38px] rounded-lg bg-[#22D3EE] px-3.5 py-1.5 text-xs font-semibold text-[#090B0E] hover:bg-[#06B6D4] cursor-pointer"
            >
              Create first file
            </button>
          </div>
        ) : (
          renderBranch('__root__', 0)
        )}
      </div>

      {/* Hidden native file uploader */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = e.target.files;
          if (files && files.length > 0) {
            void onImportFiles(importTargetFolder, files);
          }
          e.target.value = '';
        }}
      />

      {/* Node Action Sheet */}
      <Modal
        open={Boolean(actionMenuNode)}
        onClose={() => setActionMenuNode(null)}
        title={actionMenuNode?.name ?? 'Item actions'}
        subtitle={
          actionMenuNode
            ? actionMenuNode.kind === 'folder'
              ? `Folder · ${actionMenuNode.path}`
              : `${actionMenuNode.path} · ${formatBytes(actionMenuNode.sizeBytes)}`
            : undefined
        }
      >
        {actionMenuNode && (
          <div className="space-y-1">
            {actionMenuNode.kind === 'folder' && (
              <>
                <button
                  type="button"
                  onClick={() => openCreateModal('file', actionMenuNode.id)}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-[#E8EEF5] hover:bg-[#161B22] cursor-pointer"
                >
                  <FilePlus2 className="h-4 w-4 text-[#22D3EE]" />
                  <span>New file inside folder</span>
                </button>
                <button
                  type="button"
                  onClick={() => openCreateModal('folder', actionMenuNode.id)}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-[#E8EEF5] hover:bg-[#161B22] cursor-pointer"
                >
                  <FolderPlus className="h-4 w-4 text-[#22D3EE]" />
                  <span>New subfolder</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportTargetFolder(actionMenuNode.id);
                    setActionMenuNode(null);
                    fileInputRef.current?.click();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-[#E8EEF5] hover:bg-[#161B22] cursor-pointer"
                >
                  <Upload className="h-4 w-4 text-[#8A96A8]" />
                  <span>Import files into folder</span>
                </button>
              </>
            )}

            {actionMenuNode.kind === 'file' && (
              <button
                type="button"
                onClick={() => {
                  onExportFile(actionMenuNode);
                  setActionMenuNode(null);
                }}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-[#E8EEF5] hover:bg-[#161B22] cursor-pointer"
              >
                <Download className="h-4 w-4 text-[#8A96A8]" />
                <span>Download file</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => openRenameModal(actionMenuNode)}
              className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-[#E8EEF5] hover:bg-[#161B22] cursor-pointer"
            >
              <Pencil className="h-4 w-4 text-[#8A96A8]" />
              <span>Rename</span>
            </button>

            <button
              type="button"
              onClick={() => openMoveModal(actionMenuNode)}
              className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-[#E8EEF5] hover:bg-[#161B22] cursor-pointer"
            >
              <FolderInput className="h-4 w-4 text-[#8A96A8]" />
              <span>Move to folder</span>
            </button>

            <div className="my-1 h-px bg-[#1F2630]" />

            <button
              type="button"
              onClick={() => handleDeleteClick(actionMenuNode)}
              className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-[#FCA5A5] hover:bg-[#EF4444]/10 cursor-pointer"
            >
              <Trash2 className="h-4 w-4 text-[#EF4444]" />
              <span>Delete {actionMenuNode.kind}</span>
            </button>
          </div>
        )}
      </Modal>

      {/* Create File / Folder Modal */}
      <Modal
        open={Boolean(createState)}
        onClose={() => setCreateState(null)}
        title={createState?.kind === 'folder' ? 'New folder' : 'New file'}
        subtitle={
          createState?.parentId
            ? `Inside ${nodes.find((n) => n.id === createState.parentId)?.path ?? 'folder'}`
            : 'In project root'
        }
      >
        <form onSubmit={(e) => void handleSubmitCreate(e)} className="space-y-4">
          <div>
            <label htmlFor="node-name-input" className="block text-xs font-medium text-[#B4BFCE] mb-1.5">
              {createState?.kind === 'folder' ? 'Folder name' : 'File name (with extension)'}
            </label>
            <input
              id="node-name-input"
              type="text"
              autoFocus
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={createState?.kind === 'folder' ? 'components' : 'index.ts'}
              className="min-h-[44px] w-full rounded-lg border border-[#2C3543] bg-[#090B0E] px-3 py-2 font-mono text-base sm:text-sm text-[#E8EEF5] placeholder:text-[#5B6779] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>
          {formError && <p className="text-xs text-[#FCA5A5]">{formError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setCreateState(null)}
              className="min-h-[44px] rounded-lg border border-[#2C3543] bg-[#161B22] px-4 text-sm font-medium text-[#E8EEF5] hover:bg-[#1C222B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-[#22D3EE] px-4 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Rename Modal */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title={`Rename ${renameTarget?.kind ?? 'item'}`}
      >
        <form onSubmit={(e) => void handleSubmitRename(e)} className="space-y-4">
          <div>
            <label htmlFor="rename-node-input" className="block text-xs font-medium text-[#B4BFCE] mb-1.5">
              New name
            </label>
            <input
              id="rename-node-input"
              type="text"
              autoFocus
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#2C3543] bg-[#090B0E] px-3 py-2 font-mono text-base sm:text-sm text-[#E8EEF5] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>
          {formError && <p className="text-xs text-[#FCA5A5]">{formError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setRenameTarget(null)}
              className="min-h-[44px] rounded-lg border border-[#2C3543] bg-[#161B22] px-4 text-sm font-medium text-[#E8EEF5] hover:bg-[#1C222B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-[#22D3EE] px-4 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save name'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Move Modal */}
      <Modal
        open={Boolean(moveTarget)}
        onClose={() => setMoveTarget(null)}
        title={`Move "${moveTarget?.name ?? ''}"`}
      >
        <form onSubmit={(e) => void handleSubmitMove(e)} className="space-y-4">
          <div>
            <label htmlFor="move-parent-select" className="block text-xs font-medium text-[#B4BFCE] mb-1.5">
              Destination folder
            </label>
            <select
              id="move-parent-select"
              value={selectedMoveParent}
              onChange={(e) => setSelectedMoveParent(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#2C3543] bg-[#090B0E] px-3 py-2 font-mono text-base sm:text-sm text-[#E8EEF5] focus:border-[#22D3EE] focus:outline-none"
            >
              <option value="__root__">/ (Project root)</option>
              {folderOptions.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  /{folder.path}
                </option>
              ))}
            </select>
          </div>
          {formError && <p className="text-xs text-[#FCA5A5]">{formError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setMoveTarget(null)}
              className="min-h-[44px] rounded-lg border border-[#2C3543] bg-[#161B22] px-4 text-sm font-medium text-[#E8EEF5] hover:bg-[#1C222B] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-lg bg-[#22D3EE] px-4 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Moving...' : 'Move'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteNode(deleteTarget.id);
          }
        }}
        title={`Delete ${deleteTarget?.kind ?? 'item'}?`}
        description={
          deleteTarget?.kind === 'folder'
            ? `This permanently deletes "${deleteTarget.name}" and everything inside it from local IndexedDB storage.`
            : `This permanently deletes "${deleteTarget?.name}" from local IndexedDB storage.`
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
