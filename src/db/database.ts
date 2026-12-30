import Dexie, { type Table } from 'dexie';
import type {
  EditorSession,
  EditorSettings,
  NodeKind,
  PermissionMode,
  Project,
  StorageEstimate,
  ToolPermissionPolicy,
  WorkspaceNode,
} from '../types/workspace';
import { byteLengthUtf8, joinWorkspacePath, validateEntryName, validateProjectName } from '../utils/path';
import { detectLanguage } from '../utils/language';

export const DEFAULT_SETTINGS: EditorSettings = {
  id: 'default',
  fontSize: 13,
  tabSize: 2,
  wordWrap: true,
  lineNumbers: true,
  autoSaveMs: 650,
  sidebarCollapsed: false,
  confirmBeforeDelete: true,
  starterSeeded: false,
};

export const DEFAULT_SESSION: EditorSession = {
  id: 'default',
  activeProjectId: null,
  activeFileId: null,
  openTabIds: [],
  expandedFolderIds: [],
};

export class NexaDevDatabase extends Dexie {
  projects!: Table<Project, string>;
  nodes!: Table<WorkspaceNode, string>;
  settings!: Table<EditorSettings, string>;
  editorSession!: Table<EditorSession, string>;
  toolPolicies!: Table<ToolPermissionPolicy, string>;

  constructor() {
    super('nexadev_workspace_v1');
    this.version(1).stores({
      projects: 'id, name, updatedAt, createdAt',
      nodes: 'id, projectId, parentId, path, kind, updatedAt, [projectId+path], [projectId+parentId]',
      settings: 'id',
      editorSession: 'id',
      toolPolicies: 'id, scope, mode',
    });
  }
}

export const db = new NexaDevDatabase();

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function getOrInitSettings(): Promise<EditorSettings> {
  const existing = await db.settings.get('default');
  if (existing) return existing;
  await db.settings.put(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export async function updateSettings(patch: Partial<Omit<EditorSettings, 'id'>>): Promise<EditorSettings> {
  const current = await getOrInitSettings();
  const next: EditorSettings = { ...current, ...patch, id: 'default' };
  await db.settings.put(next);
  return next;
}

export async function getOrInitSession(): Promise<EditorSession> {
  const existing = await db.editorSession.get('default');
  if (existing) return existing;
  await db.editorSession.put(DEFAULT_SESSION);
  return DEFAULT_SESSION;
}

export async function updateSession(patch: Partial<Omit<EditorSession, 'id'>>): Promise<EditorSession> {
  const current = await getOrInitSession();
  const next: EditorSession = { ...current, ...patch, id: 'default' };
  await db.editorSession.put(next);
  return next;
}

export async function estimateStorage(): Promise<StorageEstimate> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return { usageBytes: null, quotaBytes: null, persisted: null };
  }
  try {
    const est = await navigator.storage.estimate();
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : null;
    return {
      usageBytes: typeof est.usage === 'number' ? est.usage : null,
      quotaBytes: typeof est.quota === 'number' ? est.quota : null,
      persisted,
    };
  } catch {
    return { usageBytes: null, quotaBytes: null, persisted: null };
  }
}

export async function createProject(params: {
  name: string;
  description?: string;
  template?: Project['template'];
}): Promise<Project> {
  const check = validateProjectName(params.name);
  if (!check.valid) throw new Error(check.error);

  const now = Date.now();
  const project: Project = {
    id: createId('proj'),
    name: check.value,
    description: (params.description ?? '').trim(),
    template: params.template ?? 'blank',
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction('rw', db.projects, db.nodes, async () => {
    await db.projects.add(project);

    if (project.template === 'web') {
      const src = await createNodeInternal(project.id, null, 'src', 'folder', '');
      await createNodeInternal(
        project.id,
        null,
        'index.html',
        'file',
        `<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>${project.name}</title>\n    <link rel="stylesheet" href="src/styles.css" />\n  </head>\n  <body>\n    <main class="container">\n      <h1>${project.name}</h1>\n      <p>Created offline inside NexaDev.</p>\n      <button id="actionBtn">Count taps: 0</button>\n    </main>\n    <script src="src/app.js"></script>\n  </body>\n</html>\n`,
      );
      await createNodeInternal(
        project.id,
        src.id,
        'styles.css',
        'file',
        `body {\n  margin: 0;\n  font-family: system-ui, -apple-system, sans-serif;\n  background: #090b0e;\n  color: #e8eef5;\n  display: grid;\n  place-items: center;\n  min-height: 100vh;\n}\n\n.container {\n  text-align: center;\n  padding: 2rem;\n}\n\nbutton {\n  margin-top: 1rem;\n  padding: 0.75rem 1.25rem;\n  border: none;\n  border-radius: 10px;\n  background: #22d3ee;\n  color: #090b0e;\n  font-weight: 600;\n  cursor: pointer;\n}\n`,
      );
      await createNodeInternal(
        project.id,
        src.id,
        'app.js',
        'file',
        `let count = 0;\nconst button = document.getElementById('actionBtn');\n\nif (button) {\n  button.addEventListener('click', () => {\n    count += 1;\n    button.textContent = \`Count taps: \${count}\`;\n  });\n}\n`,
      );
    } else if (project.template === 'typescript') {
      const src = await createNodeInternal(project.id, null, 'src', 'folder', '');
      await createNodeInternal(
        project.id,
        null,
        'README.md',
        'file',
        `# ${project.name}\n\nLocal TypeScript project created in NexaDev.\n`,
      );
      await createNodeInternal(
        project.id,
        null,
        'tsconfig.json',
        'file',
        JSON.stringify(
          {
            compilerOptions: {
              target: 'ES2022',
              module: 'ESNext',
              strict: true,
              moduleResolution: 'bundler',
            },
            include: ['src'],
          },
          null,
          2,
        ) + '\n',
      );
      await createNodeInternal(
        project.id,
        src.id,
        'index.ts',
        'file',
        `export interface TaskItem {\n  id: string;\n  title: string;\n  done: boolean;\n}\n\nexport function summarize(tasks: TaskItem[]): { total: number; completed: number } {\n  return {\n    total: tasks.length,\n    completed: tasks.filter((task) => task.done).length,\n  };\n}\n`,
      );
    } else if (project.template === 'blank') {
      await createNodeInternal(
        project.id,
        null,
        'README.md',
        'file',
        `# ${project.name}\n\nAdd files or folders from the Explorer drawer.\n`,
      );
    }
  });

  return project;
}

async function createNodeInternal(
  projectId: string,
  parentId: string | null,
  name: string,
  kind: NodeKind,
  content: string,
): Promise<WorkspaceNode> {
  let parentPath: string | null = null;
  if (parentId) {
    const parent = await db.nodes.get(parentId);
    if (!parent || parent.projectId !== projectId || parent.kind !== 'folder') {
      throw new Error('Target parent folder does not exist.');
    }
    parentPath = parent.path;
  }

  const path = joinWorkspacePath(parentPath, name);
  const existing = await db.nodes.where('[projectId+path]').equals([projectId, path]).first();
  if (existing) {
    throw new Error(`An item named "${name}" already exists in this folder.`);
  }

  const now = Date.now();
  const node: WorkspaceNode = {
    id: createId(kind === 'folder' ? 'dir' : 'file'),
    projectId,
    parentId,
    name,
    path,
    kind,
    content: kind === 'file' ? content : '',
    language: kind === 'file' ? detectLanguage(name) : 'plaintext',
    sizeBytes: kind === 'file' ? byteLengthUtf8(content) : 0,
    createdAt: now,
    updatedAt: now,
  };

  await db.nodes.add(node);
  return node;
}

export async function createNode(params: {
  projectId: string;
  parentId: string | null;
  name: string;
  kind: NodeKind;
  content?: string;
}): Promise<WorkspaceNode> {
  const check = validateEntryName(params.name);
  if (!check.valid) throw new Error(check.error);

  const node = await db.transaction('rw', db.nodes, db.projects, async () => {
    const created = await createNodeInternal(
      params.projectId,
      params.parentId,
      check.value,
      params.kind,
      params.content ?? '',
    );
    await db.projects.update(params.projectId, { updatedAt: Date.now() });
    return created;
  });

  return node;
}

export async function saveFileContent(fileId: string, content: string): Promise<WorkspaceNode> {
  const existing = await db.nodes.get(fileId);
  if (!existing || existing.kind !== 'file') {
    throw new Error('File not found.');
  }
  const now = Date.now();
  const sizeBytes = byteLengthUtf8(content);
  const updated: WorkspaceNode = { ...existing, content, sizeBytes, updatedAt: now };

  await db.transaction('rw', db.nodes, db.projects, async () => {
    await db.nodes.put(updated);
    await db.projects.update(existing.projectId, { updatedAt: now });
  });

  return updated;
}

export async function renameProject(projectId: string, newName: string, newDescription?: string): Promise<void> {
  const check = validateProjectName(newName);
  if (!check.valid) throw new Error(check.error);
  const existing = await db.projects.get(projectId);
  if (!existing) throw new Error('Project not found.');
  await db.projects.update(projectId, {
    name: check.value,
    description: newDescription !== undefined ? newDescription.trim() : existing.description,
    updatedAt: Date.now(),
  });
}

export async function duplicateProject(projectId: string): Promise<Project> {
  const source = await db.projects.get(projectId);
  if (!source) throw new Error('Project not found.');

  const sourceNodes = await db.nodes.where('projectId').equals(projectId).toArray();
  const now = Date.now();
  const copy: Project = {
    id: createId('proj'),
    name: `${source.name} Copy`.slice(0, 100),
    description: source.description,
    template: source.template,
    createdAt: now,
    updatedAt: now,
  };

  // Remap node IDs preserving parent hierarchy
  const idMap = new Map<string, string>();
  for (const node of sourceNodes) {
    idMap.set(node.id, createId(node.kind === 'folder' ? 'dir' : 'file'));
  }

  const clonedNodes: WorkspaceNode[] = sourceNodes.map((node) => ({
    ...node,
    id: idMap.get(node.id)!,
    projectId: copy.id,
    parentId: node.parentId ? idMap.get(node.parentId) ?? null : null,
    createdAt: now,
    updatedAt: now,
  }));

  await db.transaction('rw', db.projects, db.nodes, async () => {
    await db.projects.add(copy);
    if (clonedNodes.length > 0) {
      await db.nodes.bulkAdd(clonedNodes);
    }
  });

  return copy;
}

export async function deleteProject(projectId: string): Promise<void> {
  await db.transaction('rw', db.projects, db.nodes, db.editorSession, async () => {
    const projectNodes = await db.nodes.where('projectId').equals(projectId).primaryKeys();
    await db.nodes.where('projectId').equals(projectId).delete();
    await db.projects.delete(projectId);

    const session = await getOrInitSession();
    const removedSet = new Set(projectNodes);
    const nextTabs = session.openTabIds.filter((id) => !removedSet.has(id));
    const nextActiveProject = session.activeProjectId === projectId ? null : session.activeProjectId;
    const nextActiveFile =
      session.activeFileId && removedSet.has(session.activeFileId)
        ? nextTabs[nextTabs.length - 1] ?? null
        : session.activeFileId;
    const nextProjectTabs = { ...(session.projectTabs ?? {}) };
    delete nextProjectTabs[projectId];
    await db.editorSession.put({
      ...session,
      activeProjectId: nextActiveProject,
      activeFileId: nextActiveFile,
      openTabIds: nextTabs,
      projectTabs: nextProjectTabs,
    });
  });
}

export async function renameNode(nodeId: string, newName: string): Promise<WorkspaceNode> {
  const check = validateEntryName(newName);
  if (!check.valid) throw new Error(check.error);

  return db.transaction('rw', db.nodes, db.projects, async () => {
    const target = await db.nodes.get(nodeId);
    if (!target) throw new Error('Item not found.');

    const parent = target.parentId ? await db.nodes.get(target.parentId) : null;
    const nextPath = joinWorkspacePath(parent ? parent.path : null, check.value);

    if (nextPath !== target.path) {
      const collision = await db.nodes
        .where('[projectId+path]')
        .equals([target.projectId, nextPath])
        .first();
      if (collision) {
        throw new Error(`An item named "${check.value}" already exists here.`);
      }
    }

    const oldPrefix = `${target.path}/`;
    const now = Date.now();
    const updated: WorkspaceNode = {
      ...target,
      name: check.value,
      path: nextPath,
      language: target.kind === 'file' ? detectLanguage(check.value) : 'plaintext',
      updatedAt: now,
    };

    await db.nodes.put(updated);

    if (target.kind === 'folder' && nextPath !== target.path) {
      const allNodes = await db.nodes.where('projectId').equals(target.projectId).toArray();
      const children = allNodes.filter((n) => n.path.startsWith(oldPrefix));
      for (const child of children) {
        const suffix = child.path.slice(oldPrefix.length);
        await db.nodes.update(child.id, {
          path: `${nextPath}/${suffix}`,
          updatedAt: now,
        });
      }
    }

    await db.projects.update(target.projectId, { updatedAt: now });
    return updated;
  });
}

export async function moveNode(nodeId: string, newParentId: string | null): Promise<WorkspaceNode> {
  return db.transaction('rw', db.nodes, db.projects, async () => {
    const target = await db.nodes.get(nodeId);
    if (!target) throw new Error('Item not found.');
    if (target.parentId === newParentId) return target;

    let parentPath: string | null = null;
    if (newParentId) {
      const dest = await db.nodes.get(newParentId);
      if (!dest || dest.projectId !== target.projectId || dest.kind !== 'folder') {
        throw new Error('Destination folder is invalid.');
      }
      if (dest.id === target.id || dest.path.startsWith(`${target.path}/`)) {
        throw new Error('Cannot move a folder into itself.');
      }
      parentPath = dest.path;
    }

    const nextPath = joinWorkspacePath(parentPath, target.name);
    const collision = await db.nodes
      .where('[projectId+path]')
      .equals([target.projectId, nextPath])
      .first();
    if (collision) {
      throw new Error(`An item named "${target.name}" already exists in the destination.`);
    }

    const oldPrefix = `${target.path}/`;
    const now = Date.now();
    const updated: WorkspaceNode = {
      ...target,
      parentId: newParentId,
      path: nextPath,
      updatedAt: now,
    };
    await db.nodes.put(updated);

    if (target.kind === 'folder') {
      const allNodes = await db.nodes.where('projectId').equals(target.projectId).toArray();
      const children = allNodes.filter((n) => n.path.startsWith(oldPrefix));
      for (const child of children) {
        const suffix = child.path.slice(oldPrefix.length);
        await db.nodes.update(child.id, {
          path: `${nextPath}/${suffix}`,
          updatedAt: now,
        });
      }
    }

    await db.projects.update(target.projectId, { updatedAt: now });
    return updated;
  });
}

export async function deleteNode(nodeId: string): Promise<string[]> {
  return db.transaction('rw', db.nodes, db.projects, db.editorSession, async () => {
    const target = await db.nodes.get(nodeId);
    if (!target) return [];

    const toDeleteIds = [target.id];
    if (target.kind === 'folder') {
      const prefix = `${target.path}/`;
      const allNodes = await db.nodes.where('projectId').equals(target.projectId).toArray();
      for (const node of allNodes) {
        if (node.path.startsWith(prefix)) {
          toDeleteIds.push(node.id);
        }
      }
    }

    await db.nodes.bulkDelete(toDeleteIds);
    await db.projects.update(target.projectId, { updatedAt: Date.now() });

    const session = await getOrInitSession();
    const removed = new Set(toDeleteIds);
    const nextTabs = session.openTabIds.filter((id) => !removed.has(id));
    const nextActive =
      session.activeFileId && removed.has(session.activeFileId)
        ? nextTabs[nextTabs.length - 1] ?? null
        : session.activeFileId;
    const nextProjectTabs = { ...(session.projectTabs ?? {}) };
    const projEntry = nextProjectTabs[target.projectId];
    if (projEntry) {
      const cleanedProjTabs = projEntry.openTabIds.filter((id) => !removed.has(id));
      nextProjectTabs[target.projectId] = {
        openTabIds: cleanedProjTabs,
        activeFileId:
          projEntry.activeFileId && removed.has(projEntry.activeFileId)
            ? cleanedProjTabs[cleanedProjTabs.length - 1] ?? null
            : projEntry.activeFileId,
      };
    }
    await db.editorSession.put({
      ...session,
      openTabIds: nextTabs,
      activeFileId: nextActive,
      expandedFolderIds: session.expandedFolderIds.filter((id) => !removed.has(id)),
      projectTabs: nextProjectTabs,
    });

    return toDeleteIds;
  });
}

export async function setToolPolicyMode(id: string, mode: PermissionMode): Promise<void> {
  await db.toolPolicies.update(id, { mode, updatedAt: Date.now() });
}

export async function resetEntireWorkspace(): Promise<void> {
  await db.transaction(
    'rw',
    db.projects,
    db.nodes,
    db.settings,
    db.editorSession,
    db.toolPolicies,
    async () => {
      await db.nodes.clear();
      await db.projects.clear();
      await db.editorSession.put(DEFAULT_SESSION);
      await db.settings.put({ ...DEFAULT_SETTINGS, starterSeeded: true });
      await db.toolPolicies.clear();
    },
  );
}
