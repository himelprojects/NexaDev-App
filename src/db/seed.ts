import { db, createId, DEFAULT_SETTINGS, DEFAULT_SESSION } from './database';
import type { Project, ToolPermissionPolicy, WorkspaceNode } from '../types/workspace';
import { byteLengthUtf8 } from '../utils/path';
import { detectLanguage } from '../utils/language';

const DEFAULT_POLICIES: Omit<ToolPermissionPolicy, 'updatedAt'>[] = [
  {
    id: 'policy_read_workspace',
    capability: 'Read local project files',
    description: 'Allow future AI agents to inspect files inside the currently open IndexedDB project.',
    scope: 'local-files',
    mode: 'allow',
  },
  {
    id: 'policy_write_workspace',
    capability: 'Modify or delete local files',
    description: 'Require review before any agent applies edits, renames, or deletes workspace files.',
    scope: 'local-files',
    mode: 'ask',
  },
  {
    id: 'policy_terminal_exec',
    capability: 'Execute terminal commands',
    description: 'Gate future local command runners or remote Linux WebSocket execution.',
    scope: 'terminal',
    mode: 'ask',
  },
  {
    id: 'policy_git_push',
    capability: 'Commit and push to GitHub',
    description: 'Require explicit confirmation before writing commits or pushing branches remotely.',
    scope: 'git',
    mode: 'ask',
  },
  {
    id: 'policy_external_api',
    capability: 'Call external AI & video APIs',
    description: 'Confirm before sending project snippets to external cloud APIs or starting media jobs.',
    scope: 'external-api',
    mode: 'ask',
  },
  {
    id: 'policy_network_fetch',
    capability: 'Outbound network requests from tools',
    description: 'Block or prompt before MCP tools contact external domains.',
    scope: 'network',
    mode: 'deny',
  },
];

export async function ensureSeedPolicies(): Promise<void> {
  const count = await db.toolPolicies.count();
  if (count > 0) return;
  const now = Date.now();
  await db.toolPolicies.bulkPut(DEFAULT_POLICIES.map((p) => ({ ...p, updatedAt: now })));
}

export async function seedStarterProject(): Promise<{ project: Project; entryFileId: string }> {
  const existingNames = new Set((await db.projects.toArray()).map((p) => p.name));
  let starterName = 'nexadev-starter';
  let suffix = 2;
  while (existingNames.has(starterName)) {
    starterName = `nexadev-starter-${suffix}`;
    suffix += 1;
  }

  const now = Date.now();
  const project: Project = {
    id: createId('proj'),
    name: starterName,
    description: 'Editable sample TypeScript & web workspace stored locally in IndexedDB.',
    template: 'starter',
    createdAt: now,
    updatedAt: now,
  };

  const makeFolder = (parentId: string | null, name: string, path: string): WorkspaceNode => ({
    id: createId('dir'),
    projectId: project.id,
    parentId,
    name,
    path,
    kind: 'folder',
    content: '',
    language: 'plaintext',
    sizeBytes: 0,
    createdAt: now,
    updatedAt: now,
  });

  const makeFile = (
    parentId: string | null,
    name: string,
    path: string,
    content: string,
  ): WorkspaceNode => ({
    id: createId('file'),
    projectId: project.id,
    parentId,
    name,
    path,
    kind: 'file',
    content,
    language: detectLanguage(name),
    sizeBytes: byteLengthUtf8(content),
    createdAt: now,
    updatedAt: now,
  });

  const srcDir = makeFolder(null, 'src', 'src');
  const utilsDir = makeFolder(srcDir.id, 'utils', 'src/utils');
  const docsDir = makeFolder(null, 'docs', 'docs');

  const appFile = makeFile(
    srcDir.id,
    'app.ts',
    'src/app.ts',
    `import { formatDuration, groupByStatus } from './utils/metrics';

export interface BuildTask {
  id: string;
  title: string;
  status: 'queued' | 'active' | 'done';
  durationSec: number;
}

const sampleTasks: BuildTask[] = [
  { id: 't-1', title: 'Initialize local workspace', status: 'done', durationSec: 18 },
  { id: 't-2', title: 'Edit code on iPhone Safari', status: 'active', durationSec: 42 },
  { id: 't-3', title: 'Export ZIP snapshot', status: 'queued', durationSec: 12 },
];

export function renderSummary(tasks: BuildTask[] = sampleTasks): string {
  const grouped = groupByStatus(tasks);
  const totalSec = tasks.reduce((sum, item) => sum + item.durationSec, 0);

  return [
    \`Tasks tracked: \${tasks.length}\`,
    \`Completed: \${grouped.done.length}\`,
    \`Total duration: \${formatDuration(totalSec)}\`,
  ].join('\\n');
}

// Try editing this file and refreshing Safari — changes persist in IndexedDB.
console.log(renderSummary());
`,
  );

  const metricsFile = makeFile(
    utilsDir.id,
    'metrics.ts',
    'src/utils/metrics.ts',
    `export type TaskStatus = 'queued' | 'active' | 'done';

export interface HasStatus {
  status: TaskStatus;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return mins > 0 ? \`\${mins}m \${rem}s\` : \`\${rem}s\`;
}

export function groupByStatus<T extends HasStatus>(items: T[]): Record<TaskStatus, T[]> {
  return items.reduce<Record<TaskStatus, T[]>>(
    (acc, item) => {
      acc[item.status].push(item);
      return acc;
    },
    { queued: [], active: [], done: [] },
  );
}
`,
  );

  const indexHtml = makeFile(
    null,
    'index.html',
    'index.html',
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>NexaDev Starter</title>
    <link rel="stylesheet" href="src/styles.css" />
  </head>
  <body>
    <main class="shell">
      <h1>NexaDev Local Starter</h1>
      <p>Stored safely in IndexedDB. Works offline on iOS Safari.</p>
    </main>
  </body>
</html>
`,
  );

  const stylesCss = makeFile(
    srcDir.id,
    'styles.css',
    'src/styles.css',
    `:root {
  color-scheme: dark;
  --canvas: #090b0e;
  --text: #e8eef5;
  --accent: #22d3ee;
}

body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, sans-serif;
  background: var(--canvas);
  color: var(--text);
}

.shell {
  max-width: 640px;
  margin: 0 auto;
  padding: 2rem 1.25rem;
}

h1 {
  color: var(--accent);
}
`,
  );

  const pkgJson = makeFile(
    null,
    'package.json',
    'package.json',
    JSON.stringify(
      {
        name: 'nexadev-starter',
        private: true,
        version: '1.0.0',
        type: 'module',
        scripts: {
          dev: 'vite',
          build: 'vite build',
        },
      },
      null,
      2,
    ) + '\n',
  );

  const readmeFile = makeFile(
    docsDir.id,
    'notes.md',
    'docs/notes.md',
    `# Workspace Notes

This starter project lives entirely in your browser's **IndexedDB** storage.

## What to test first
1. Edit \`src/app.ts\` and watch auto-save switch from **Saving...** to **Saved**.
2. Refresh the page — your open tabs and edits return immediately.
3. Open **Projects** and export this folder tree as a **.zip** archive.
4. Create your own files, nested folders, or import files from the iOS Files app.
`,
  );

  const allNodes = [srcDir, utilsDir, docsDir, appFile, metricsFile, indexHtml, stylesCss, pkgJson, readmeFile];

  await db.transaction('rw', db.projects, db.nodes, db.editorSession, db.settings, async () => {
    await db.projects.add(project);
    await db.nodes.bulkAdd(allNodes);
    await db.editorSession.put({
      ...DEFAULT_SESSION,
      activeProjectId: project.id,
      activeFileId: appFile.id,
      openTabIds: [appFile.id, pkgJson.id, readmeFile.id],
      expandedFolderIds: [srcDir.id, utilsDir.id, docsDir.id],
    });
    const currentSettings = (await db.settings.get('default')) ?? DEFAULT_SETTINGS;
    await db.settings.put({ ...currentSettings, starterSeeded: true });
  });

  return { project, entryFileId: appFile.id };
}

export async function initializeWorkspace(): Promise<void> {
  await ensureSeedPolicies();
  const settings = await db.settings.get('default');
  const projectCount = await db.projects.count();

  if (!settings?.starterSeeded && projectCount === 0) {
    await seedStarterProject();
  } else if (!settings) {
    await db.settings.put({ ...DEFAULT_SETTINGS, starterSeeded: true });
  }
}
