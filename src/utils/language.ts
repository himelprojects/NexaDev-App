import type { SupportedLanguage } from '../types/workspace';

export function detectLanguage(fileName: string): SupportedLanguage {
  const lower = fileName.toLowerCase();
  const ext = lower.includes('.') ? lower.slice(lower.lastIndexOf('.')) : '';

  switch (ext) {
    case '.ts':
    case '.tsx':
    case '.mts':
    case '.cts':
      return 'typescript';
    case '.js':
    case '.jsx':
    case '.mjs':
    case '.cjs':
      return 'javascript';
    case '.html':
    case '.htm':
    case '.svg':
      return 'html';
    case '.css':
    case '.scss':
      return 'css';
    case '.json':
    case '.jsonc':
      return 'json';
    case '.md':
    case '.mdx':
      return 'markdown';
    case '.py':
      return 'python';
    default:
      return 'plaintext';
  }
}

export function formatLanguageLabel(language: SupportedLanguage): string {
  switch (language) {
    case 'typescript':
      return 'TypeScript';
    case 'javascript':
      return 'JavaScript';
    case 'html':
      return 'HTML';
    case 'css':
      return 'CSS';
    case 'json':
      return 'JSON';
    case 'markdown':
      return 'Markdown';
    case 'python':
      return 'Python';
    default:
      return 'Plain Text';
  }
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || Number.isNaN(bytes)) return 'Unavailable';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const sec = Math.max(0, Math.floor(diffMs / 1000));
  if (sec < 60) return 'Just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export interface FormatResult {
  content: string;
  changed: boolean;
  message: string;
  error?: string;
}

/**
 * Safe, zero-dependency client-side formatter.
 * Supports strict JSON pretty-printing and clean trailing-whitespace / brace indentation normalization.
 */
export function formatCode(content: string, language: SupportedLanguage, tabSize: number): FormatResult {
  const indentUnit = ' '.repeat(Math.max(2, Math.min(8, tabSize)));

  if (language === 'json') {
    try {
      const parsed = JSON.parse(content);
      const formatted = JSON.stringify(parsed, null, tabSize) + '\n';
      return {
        content: formatted,
        changed: formatted !== content,
        message: formatted === content ? 'JSON is already formatted.' : 'Formatted JSON cleanly.',
      };
    } catch (err) {
      return {
        content,
        changed: false,
        message: 'Could not format JSON.',
        error: err instanceof Error ? err.message : 'Invalid JSON syntax.',
      };
    }
  }

  // Clean trailing spaces, normalize CRLF -> LF, ensure single trailing newline
  const normalizedLines = content
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''));

  let outLines = normalizedLines;

  // Lightweight brace-aware indentation for CSS/JS/TS that handles `} else {`, `}, {`, and ignores braces in strings/comments
  if (language === 'css' || language === 'javascript' || language === 'typescript') {
    let depth = 0;
    const countCodeBraces = (line: string): { leadingCloses: number; netAfterLeading: number } => {
      // Strip single-line comments cleanly when outside quotes
      let inSingle = false;
      let inDouble = false;
      let inTemplate = false;
      let escaped = false;
      let code = '';
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        const next = line[i + 1];
        if (escaped) {
          escaped = false;
          continue;
        }
        if (ch === '\\' && (inSingle || inDouble || inTemplate)) {
          escaped = true;
          continue;
        }
        if (!inDouble && !inTemplate && ch === "'") {
          inSingle = !inSingle;
          continue;
        }
        if (!inSingle && !inTemplate && ch === '"') {
          inDouble = !inDouble;
          continue;
        }
        if (!inSingle && !inDouble && ch === '`') {
          inTemplate = !inTemplate;
          continue;
        }
        if (!inSingle && !inDouble && !inTemplate) {
          if (ch === '/' && next === '/') break;
          code += ch;
        }
      }

      const trimmedCode = code.trim();
      let leadingCloses = 0;
      while (leadingCloses < trimmedCode.length) {
        const c = trimmedCode[leadingCloses];
        if (c === '}' || c === ']' || c === ')') {
          leadingCloses += 1;
        } else {
          break;
        }
      }
      // Track brace nesting only (parens/brackets matched per line stay neutral for block depth)
      let leadingCloseBraces = 0;
      for (let i = 0; i < leadingCloses; i++) {
        if (trimmedCode[i] === '}') leadingCloseBraces += 1;
      }
      const rest = trimmedCode.slice(leadingCloses);
      let netAfterLeading = 0;
      for (let i = 0; i < rest.length; i++) {
        if (rest[i] === '{') netAfterLeading += 1;
        else if (rest[i] === '}') netAfterLeading -= 1;
      }
      return { leadingCloses: leadingCloseBraces, netAfterLeading };
    };

    outLines = normalizedLines.map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      const { leadingCloses, netAfterLeading } = countCodeBraces(trimmed);
      depth = Math.max(0, depth - leadingCloses);
      const nextLine = `${indentUnit.repeat(depth)}${trimmed}`;
      depth = Math.max(0, depth + netAfterLeading);
      return nextLine;
    });
  }

  const formatted = outLines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\s*$/, '\n');
  const safeFormatted = content.trim() === '' ? '' : formatted;

  return {
    content: safeFormatted,
    changed: safeFormatted !== content,
    message:
      safeFormatted === content
        ? 'No formatting changes needed.'
        : 'Normalized indentation and trailing whitespace.',
  };
}
