import { useState } from 'react';
import { Download, Share, PlusSquare } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Modal } from './Modal';

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
}

export function PWAInstallButton({ compact = false, fullWidth = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const baseClass = `inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
    compact ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'min-h-[44px] px-4 py-2 text-sm'
  } ${fullWidth ? 'w-full' : ''}`;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className={`${baseClass} bg-[#22D3EE] text-[#090B0E] hover:bg-[#06B6D4]`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Install NexaDev</span>
      </button>
    );
  }

  // Always offer guided install instructions on iOS Safari or browsers without beforeinstallprompt
  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`${baseClass} border border-[#2C3543] bg-[#161B22] text-[#E8EEF5] hover:border-[#22D3EE]/60 hover:bg-[#1C222B]`}
      >
        <Download className="h-4 w-4 shrink-0 text-[#22D3EE]" />
        <span>{isIOS ? 'Add to Home Screen' : 'Install Guide'}</span>
      </button>

      <Modal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Install NexaDev on iPhone"
        subtitle="Runs offline in full-screen standalone mode without Safari chrome."
      >
        <div className="space-y-4">
          <div className="space-y-3 rounded-xl border border-[#1F2630] bg-[#090B0E] p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#161B22] text-[#22D3EE]">
                <Share className="h-4 w-4" />
              </div>
              <div className="text-sm leading-relaxed text-[#B4BFCE]">
                <p className="font-medium text-[#E8EEF5]">1. Open the Safari Share menu</p>
                <p className="mt-0.5 text-xs text-[#8A96A8]">
                  Tap the Share icon in the bottom toolbar of iOS Safari.
                </p>
              </div>
            </div>

            <div className="h-px bg-[#1F2630]" />

            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#161B22] text-[#22D3EE]">
                <PlusSquare className="h-4 w-4" />
              </div>
              <div className="text-sm leading-relaxed text-[#B4BFCE]">
                <p className="font-medium text-[#E8EEF5]">2. Tap Add to Home Screen</p>
                <p className="mt-0.5 text-xs text-[#8A96A8]">
                  Scroll down in the Share sheet, select Add to Home Screen, then confirm with Add.
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#8A96A8]">
            Once launched from your Home Screen, NexaDev keeps its cached app shell and your
            IndexedDB projects available offline. Note that iOS Safari isolates Home Screen app
            storage from regular browser tabs.
          </p>

          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="min-h-[44px] w-full rounded-lg bg-[#22D3EE] px-4 py-2 text-sm font-semibold text-[#090B0E] hover:bg-[#06B6D4] transition-colors cursor-pointer"
          >
            Got it
          </button>
        </div>
      </Modal>
    </>
  );
}
