import { Bot, ShieldCheck, KeyRound } from 'lucide-react';
import { AI_PROVIDER_SPECS } from '../services/modules';

export function AgentsView() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#E8EEF5]">
            AI agent providers
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#8A96A8] max-w-2xl">
            Modular adapter registry prepared for multi-provider coding assistance. No provider is
            marked active until its server-side proxy route and credentials are configured.
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#8A96A8]">
          <KeyRound className="h-3.5 w-3.5 text-[#22D3EE]" />
          <span>Credentials required</span>
        </span>
      </div>

      {/* Security reminder */}
      <div className="flex items-start gap-3 rounded-xl border border-[#1F2630] bg-[#101318] p-4">
        <ShieldCheck className="h-5 w-5 shrink-0 text-[#22C55E] mt-0.5" />
        <p className="text-xs leading-relaxed text-[#B4BFCE]">
          For your security, NexaDev never accepts or stores LLM API keys in Safari{' '}
          <span className="font-mono text-[#E8EEF5]">localStorage</span> or IndexedDB. Every AI
          provider connects exclusively through server-side environment secrets and explicit tool
          permissions.
        </p>
      </div>

      {/* Provider Registry Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {AI_PROVIDER_SPECS.map((provider) => (
          <article
            key={provider.id}
            className="flex flex-col justify-between rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#161B22] text-[#22D3EE]">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-sm font-semibold text-[#E8EEF5] truncate">
                      {provider.name}
                    </h2>
                    <p className="text-xs text-[#8A96A8]">{provider.vendor}</p>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-[#8A96A8]">
                  Unconfigured
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[#B4BFCE]">{provider.requirements}</p>

              <p className="text-xs text-[#8A96A8]">
                {provider.capabilities.join(' · ')}
              </p>
            </div>

            <div className="border-t border-[#1F2630] pt-3 space-y-1">
              <p className="text-[11px] text-[#8A96A8]">Transport</p>
              <p className="font-mono text-xs text-[#B4BFCE]">{provider.protocol}</p>
              <p className="pt-1 text-[11px] text-[#8A96A8]">Server env key</p>
              <p className="font-mono text-xs text-[#22D3EE]">{provider.envKeyName}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
