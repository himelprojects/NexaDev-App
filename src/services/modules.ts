import type { AIProviderSpec, SkillSpec, VideoProviderSpec } from '../types/workspace';

/**
 * Modular integration registries.
 * Strictly zero secrets, zero fake live connections, zero fabricated API outputs.
 */
export const AI_PROVIDER_SPECS: AIProviderSpec[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    vendor: 'Google',
    protocol: 'Server-side Interactions API proxy (/api/ai/*)',
    envKeyName: 'GEMINI_API_KEY',
    status: 'unconfigured',
    capabilities: ['Streaming chat', 'Code generation', 'File diff proposals', 'Debugging'],
    requirements: 'Requires a backend proxy route and server-side GEMINI_API_KEY secret.',
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    vendor: 'OpenCode Runtime',
    protocol: 'Remote agent server over HTTPS / SSE',
    envKeyName: 'OPENCODE_API_URL',
    status: 'unconfigured',
    capabilities: ['Project-aware edits', 'Task execution plans', 'Tool approval gates'],
    requirements: 'Requires a self-hosted or remote OpenCode server endpoint.',
  },
  {
    id: 'claude',
    name: 'Claude',
    vendor: 'Anthropic',
    protocol: 'Server-side proxy route (/api/ai/*)',
    envKeyName: 'ANTHROPIC_API_KEY',
    status: 'unconfigured',
    capabilities: ['Long-context code review', 'Refactoring proposals', 'Explanation'],
    requirements: 'Requires a backend proxy route with ANTHROPIC_API_KEY stored server-side.',
  },
  {
    id: 'codex',
    name: 'OpenAI Codex',
    vendor: 'OpenAI',
    protocol: 'Server-side proxy route (/api/ai/*)',
    envKeyName: 'OPENAI_API_KEY',
    status: 'unconfigured',
    capabilities: ['Patch generation', 'Test scaffolding', 'Code translation'],
    requirements: 'Requires a backend proxy route with OPENAI_API_KEY stored server-side.',
  },
  {
    id: 'compatible',
    name: 'Compatible Third-Party API',
    vendor: 'Custom Provider',
    protocol: 'OpenAI-compatible REST / SSE proxy',
    envKeyName: 'CUSTOM_AI_BASE_URL / CUSTOM_AI_KEY',
    status: 'unconfigured',
    capabilities: ['Configurable model IDs', 'Custom self-hosted endpoints'],
    requirements: 'Must route through a server proxy so API keys are never stored in Safari.',
  },
];

export const SKILL_CATALOG: SkillSpec[] = [
  {
    id: 'skill_workspace_read',
    name: 'Workspace Context Reader',
    category: 'Local Context',
    description: 'Reads selected files from IndexedDB to supply bounded context to future AI agents.',
    permissionScope: 'local-files',
    installed: false,
    requiresServer: false,
  },
  {
    id: 'skill_diff_preview',
    name: 'Patch & Diff Reviewer',
    category: 'Code Safety',
    description: 'Displays structured side-by-side diffs before any proposed edit touches local storage.',
    permissionScope: 'local-files',
    installed: false,
    requiresServer: false,
  },
  {
    id: 'skill_github_sync',
    name: 'GitHub Repository Bridge',
    category: 'Version Control',
    description: 'Connects branch browsing, pulls, and commits through a server-managed OAuth session.',
    permissionScope: 'git',
    installed: false,
    requiresServer: true,
  },
  {
    id: 'skill_mcp_client',
    name: 'MCP Tool Registry Client',
    category: 'Extensibility',
    description: 'Discovers external Model Context Protocol servers with explicit per-tool permissions.',
    permissionScope: 'network',
    installed: false,
    requiresServer: true,
  },
];

export const VIDEO_PROVIDER_SPECS: VideoProviderSpec[] = [
  {
    id: 'veo_server',
    name: 'Veo / Gemini Video API',
    modes: ['text-to-video', 'image-to-video'],
    envKeyName: 'GEMINI_API_KEY',
    status: 'not-connected',
    note: 'Requires server-side job polling and temporary media storage before previews can run.',
  },
  {
    id: 'custom_video',
    name: 'External Video API Adapter',
    modes: ['text-to-video', 'image-to-video'],
    envKeyName: 'VIDEO_API_KEY',
    status: 'not-connected',
    note: 'Modular job interface prepared for external video providers; no local generation exists in browser.',
  },
];

export const GITHUB_CAPABILITIES = [
  { name: 'Repository browsing', detail: 'List accessible repos and inspect file trees remotely.' },
  { name: 'Repository import', detail: 'Clone snapshots directly into local IndexedDB projects.' },
  { name: 'File synchronization', detail: 'Compare local edits against remote commit hashes.' },
  { name: 'Commit, push & pull', detail: 'Review diffs and push through server-side OAuth tokens.' },
  { name: 'Branch management', detail: 'Switch, create, and compare feature branches safely.' },
  { name: 'Change history', detail: 'Inspect commit logs without leaving iPhone Safari.' },
];

export const TERMINAL_BOUNDARIES = [
  {
    mode: 'Local Browser Mode (Planned)',
    badge: 'Browser sandbox',
    capabilities: [
      'Inspect IndexedDB project tree (ls, tree, cat, pwd)',
      'Search local text files safely inside the active project',
      'Create/remove files inside virtual workspace with validation',
      'Command history persisted per session',
    ],
    limitation: 'Does NOT execute bash, node, python, npm, or git natively in iOS Safari.',
  },
  {
    mode: 'Remote Linux Runtime (Planned)',
    badge: 'Requires server',
    capabilities: [
      'Authenticated WebSocket session to your own Linux container or VPS',
      'Full interactive PTY rendered via xterm.js with touch keyboard bar',
      'Streaming stdout/stderr output with auto-reconnect',
      'Short-lived session tokens managed strictly on the server',
    ],
    limitation: 'Not connected in Milestone 1. Requires external SSH/WebSocket host infrastructure.',
  },
];
