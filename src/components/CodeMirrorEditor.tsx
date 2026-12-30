import { useEffect, useImperativeHandle, useRef, forwardRef, useCallback } from 'react';
import { Compartment, EditorState } from '@codemirror/state';
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from '@codemirror/commands';
import {
  HighlightStyle,
  bracketMatching,
  foldGutter,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from '@codemirror/language';
import {
  highlightSelectionMatches,
  openSearchPanel,
  search,
  searchKeymap,
} from '@codemirror/search';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { javascript } from '@codemirror/lang-javascript';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';
import { tags } from '@lezer/highlight';
import type { EditorSettings, SupportedLanguage } from '../types/workspace';

export interface CodeMirrorEditorHandle {
  openSearch: () => void;
  focus: () => void;
}

interface CodeMirrorEditorProps {
  fileId: string;
  openFileIds: string[];
  value: string;
  language: SupportedLanguage;
  settings: EditorSettings;
  onChange: (nextValue: string) => void;
  onSaveRequest: () => void;
}

const obsidianHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: '#22D3EE', fontWeight: '500' },
  { tag: [tags.name, tags.deleted, tags.character, tags.macroName], color: '#E8EEF5' },
  { tag: [tags.function(tags.variableName), tags.labelName], color: '#67E8F9' },
  { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: '#F59E0B' },
  { tag: [tags.definition(tags.name), tags.separator], color: '#CBD5E1' },
  { tag: [tags.typeName, tags.className, tags.changed, tags.annotation, tags.modifier, tags.self, tags.namespace], color: '#93C5FD' },
  { tag: [tags.number, tags.bool], color: '#FBBF24' },
  { tag: [tags.operator, tags.operatorKeyword, tags.url, tags.escape, tags.regexp], color: '#38BDF8' },
  { tag: [tags.meta, tags.comment], color: '#64748B', fontStyle: 'italic' },
  { tag: tags.strong, fontWeight: 'bold', color: '#E8EEF5' },
  { tag: tags.emphasis, fontStyle: 'italic', color: '#CBD5E1' },
  { tag: tags.heading, fontWeight: 'bold', color: '#22D3EE' },
  { tag: [tags.atom, tags.special(tags.variableName)], color: '#A5B4FC' },
  { tag: [tags.processingInstruction, tags.string, tags.inserted], color: '#86EFAC' },
  { tag: tags.attributeName, color: '#7DD3FC' },
  { tag: tags.tagName, color: '#22D3EE' },
  { tag: tags.invalid, color: '#FCA5A5' },
]);

function createObsidianTheme(fontSize: number) {
  return EditorView.theme(
    {
      '&': {
        backgroundColor: '#090B0E',
        color: '#E8EEF5',
        fontSize: `${fontSize}px`,
        height: '100%',
      },
      '.cm-content': {
        caretColor: '#22D3EE',
        padding: '12px 0 48px 0',
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: '#22D3EE',
        borderLeftWidth: '2px',
      },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: 'rgba(34, 211, 238, 0.22)',
      },
      '.cm-activeLine': {
        backgroundColor: 'rgba(22, 27, 34, 0.72)',
      },
      '.cm-gutters': {
        backgroundColor: '#090B0E',
        color: '#526073',
        borderRight: '1px solid #1F2630',
        minWidth: '40px',
      },
      '.cm-activeLineGutter': {
        backgroundColor: 'rgba(22, 27, 34, 0.72)',
        color: '#22D3EE',
      },
      '.cm-foldGutter .cm-gutterElement': {
        color: '#526073',
        padding: '0 4px',
      },
      '.cm-matchingBracket, .cm-nonmatchingBracket': {
        backgroundColor: 'rgba(34, 211, 238, 0.16)',
        outline: '1px solid rgba(34, 211, 238, 0.45)',
      },
      '.cm-searchMatch': {
        backgroundColor: 'rgba(245, 158, 11, 0.26)',
        outline: '1px solid rgba(245, 158, 11, 0.5)',
      },
      '.cm-searchMatch.cm-searchMatch-selected': {
        backgroundColor: 'rgba(34, 211, 238, 0.35)',
      },
    },
    { dark: true },
  );
}

function getLanguageExtension(language: SupportedLanguage) {
  switch (language) {
    case 'typescript':
      return javascript({ typescript: true, jsx: true });
    case 'javascript':
      return javascript({ jsx: true });
    case 'html':
      return html();
    case 'css':
      return css();
    case 'json':
      return json();
    case 'markdown':
      return markdown();
    case 'python':
      return python();
    default:
      return [];
  }
}

export const CodeMirrorEditor = forwardRef<CodeMirrorEditorHandle, CodeMirrorEditorProps>(
  function CodeMirrorEditor(
    { fileId, openFileIds, value, language, settings, onChange, onSaveRequest },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const viewRef = useRef<EditorView | null>(null);
    const stateCacheRef = useRef<Map<string, EditorState>>(new Map());
    const langCompRef = useRef(new Compartment());
    const themeCompRef = useRef(new Compartment());
    const wrapCompRef = useRef(new Compartment());
    const gutterCompRef = useRef(new Compartment());
    const tabCompRef = useRef(new Compartment());
    const onChangeRef = useRef(onChange);
    const onSaveRef = useRef(onSaveRequest);
    const suppressChangeRef = useRef(false);
    const currentFileIdRef = useRef(fileId);

    onChangeRef.current = onChange;
    onSaveRef.current = onSaveRequest;

    const buildState = useCallback(
      (doc: string, lang: SupportedLanguage, currentSettings: EditorSettings) =>
        EditorState.create({
          doc,
          extensions: [
            history(),
            drawSelection(),
            indentOnInput(),
            bracketMatching(),
            closeBrackets(),
            highlightActiveLine(),
            highlightSelectionMatches(),
            search({ top: true }),
            syntaxHighlighting(obsidianHighlightStyle),
            keymap.of([
              {
                key: 'Mod-s',
                run: () => {
                  onSaveRef.current();
                  return true;
                },
              },
              ...closeBracketsKeymap,
              ...defaultKeymap,
              ...searchKeymap,
              ...historyKeymap,
              indentWithTab,
            ]),
            langCompRef.current.of(getLanguageExtension(lang)),
            themeCompRef.current.of(createObsidianTheme(currentSettings.fontSize)),
            wrapCompRef.current.of(currentSettings.wordWrap ? EditorView.lineWrapping : []),
            gutterCompRef.current.of(
              currentSettings.lineNumbers
                ? [lineNumbers(), highlightActiveLineGutter(), foldGutter()]
                : [],
            ),
            tabCompRef.current.of([
              EditorState.tabSize.of(currentSettings.tabSize),
              indentUnit.of(' '.repeat(currentSettings.tabSize)),
            ]),
            EditorView.updateListener.of((update) => {
              if (update.docChanged && !suppressChangeRef.current) {
                onChangeRef.current(update.state.doc.toString());
              }
            }),
          ],
        }),
      [],
    );

    useImperativeHandle(ref, () => ({
      openSearch: () => {
        if (viewRef.current) {
          openSearchPanel(viewRef.current);
        }
      },
      focus: () => {
        viewRef.current?.focus();
      },
    }));

    // Initialize EditorView once
    useEffect(() => {
      if (!containerRef.current) return;

      const initialState = buildState(value, language, settings);
      stateCacheRef.current.set(fileId, initialState);
      const view = new EditorView({ state: initialState, parent: containerRef.current });
      viewRef.current = view;
      currentFileIdRef.current = fileId;

      return () => {
        view.destroy();
        viewRef.current = null;
        stateCacheRef.current.clear();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Prune cached EditorStates for closed or deleted tabs
    useEffect(() => {
      const openSet = new Set(openFileIds);
      openSet.add(fileId);
      for (const cachedId of Array.from(stateCacheRef.current.keys())) {
        if (!openSet.has(cachedId)) {
          stateCacheRef.current.delete(cachedId);
        }
      }
    }, [openFileIds, fileId]);

    // Swap independent per-file EditorState so undo/redo history and cursor never bleed across tabs
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;

      if (currentFileIdRef.current !== fileId) {
        // Save outgoing tab state before switching
        stateCacheRef.current.set(currentFileIdRef.current, view.state);
        currentFileIdRef.current = fileId;

        const cached = stateCacheRef.current.get(fileId);
        if (cached) {
          view.setState(cached);
          view.dispatch({
            effects: [
              langCompRef.current.reconfigure(getLanguageExtension(language)),
              themeCompRef.current.reconfigure(createObsidianTheme(settings.fontSize)),
              wrapCompRef.current.reconfigure(settings.wordWrap ? EditorView.lineWrapping : []),
              gutterCompRef.current.reconfigure(
                settings.lineNumbers
                  ? [lineNumbers(), highlightActiveLineGutter(), foldGutter()]
                  : [],
              ),
              tabCompRef.current.reconfigure([
                EditorState.tabSize.of(settings.tabSize),
                indentUnit.of(' '.repeat(settings.tabSize)),
              ]),
            ],
          });
          if (view.state.doc.toString() !== value) {
            suppressChangeRef.current = true;
            view.dispatch({
              changes: { from: 0, to: view.state.doc.length, insert: value },
            });
            suppressChangeRef.current = false;
          }
        } else {
          const fresh = buildState(value, language, settings);
          stateCacheRef.current.set(fileId, fresh);
          view.setState(fresh);
        }
        return;
      }

      // Same active file: only update document if external format/update changed it
      const docText = view.state.doc.toString();
      if (docText !== value) {
        suppressChangeRef.current = true;
        view.dispatch({
          changes: { from: 0, to: docText.length, insert: value },
        });
        suppressChangeRef.current = false;
      }
    }, [fileId, value, language, settings, buildState]);

    // Reconfigure active tab preferences reactively without losing cursor
    useEffect(() => {
      viewRef.current?.dispatch({
        effects: langCompRef.current.reconfigure(getLanguageExtension(language)),
      });
    }, [language]);

    useEffect(() => {
      viewRef.current?.dispatch({
        effects: themeCompRef.current.reconfigure(createObsidianTheme(settings.fontSize)),
      });
    }, [settings.fontSize]);

    useEffect(() => {
      viewRef.current?.dispatch({
        effects: wrapCompRef.current.reconfigure(settings.wordWrap ? EditorView.lineWrapping : []),
      });
    }, [settings.wordWrap]);

    useEffect(() => {
      viewRef.current?.dispatch({
        effects: gutterCompRef.current.reconfigure(
          settings.lineNumbers ? [lineNumbers(), highlightActiveLineGutter(), foldGutter()] : [],
        ),
      });
    }, [settings.lineNumbers]);

    useEffect(() => {
      viewRef.current?.dispatch({
        effects: tabCompRef.current.reconfigure([
          EditorState.tabSize.of(settings.tabSize),
          indentUnit.of(' '.repeat(settings.tabSize)),
        ]),
      });
    }, [settings.tabSize]);

    return <div ref={containerRef} className="h-full w-full overflow-hidden" />;
  },
);
