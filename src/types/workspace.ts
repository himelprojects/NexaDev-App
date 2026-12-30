export type NavSection =
  | 'dashboard'
  | 'editor'
  | 'projects'
  | 'terminal'
  | 'agents'
  | 'tools'
  | 'settings';

export type NodeKind = 'file' | 'folder';

export type SupportedLanguage =
  | 'typescript'
  | 'javascript'
  | 'html'
  | 'css'
  | 'json'
  | 'markdown'
  | 'python'
  | 'plaintext';

export interface Project {
  id: string;
  name: string;
  description: string;
  template: 'blank' | 'starter' | 'web' | 'typescript';
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceNode {
  id: string;
  projectId: string;
  parentId: string | null;
  name: string;
  path: string;
  kind: NodeKind;
  content: string;
  language: SupportedLanguage;
  sizeBytes: number;
  createdAt: number;
  updatedAt: number;
}

export interface EditorSettings {
  id: 'default';
  fontSize: number;
  tabSize: number;
  wordWrap: boolean;
  lineNumbers: boolean;
  autoSaveMs: number;
  sidebarCollapsed: boolean;
  confirmBeforeDelete: boolean;
  starterSeeded: boolean;
}

export interface EditorSession {
  id: 'default';
  activeProjectId: string | null;
  activeFileId: string | null;
  openTabIds: string[];
  expandedFolderIds: string[];
  lastSection?: NavSection;
  projectTabs?: Record<string, { openTabIds: string[]; activeFileId: string | null }>;
}

export type PermissionMode = 'ask' | 'allow' | 'deny';

export interface ToolPermissionPolicy {
  id: string;
  capability: string;
  description: string;
  scope: 'local-files' | 'network' | 'terminal' | 'external-api' | 'git';
  mode: PermissionMode;
  updatedAt: number;
}

export interface StorageEstimate {
  usageBytes: number | null;
  quotaBytes: number | null;
  persisted: boolean | null;
}

export interface AIProviderSpec {
  id: string;
  name: string;
  vendor: string;
  protocol: string;
  envKeyName: string;
  status: 'unconfigured';
  capabilities: string[];
  requirements: string;
}

export interface SkillSpec {
  id: string;
  name: string;
  category: string;
  description: string;
  permissionScope: ToolPermissionPolicy['scope'];
  installed: boolean;
  requiresServer: boolean;
}

export interface VideoProviderSpec {
  id: string;
  name: string;
  modes: ('text-to-video' | 'image-to-video')[];
  envKeyName: string;
  status: 'not-connected';
  note: string;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}
