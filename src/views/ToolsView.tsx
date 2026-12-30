import { useState } from 'react';
import { GitBranch, Blocks, Film, Lock, ShieldCheck } from 'lucide-react';
import type { PermissionMode, ToolPermissionPolicy } from '../types/workspace';
import {
  GITHUB_CAPABILITIES,
  SKILL_CATALOG,
  VIDEO_PROVIDER_SPECS,
} from '../services/modules';

interface ToolsViewProps {
  policies: ToolPermissionPolicy[];
  onSetPolicyMode: (policyId: string, mode: PermissionMode) => Promise<void>;
}

type ToolTab = 'github' | 'skills' | 'video';

export function ToolsView({ policies, onSetPolicyMode }: ToolsViewProps) {
  const [tab, setTab] = useState<ToolTab>('skills');

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#E8EEF5]">
          Tools & integrations
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#8A96A8] max-w-2xl">
          Configure local permission boundaries now while external GitHub, MCP, and Video Studio
          integrations await server-side credentials.
        </p>
      </div>

      {/* Segmented interactive tabs */}
      <div className="inline-flex w-full sm:w-auto rounded-lg border border-[#1F2630] bg-[#101318] p-1">
        {(
          [
            { id: 'skills', label: 'Skills & MCP', icon: Blocks },
            { id: 'github', label: 'GitHub', icon: GitBranch },
            { id: 'video', label: 'Video Studio', icon: Film },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex min-h-[38px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#1C222B] text-[#22D3EE]'
                  : 'text-[#8A96A8] hover:text-[#E8EEF5]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Skills & MCP Tab */}
      {tab === 'skills' && (
        <div className="space-y-6">
          {/* Active working IndexedDB permission policies */}
          <section className="rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#22C55E] mt-0.5" />
              <div>
                <h2 className="font-display text-sm font-semibold text-[#E8EEF5]">
                  Tool execution permissions (saved locally)
                </h2>
                <p className="mt-1 text-xs text-[#8A96A8]">
                  Future AI agents and MCP plugins must respect these rules before modifying files
                  or calling external services.
                </p>
              </div>
            </div>

            <div className="divide-y divide-[#1F2630]">
              {policies.map((policy) => (
                <div
                  key={policy.id}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#E8EEF5]">{policy.capability}</p>
                    <p className="mt-0.5 text-xs text-[#8A96A8]">{policy.description}</p>
                  </div>

                  <div className="inline-flex shrink-0 self-start rounded-lg border border-[#1F2630] bg-[#090B0E] p-1">
                    {(['ask', 'allow', 'deny'] as const).map((mode) => {
                      const selected = policy.mode === mode;
                      const label =
                        mode === 'ask' ? 'Ask' : mode === 'allow' ? 'Allow' : 'Deny';
                      const activeColor =
                        mode === 'allow'
                          ? 'bg-[#22C55E]/20 text-[#86EFAC]'
                          : mode === 'deny'
                            ? 'bg-[#EF4444]/20 text-[#FCA5A5]'
                            : 'bg-[#22D3EE]/15 text-[#22D3EE]';
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => void onSetPolicyMode(policy.id, mode)}
                          className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                            selected ? activeColor : 'text-[#8A96A8] hover:text-[#E8EEF5]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Planned Skills Catalog */}
          <section className="space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#E8EEF5]">
              Prepared skill modules
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {SKILL_CATALOG.map((skill) => (
                <article
                  key={skill.id}
                  className="rounded-xl border border-[#1F2630] bg-[#101318] p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-medium text-[#E8EEF5]">{skill.name}</h3>
                    <span className="shrink-0 text-[11px] text-[#8A96A8]">
                      {skill.requiresServer ? 'Server required' : 'Local ready'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#8A96A8]">{skill.description}</p>
                  <p className="text-[11px] text-[#B4BFCE]">
                    {skill.category} · Scope: {skill.permissionScope}
                  </p>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* GitHub Tab */}
      {tab === 'github' && (
        <section className="rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#E8EEF5]">
                GitHub integration architecture
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#8A96A8]">
                Not connected in Milestone 1. Future repository access must use a secure OAuth flow
                with access tokens kept strictly outside frontend code.
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-[#F59E0B]">
              <Lock className="h-3.5 w-3.5" />
              <span>OAuth required</span>
            </span>
          </div>

          <div className="divide-y divide-[#1F2630]">
            {GITHUB_CAPABILITIES.map((item) => (
              <div key={item.name} className="py-3">
                <p className="text-sm font-medium text-[#E8EEF5]">{item.name}</p>
                <p className="mt-0.5 text-xs text-[#8A96A8]">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Video Studio Tab */}
      {tab === 'video' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-[#E8EEF5]">
                Video Studio
              </h2>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-[#8A96A8]">
                <Lock className="h-3.5 w-3.5" />
                <span>API not connected</span>
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#8A96A8]">
              External video generation requires paid provider credentials, backend job polling,
              and media hosting. NexaDev does not simulate video generation or return fake outputs.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {VIDEO_PROVIDER_SPECS.map((provider) => (
              <article
                key={provider.id}
                className="rounded-xl border border-[#1F2630] bg-[#101318] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-[#E8EEF5]">
                    {provider.name}
                  </h3>
                  <span className="text-[11px] text-[#8A96A8]">Not connected</span>
                </div>
                <p className="text-xs text-[#B4BFCE]">
                  {provider.modes.join(' · ')}
                </p>
                <p className="text-xs leading-relaxed text-[#8A96A8]">{provider.note}</p>
                <p className="font-mono text-xs text-[#22D3EE] pt-1 border-t border-[#1F2630]">
                  Env: {provider.envKeyName}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
