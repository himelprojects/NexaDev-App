import { useEffect, useState } from 'react';
import {
  HardDrive,
  Download,
  RotateCcw,
  Trash2,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { EditorSettings, StorageEstimate } from '../types/workspace';
import { estimateStorage } from '../db/database';
import { formatBytes } from '../utils/language';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface SettingsViewProps {
  settings: EditorSettings;
  projectCount: number;
  fileCount: number;
  onUpdateSettings: (patch: Partial<Omit<EditorSettings, 'id'>>) => Promise<void>;
  onExportBackup: () => Promise<void>;
  onRestoreStarter: () => Promise<void>;
  onResetWorkspace: () => Promise<void>;
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#E8EEF5]">{label}</p>
        <p className="mt-0.5 text-xs text-[#8A96A8]">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
          checked ? 'bg-[#22D3EE]' : 'bg-[#26303D]'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-[#090B0E] transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsView({
  settings,
  projectCount,
  fileCount,
  onUpdateSettings,
  onExportBackup,
  onRestoreStarter,
  onResetWorkspace,
}: SettingsViewProps) {
  const [storage, setStorage] = useState<StorageEstimate>({
    usageBytes: null,
    quotaBytes: null,
    persisted: null,
  });
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    void estimateStorage().then(setStorage);
  }, [projectCount, fileCount]);

  const usagePercent =
    storage.usageBytes !== null && storage.quotaBytes
      ? Math.min(100, Math.round((storage.usageBytes / storage.quotaBytes) * 1000) / 10)
      : null;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#E8EEF5]">
          Settings
        </h1>
        <p className="mt-1 text-xs text-[#8A96A8]">
          All preferences and projects stay stored locally on this device in IndexedDB.
        </p>
      </div>

      {/* Editor Preferences */}
      <section className="rounded-xl border border-[#1F2630] bg-[#101318] p-5">
        <h2 className="font-display text-sm font-semibold text-[#E8EEF5] mb-3">
          CodeMirror editor
        </h2>

        <div className="divide-y divide-[#1F2630]">
          <div className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <p className="text-sm font-medium text-[#E8EEF5]">Font size</p>
              <p className="mt-0.5 text-xs text-[#8A96A8]">Adjusted for iPhone legibility.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease font size"
                onClick={() => void onUpdateSettings({ fontSize: Math.max(11, settings.fontSize - 1) })}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2C3543] bg-[#161B22] text-sm font-semibold text-[#E8EEF5] hover:border-[#22D3EE]/50 cursor-pointer"
              >
                −
              </button>
              <span className="w-11 text-center font-mono text-sm tabular-nums text-[#E8EEF5]">
                {settings.fontSize}px
              </span>
              <button
                type="button"
                aria-label="Increase font size"
                onClick={() => void onUpdateSettings({ fontSize: Math.min(20, settings.fontSize + 1) })}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#2C3543] bg-[#161B22] text-sm font-semibold text-[#E8EEF5] hover:border-[#22D3EE]/50 cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <p className="text-sm font-medium text-[#E8EEF5]">Tab width</p>
              <p className="mt-0.5 text-xs text-[#8A96A8]">Spaces per indentation level.</p>
            </div>
            <div className="inline-flex rounded-lg border border-[#1F2630] bg-[#090B0E] p-1">
              {[2, 4].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => void onUpdateSettings({ tabSize: size })}
                  className={`min-h-[34px] rounded-md px-3 font-mono text-xs font-medium cursor-pointer ${
                    settings.tabSize === size
                      ? 'bg-[#1C222B] text-[#22D3EE]'
                      : 'text-[#8A96A8] hover:text-[#E8EEF5]'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <p className="text-sm font-medium text-[#E8EEF5]">Auto-save delay</p>
              <p className="mt-0.5 text-xs text-[#8A96A8]">Wait time after typing before saving.</p>
            </div>
            <select
              aria-label="Auto-save delay"
              value={settings.autoSaveMs}
              onChange={(e) => void onUpdateSettings({ autoSaveMs: Number(e.target.value) })}
              className="min-h-[42px] sm:min-h-[38px] rounded-lg border border-[#2C3543] bg-[#090B0E] px-2.5 text-base sm:text-xs font-medium text-[#E8EEF5] focus:border-[#22D3EE] focus:outline-none"
            >
              <option value={300}>Fast (300 ms)</option>
              <option value={650}>Balanced (650 ms)</option>
              <option value={1500}>Relaxed (1.5 s)</option>
              <option value={0}>Manual save only</option>
            </select>
          </div>

          <ToggleRow
            label="Word wrap"
            description="Wrap long lines inside the mobile viewport."
            checked={settings.wordWrap}
            onChange={(wordWrap) => void onUpdateSettings({ wordWrap })}
          />
          <ToggleRow
            label="Line numbers"
            description="Show gutter line numbers and code folding."
            checked={settings.lineNumbers}
            onChange={(lineNumbers) => void onUpdateSettings({ lineNumbers })}
          />
          <ToggleRow
            label="Confirm before deleting"
            description="Ask before removing projects, files, or folders."
            checked={settings.confirmBeforeDelete}
            onChange={(confirmBeforeDelete) => void onUpdateSettings({ confirmBeforeDelete })}
          />
        </div>
      </section>

      {/* PWA / iOS Safari Installation */}
      <section className="rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-4">
        <div className="flex items-start gap-3">
          <Smartphone className="h-5 w-5 shrink-0 text-[#22D3EE] mt-0.5" />
          <div>
            <h2 className="font-display text-sm font-semibold text-[#E8EEF5]">
              Offline app & iOS Home Screen
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#8A96A8]">
              A service worker caches the application shell for offline launch. Install NexaDev to
              your iPhone Home Screen to remove Safari toolbars and gain full viewport height.
            </p>
          </div>
        </div>
        <PWAInstallButton />
      </section>

      {/* Local Storage & Backups */}
      <section className="rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <HardDrive className="h-5 w-5 shrink-0 text-[#22D3EE] mt-0.5" />
            <div>
              <h2 className="font-display text-sm font-semibold text-[#E8EEF5]">
                IndexedDB storage & backups
              </h2>
              <p className="mt-1 font-mono text-xs tabular-nums text-[#8A96A8]">
                {projectCount} projects · {fileCount} files
                {storage.usageBytes !== null && ` · ${formatBytes(storage.usageBytes)} used`}
                {storage.quotaBytes !== null && ` of ${formatBytes(storage.quotaBytes)}`}
              </p>
            </div>
          </div>
          {usagePercent !== null && (
            <span className="font-mono text-xs tabular-nums text-[#B4BFCE]">{usagePercent}%</span>
          )}
        </div>

        {usagePercent !== null && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1F2630]">
            <div
              className="h-full rounded-full bg-[#22D3EE]"
              style={{ width: `${Math.max(1, usagePercent)}%` }}
            />
          </div>
        )}

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => void onExportBackup()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#2C3543] bg-[#161B22] px-4 text-xs font-medium text-[#E8EEF5] hover:border-[#22D3EE]/50 cursor-pointer"
          >
            <Download className="h-4 w-4 text-[#22D3EE]" />
            <span>Export JSON backup</span>
          </button>

          <button
            type="button"
            onClick={() => void onRestoreStarter()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#2C3543] bg-[#161B22] px-4 text-xs font-medium text-[#E8EEF5] hover:border-[#22D3EE]/50 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4 text-[#8A96A8]" />
            <span>Add starter project</span>
          </button>

          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/20 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            <span>Reset workspace</span>
          </button>
        </div>
      </section>

      {/* Security Boundaries */}
      <section className="rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#22C55E]" />
          <h2 className="font-display text-sm font-semibold text-[#E8EEF5]">
            Security & browser boundaries
          </h2>
        </div>
        <ul className="space-y-1.5 text-xs leading-relaxed text-[#8A96A8] list-disc pl-5">
          <li>No API keys, OAuth tokens, or secrets are stored in browser storage.</li>
          <li>Imported ZIP paths and filenames are validated to prevent traversal or binary bloat.</li>
          <li>NexaDev cannot directly access arbitrary folders on the iOS filesystem — use ZIP import/export with the Files app.</li>
        </ul>
      </section>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={onResetWorkspace}
        title="Reset entire local workspace?"
        description="This permanently deletes every local project, file, and custom permission policy stored in IndexedDB. Export a JSON backup first if you want to keep your data."
        confirmLabel="Clear all local data"
      />
    </div>
  );
}
