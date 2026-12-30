import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-[#F59E0B]/30 bg-[#1A1508] px-4 py-1.5 text-xs font-medium text-[#FBBF24]"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Offline mode — local IndexedDB projects remain available</span>
    </div>
  );
}
