export const MAX_NAME_LENGTH = 100;
export const MAX_SINGLE_FILE_BYTES = 2 * 1024 * 1024; // 2 MB per text file
export const MAX_ARCHIVE_TOTAL_BYTES = 15 * 1024 * 1024; // 15 MB per ZIP import
export const MAX_ARCHIVE_ENTRIES = 400;

const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const INVALID_SEGMENT_RE = /[<>:"\\|?*\u0000-\u001f\u007f]/;

export interface ValidationResult {
  valid: boolean;
  value: string;
  error?: string;
}

export function validateProjectName(raw: string): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, value: '', error: 'Project name is required.' };
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    return {
      valid: false,
      value: trimmed,
      error: `Project name must be ${MAX_NAME_LENGTH} characters or fewer.`,
    };
  }
  if (CONTROL_CHARS_RE.test(trimmed) || trimmed.includes('/') || trimmed.includes('\\')) {
    return {
      valid: false,
      value: trimmed,
      error: 'Project name cannot contain slashes or control characters.',
    };
  }
  if (trimmed === '.' || trimmed === '..') {
    return { valid: false, value: trimmed, error: 'Project name is reserved.' };
  }
  return { valid: true, value: trimmed };
}

export function validateEntryName(raw: string): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, value: '', error: 'Name is required.' };
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    return {
      valid: false,
      value: trimmed,
      error: `Name must be ${MAX_NAME_LENGTH} characters or fewer.`,
    };
  }
  if (trimmed === '.' || trimmed === '..') {
    return { valid: false, value: trimmed, error: 'Relative path segments are not allowed.' };
  }
  if (trimmed.includes('/') || INVALID_SEGMENT_RE.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: 'Name cannot contain slashes or reserved characters (< > : " \\ | ? *).',
    };
  }
  return { valid: true, value: trimmed };
}

export function sanitizeRelativePath(raw: string): ValidationResult {
  const normalized = raw.replace(/\\/g, '/').trim().replace(/^\/+/, '').replace(/\/+$/, '');
  if (!normalized) {
    return { valid: false, value: '', error: 'Empty path.' };
  }
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) {
    return { valid: false, value: '', error: 'Absolute paths are not allowed.' };
  }
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length === 0) {
    return { valid: false, value: '', error: 'Empty path.' };
  }
  if (parts.length > 12) {
    return { valid: false, value: '', error: 'Folder depth exceeds safe limit (12 levels).' };
  }
  for (const part of parts) {
    const check = validateEntryName(part);
    if (!check.valid) {
      return { valid: false, value: '', error: `Invalid segment "${part}": ${check.error}` };
    }
  }
  return { valid: true, value: parts.join('/') };
}

export function joinWorkspacePath(parentPath: string | null, name: string): string {
  const cleanParent = parentPath ? parentPath.replace(/^\/+|\/+$/g, '') : '';
  return cleanParent ? `${cleanParent}/${name}` : name;
}

export function isBinaryExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  const binaryExts = [
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.tiff',
    '.mp4', '.mov', '.avi', '.mkv', '.webm', '.mp3', '.wav', '.ogg', '.flac',
    '.zip', '.tar', '.gz', '.7z', '.rar', '.pdf', '.doc', '.docx', '.xls',
    '.xlsx', '.ppt', '.pptx', '.woff', '.woff2', '.ttf', '.otf', '.eot',
    '.exe', '.dll', '.so', '.dylib', '.wasm', '.sqlite', '.db',
  ];
  return binaryExts.some((ext) => lower.endsWith(ext));
}

export function byteLengthUtf8(content: string): number {
  return new TextEncoder().encode(content).length;
}
