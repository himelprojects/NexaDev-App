import { Terminal, Server, ShieldAlert, Lock } from 'lucide-react';
import { TERMINAL_BOUNDARIES } from '../services/modules';

export function TerminalView() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#E8EEF5]">
            Terminal architecture
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#8A96A8] max-w-2xl">
            This Milestone 1 build intentionally does not emulate a fake Linux shell. Below is the
            planned boundary between browser-safe commands and a real remote Linux host.
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#F59E0B]">
          <Lock className="h-3.5 w-3.5" />
          <span>Not connected</span>
        </span>
      </div>

      {/* Honest architecture comparison */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {TERMINAL_BOUNDARIES.map((entry, idx) => (
          <section
            key={entry.mode}
            className="flex flex-col justify-between rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#161B22] text-[#22D3EE]">
                  {idx === 0 ? <Terminal className="h-4 w-4" /> : <Server className="h-4 w-4" />}
                </div>
                <span className="text-xs font-medium text-[#8A96A8]">{entry.badge}</span>
              </div>

              <h2 className="font-display text-base font-semibold text-[#E8EEF5]">{entry.mode}</h2>

              <ul className="space-y-2 text-xs leading-relaxed text-[#B4BFCE] list-disc pl-4">
                {entry.capabilities.map((cap) => (
                  <li key={cap}>{cap}</li>
                ))}
              </ul>
            </div>

            <div className="flex items-start gap-2 border-t border-[#1F2630] pt-3 text-xs leading-relaxed text-[#FBBF24]">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{entry.limitation}</span>
            </div>
          </section>
        ))}
      </div>

      <section className="rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-2.5">
        <h2 className="font-display text-sm font-semibold text-[#E8EEF5]">
          Required before enabling remote terminal execution
        </h2>
        <p className="text-xs leading-relaxed text-[#8A96A8]">
          Connecting <span className="font-mono text-[#B4BFCE]">xterm.js</span> to a real shell
          requires an external Linux environment (container, VPS, or dev box) exposing an
          authenticated WSS endpoint with short-lived server-issued session tokens.
        </p>
      </section>
    </div>
  );
}
