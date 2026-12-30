import JSZip from 'jszip';
import { db, createId } from '../db/database';
import type { Project, WorkspaceNode } from '../types/workspace';
import {
  byteLengthUtf8,
  isBinaryExtension,
  MAX_ARCHIVE_ENTRIES,
  MAX_ARCHIVE_TOTAL_BYTES,
  MAX_SINGLE_FILE_BYTES,
  sanitizeRelativePath,
  validateEntryName,
  validateProjectName,
} from '../utils/path';
import { detectLanguage } from '../utils/language';

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeDownloadSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '') || 'nexadev-project';
}

export function exportSingleFile(node: WorkspaceNode): void {
  const blob = new Blob([node.content], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, node.name);
}

export async function exportProjectAsZip(project: Project): Promise<void> {
  const nodes = await db.nodes.where('projectId').equals(project.id).toArray();
  const zip = new JSZip();

  for (const node of nodes) {
    if (node.kind === 'folder') {
      zip.folder(node.path);
    } else {
      zip.file(node.path, node.content);
    }
  }

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  triggerDownload(blob, `${safeDownloadSlug(project.name)}.zip`);
}

export interface ImportSummary {
  project: Project;
  filesImported: number;
  foldersCreated: number;
  skippedEntries: string[];
}

export async function importZipAsProject(file: File): Promise<ImportSummary> {
  if (file.size > MAX_ARCHIVE_TOTAL_BYTES * 2) {
    throw new Error('Archive exceeds the safe 30 MB compressed upload limit.');
  }

  const buffer = await file.arrayBuffer();
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error('Invalid or corrupted ZIP archive. Please choose a valid .zip file.');
  }
  const rawNames = Object.keys(zip.files);

  if (rawNames.length === 0) {
    throw new Error('The ZIP archive is empty.');
  }
  if (rawNames.length > MAX_ARCHIVE_ENTRIES) {
    throw new Error(`Archive contains too many entries (limit: ${MAX_ARCHIVE_ENTRIES}).`);
  }

  // Filter macOS metadata and only strip a common wrapping root folder when it clearly looks like an archive wrapper
  // (never strip real source folders like src/, docs/, app/, lib/, components/, public/, tests/).
  const nonMacEntries = rawNames.filter((n) => !n.startsWith('__MACOSX/') && !n.endsWith('.DS_Store'));
  const protectedTopFolders = new Set([
    'src', 'app', 'pages', 'components', 'lib', 'utils', 'hooks', 'services',
    'docs', 'public', 'assets', 'styles', 'scripts', 'tests', 'test', 'config',
  ]);
  const baseNameRaw = file.name.replace(/\.zip$/i, '').replace(/[_]+/g, '-');
  const normalizedEntries = nonMacEntries.map((n) => n.replace(/\\/g, '/').replace(/^\/+/, ''));
  const firstParts = new Set(
    normalizedEntries
      .map((n) => n.split('/').filter(Boolean)[0])
      .filter(Boolean),
  );
  const candidateRoot = firstParts.size === 1 ? Array.from(firstParts)[0] : '';
  const shouldStripRoot =
    Boolean(candidateRoot) &&
    !protectedTopFolders.has(candidateRoot.toLowerCase()) &&
    normalizedEntries.every((n) => n.includes('/')) &&
    (candidateRoot.toLowerCase() === baseNameRaw.toLowerCase() ||
      candidateRoot.toLowerCase() === file.name.replace(/\.zip$/i, '').toLowerCase() ||
      /-(main|master|dev|release)$/i.test(candidateRoot));
  const commonPrefix = shouldStripRoot ? `${candidateRoot}/` : '';

  const projectNameCheck = validateProjectName(baseNameRaw || 'Imported Project');
  const projectName = projectNameCheck.valid ? projectNameCheck.value : 'Imported Project';

  const now = Date.now();
  const project: Project = {
    id: createId('proj'),
    name: projectName,
    description: `Imported from ${file.name} on ${new Date(now).toLocaleDateString()}.`,
    template: 'blank',
    createdAt: now,
    updatedAt: now,
  };

  const folderMap = new Map<string, WorkspaceNode>();
  const seenFilePaths = new Set<string>();
  const nodesToAdd: WorkspaceNode[] = [];
  const skippedEntries: string[] = [];
  let totalBytes = 0;
  let filesImported = 0;

  const ensureFolderChain = (relativeFolderPath: string): string | null => {
    if (!relativeFolderPath) return null;
    const parts = relativeFolderPath.split('/').filter(Boolean);
    let currentPath = '';
    let parentId: string | null = null;
    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const existing = folderMap.get(currentPath);
      if (existing) {
        parentId = existing.id;
      } else {
        const folderNode: WorkspaceNode = {
          id: createId('dir'),
          projectId: project.id,
          parentId,
          name: part,
          path: currentPath,
          kind: 'folder',
          content: '',
          language: 'plaintext',
          sizeBytes: 0,
          createdAt: now,
          updatedAt: now,
        };
        folderMap.set(currentPath, folderNode);
        nodesToAdd.push(folderNode);
        parentId = folderNode.id;
      }
    }
    return parentId;
  };

  interface StreamHelper {
    on(event: 'data', cb: (chunk: Uint8Array) => void): StreamHelper;
    on(event: 'error', cb: (err: Error) => void): StreamHelper;
    on(event: 'end', cb: () => void): StreamHelper;
    pause(): void;
    resume(): void;
  }

  const readEntryBounded = (entry: JSZip.JSZipObject, maxBytes: number): Promise<string | null> =>
    new Promise((resolve, reject) => {
      const chunks: Uint8Array[] = [];
      let readBytes = 0;
      let aborted = false;
      const streamEntry = entry as JSZip.JSZipObject & {
        internalStream?: (type: 'uint8array') => StreamHelper;
      };
      if (typeof streamEntry.internalStream !== 'function') {
        entry
          .async('uint8array')
          .then((bytes) => {
            if (bytes.byteLength > maxBytes) resolve(null);
            else resolve(new TextDecoder('utf-8', { fatal: false }).decode(bytes));
          })
          .catch(reject);
        return;
      }
      const stream = streamEntry.internalStream('uint8array');

      stream
        .on('data', (chunk: Uint8Array) => {
          if (aborted) return;
          readBytes += chunk.byteLength;
          if (readBytes > maxBytes) {
            aborted = true;
            try {
              stream.pause();
            } catch {
              // ignore stream pause error
            }
            resolve(null);
            return;
          }
          chunks.push(chunk);
        })
        .on('error', (err: Error) => {
          if (!aborted) {
            aborted = true;
            reject(err);
          }
        })
        .on('end', () => {
          if (aborted) return;
          const merged = new Uint8Array(readBytes);
          let offset = 0;
          for (const chunk of chunks) {
            merged.set(chunk, offset);
            offset += chunk.byteLength;
          }
          resolve(new TextDecoder('utf-8', { fatal: false }).decode(merged));
        })
        .resume();
    });

  for (const rawName of nonMacEntries) {
    const entry = zip.files[rawName];
    const normRaw = rawName.replace(/\\/g, '/').replace(/^\/+/, '');
    const trimmed = commonPrefix && normRaw.startsWith(commonPrefix)
      ? normRaw.slice(commonPrefix.length)
      : normRaw;
    if (!trimmed) continue;

    const clean = sanitizeRelativePath(trimmed);
    if (!clean.valid) {
      skippedEntries.push(`${rawName} (unsafe path)`);
      continue;
    }

    if (entry.dir) {
      if (seenFilePaths.has(clean.value)) {
        skippedEntries.push(`${clean.value} (conflicts with file)`);
        continue;
      }
      ensureFolderChain(clean.value);
      continue;
    }

    if (seenFilePaths.has(clean.value) || folderMap.has(clean.value)) {
      skippedEntries.push(`${clean.value} (duplicate or path conflict)`);
      continue;
    }

    const parts = clean.value.split('/');
    const fileName = parts[parts.length - 1];
    if (isBinaryExtension(fileName)) {
      skippedEntries.push(`${clean.value} (binary skipped)`);
      continue;
    }

    const meta = entry as unknown as { _data?: { uncompressedSize?: number } };
    if (typeof meta._data?.uncompressedSize === 'number' && meta._data.uncompressedSize > MAX_SINGLE_FILE_BYTES) {
      skippedEntries.push(`${clean.value} (>2 MB)`);
      continue;
    }

    const content = await readEntryBounded(entry, MAX_SINGLE_FILE_BYTES);
    if (content === null) {
      skippedEntries.push(`${clean.value} (>2 MB)`);
      continue;
    }

    const sizeBytes = byteLengthUtf8(content);
    if (totalBytes + sizeBytes > MAX_ARCHIVE_TOTAL_BYTES) {
      throw new Error('Extracted text files exceed the safe 15 MB import limit.');
    }

    seenFilePaths.add(clean.value);
    totalBytes += sizeBytes;
    const parentPath = parts.slice(0, -1).join('/');
    const parentId = ensureFolderChain(parentPath);

    nodesToAdd.push({
      id: createId('file'),
      projectId: project.id,
      parentId,
      name: fileName,
      path: clean.value,
      kind: 'file',
      content,
      language: detectLanguage(fileName),
      sizeBytes,
      createdAt: now,
      updatedAt: now,
    });
    filesImported += 1;
  }

  if (filesImported === 0 && folderMap.size === 0) {
    throw new Error('No supported text files were found in this archive.');
  }

  await db.transaction('rw', db.projects, db.nodes, async () => {
    await db.projects.add(project);
    await db.nodes.bulkAdd(nodesToAdd);
  });

  return {
    project,
    filesImported,
    foldersCreated: folderMap.size,
    skippedEntries,
  };
}

export async function importLocalFilesIntoProject(
  projectId: string,
  parentId: string | null,
  fileList: FileList,
): Promise<{ imported: WorkspaceNode[]; skipped: string[] }> {
  const imported: WorkspaceNode[] = [];
  const skipped: string[] = [];

  let parentPath: string | null = null;
  if (parentId) {
    const parent = await db.nodes.get(parentId);
    if (!parent || parent.projectId !== projectId || parent.kind !== 'folder') {
      throw new Error('Target folder no longer exists.');
    }
    parentPath = parent.path;
  }

  for (const file of Array.from(fileList)) {
    const nameCheck = validateEntryName(file.name);
    if (!nameCheck.valid) {
      skipped.push(`${file.name} (${nameCheck.error})`);
      continue;
    }
    if (isBinaryExtension(nameCheck.value)) {
      skipped.push(`${nameCheck.value} (binary files are not editable)`);
      continue;
    }
    if (file.size > MAX_SINGLE_FILE_BYTES) {
      skipped.push(`${nameCheck.value} (exceeds 2 MB limit)`);
      continue;
    }

    const content = await file.text();
    const targetPath = parentPath ? `${parentPath}/${nameCheck.value}` : nameCheck.value;
    const existing = await db.nodes.where('[projectId+path]').equals([projectId, targetPath]).first();
    const now = Date.now();
    const sizeBytes = byteLengthUtf8(content);

    if (existing) {
      if (existing.kind === 'folder') {
        skipped.push(`${nameCheck.value} (folder exists with same name)`);
        continue;
      }
      const updated: WorkspaceNode = {
        ...existing,
        content,
        sizeBytes,
        updatedAt: now,
      };
      await db.nodes.put(updated);
      imported.push(updated);
    } else {
      const node: WorkspaceNode = {
        id: createId('file'),
        projectId,
        parentId,
        name: nameCheck.value,
        path: targetPath,
        kind: 'file',
        content,
        language: detectLanguage(nameCheck.value),
        sizeBytes,
        createdAt: now,
        updatedAt: now,
      };
      await db.nodes.add(node);
      imported.push(node);
    }
  }

  if (imported.length > 0) {
    await db.projects.update(projectId, { updatedAt: Date.now() });
  }

  return { imported, skipped };
}

export async function exportFullWorkspaceBackup(): Promise<void> {
  const [projects, nodes, settings, toolPolicies] = await Promise.all([
    db.projects.toArray(),
    db.nodes.toArray(),
    db.settings.get('default'),
    db.toolPolicies.toArray(),
  ]);

  const payload = {
    schema: 'nexadev-backup-v1',
    exportedAt: new Date().toISOString(),
    projects,
    nodes,
    settings: settings ?? null,
    toolPolicies,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `nexadev-workspace-backup-${dateStamp}.json`);
}
