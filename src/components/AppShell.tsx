import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  Code2,
  FolderKanban,
  Terminal,
  Bot,
  Wrench,
  Settings,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/workspace';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  activeProjectName?: string | null;
  topBarAction?: ReactNode;
  children: ReactNode;
}

const ALL_NAV_ITEMS: { id: NavSection; label: string; description: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', description: 'Workspace overview & recent files', icon: LayoutDashboard },
  { id: 'editor', label: 'Editor', description: 'CodeMirror 6 editor & file tree', icon: Code2 },
  { id: 'projects', label: 'Projects', description: 'Create, import & export projects', icon: FolderKanban },
  { id: 'terminal', label: 'Terminal', description: 'Browser & remote runtime architecture', icon: Terminal },
  { id: 'agents', label: 'AI Agents', description: 'Multi-provider coding agent specs', icon: Bot },
  { id: 'tools', label: 'Tools', description: 'GitHub, Skills/MCP & Video Studio', icon: Wrench },
  { id: 'settings', label: 'Settings', description: 'Editor prefs, storage & backups', icon: Settings },
];

const MOBILE_PRIMARY_TABS: { id: Extract<NavSection, 'dashboard' | 'projects' | 'editor'>; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'editor', label: 'Editor', icon: Code2 },
];

const MORE_MENU_ITEMS = ALL_NAV_ITEMS.filter(
  (item) => !['dashboard', 'projects', 'editor'].includes(item.id),
);

function NexaDevMark() {
  return (
    <svg viewBox="0 0 32 32" className="h-6 w-6 shrink-0" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#101318" stroke="#2C3543" strokeWidth="1.2" />
      <path
        d="M10 22V10l12 12V10"
        fill="none"
        stroke="#E8EEF5"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="10" r="2.2" fill="#22D3EE" />
    </svg>
  );
}

export function AppShell({
  activeSection,
  onNavigate,
  sidebarCollapsed,
  onToggleSidebar,
  activeProjectName,
  topBarAction,
  children,
}: AppShellProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const isMoreSectionActive = MORE_MENU_ITEMS.some((item) => item.id === activeSection);
  const currentMeta = ALL_NAV_ITEMS.find((i) => i.id === activeSection) ?? ALL_NAV_ITEMS[0];

  const handleSelectSection = (section: NavSection) => {
    setMoreOpen(false);
    onNavigate(section);
  };

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#090B0E] text-[#E8EEF5]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 border-r border-[#1F2630] bg-[#101318] transition-[width] duration-200 ${
          sidebarCollapsed ? 'lg:w-[68px]' : 'lg:w-[244px]'
        }`}
      >
        <div
          className={`flex h-14 shrink-0 items-center border-b border-[#1F2630] ${
            sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-4'
          }`}
        >
          <NexaDevMark />
          {!sidebarCollapsed && (
            <span className="font-display text-base font-semibold tracking-tight text-[#E8EEF5] whitespace-nowrap">
              NexaDev
            </span>
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
          {ALL_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`flex w-full items-center rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  sidebarCollapsed ? 'justify-center h-10 px-0' : 'gap-3 h-10 px-3'
                } ${
                  active
                    ? 'bg-[#22D3EE]/12 text-[#22D3EE]'
                    : 'text-[#8A96A8] hover:bg-[#161B22] hover:text-[#E8EEF5]'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {!sidebarCollapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#1F2630] p-2.5 space-y-2">
          {!sidebarCollapsed && (
            <div className="px-1">
              <PWAInstallButton compact fullWidth />
            </div>
          )}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`flex w-full items-center rounded-lg text-xs font-medium text-[#8A96A8] hover:bg-[#161B22] hover:text-[#E8EEF5] transition-colors cursor-pointer ${
              sidebarCollapsed ? 'justify-center h-9 px-0' : 'gap-2.5 h-9 px-3'
            }`}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main viewport column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <OfflineIndicator />

        {/* Compact Top Bar (strict single-row, iOS safe area aware) */}
        <header className="pt-safe shrink-0 border-b border-[#1F2630] bg-[#101318]/95 backdrop-blur-md">
          <div className="flex h-12 items-center justify-between gap-4 px-3.5 sm:px-5 lg:h-14">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="lg:hidden">
                <NexaDevMark />
              </div>
              <span className="font-display text-sm sm:text-base font-semibold tracking-tight text-[#E8EEF5] truncate whitespace-nowrap">
                {activeSection === 'editor' && activeProjectName
                  ? activeProjectName
                  : currentMeta.label}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {topBarAction}
            </div>
          </div>
        </header>

        {/* Scrollable view region (editor handles its own internal scroll) */}
        <main
          className={`min-h-0 flex-1 ${
            activeSection === 'editor' ? 'overflow-hidden flex flex-col' : 'overflow-y-auto'
          }`}
        >
          {children}
        </main>

        {/* Mobile Bottom Tab Bar — 4 primary destinations */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden pb-safe shrink-0 border-t border-[#1F2630] bg-[#101318]/95 backdrop-blur-md"
        >
          <div className="grid h-14 grid-cols-4 items-center">
            {MOBILE_PRIMARY_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectSection(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    active ? 'text-[#22D3EE]' : 'text-[#8A96A8] hover:text-[#E8EEF5]'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                  <span className="text-[10px] font-medium leading-tight tracking-tight whitespace-nowrap">
                    {tab.label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-expanded={moreOpen}
              className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                isMoreSectionActive || moreOpen
                  ? 'text-[#22D3EE]'
                  : 'text-[#8A96A8] hover:text-[#E8EEF5]'
              }`}
            >
              <MoreHorizontal className="h-5 w-5 shrink-0" strokeWidth={isMoreSectionActive || moreOpen ? 2.2 : 1.8} />
              <span className="text-[10px] font-medium leading-tight tracking-tight whitespace-nowrap">
                More
              </span>
            </button>
          </div>
        </nav>
      </div>

      {/* Mobile Slide-Up "More" Navigation Sheet */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="More workspace sections"
        >
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-[2px] cursor-default"
          />
          <div className="relative z-10 rounded-t-2xl border-t border-[#1F2630] bg-[#101318] pb-safe shadow-2xl animate-sheet-up">
            <div className="flex justify-center pt-2.5">
              <div className="h-1 w-10 rounded-full bg-[#2C3543]" />
            </div>

            <div className="flex items-center justify-between border-b border-[#1F2630] px-5 py-3.5">
              <span className="font-display text-sm font-semibold text-[#E8EEF5]">More</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A96A8] hover:bg-[#1C222B] hover:text-[#E8EEF5] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="divide-y divide-[#1F2630] px-2 py-1">
              {MORE_MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSection(item.id)}
                    className={`flex min-h-[60px] w-full items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      active ? 'bg-[#22D3EE]/10' : 'hover:bg-[#161B22]'
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        active ? 'bg-[#22D3EE]/15 text-[#22D3EE]' : 'bg-[#161B22] text-[#B4BFCE]'
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-medium ${active ? 'text-[#22D3EE]' : 'text-[#E8EEF5]'}`}>
                        {item.label}
                      </p>
                      <p className="text-xs text-[#8A96A8] truncate">{item.description}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#5B6779]" />
                  </button>
                );
              })}
            </div>

            <div className="border-t border-[#1F2630] px-5 py-3.5">
              <PWAInstallButton fullWidth />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
