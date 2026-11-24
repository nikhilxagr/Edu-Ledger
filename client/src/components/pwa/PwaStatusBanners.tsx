import React, { useEffect, useState } from 'react';
import { WifiOff, RefreshCw, Download } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PwaStatusBanners: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    const onSwUpdate = (e: Event) => {
      const detail = (e as CustomEvent<ServiceWorker>).detail;
      if (detail) setWaitingWorker(detail);
    };
    window.addEventListener('pwa-update-available', onSwUpdate);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('pwa-update-available', onSwUpdate);
    };
  }, []);

  if (!isOffline && !waitingWorker && !installEvent) return null;

  return (
    <div className="space-y-2 mb-4">
      {isOffline && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0 text-amber-700" strokeWidth={1.5} />
            <span>You are currently offline. Live financial updates pause until connection returns.</span>
          </div>
        </div>
      )}

      {waitingWorker && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-sm text-neutral-900">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 shrink-0 text-neutral-700" strokeWidth={1.5} />
            <span>A newer version of Student Spend Tracker is ready.</span>
          </div>
          <button
            type="button"
            onClick={() => {
              waitingWorker.postMessage({ type: 'SKIP_WAITING' });
              window.location.reload();
            }}
            className="rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 transition-colors"
          >
            Reload app
          </button>
        </div>
      )}

      {installEvent && !isOffline && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-white px-4 py-2.5 text-sm text-neutral-800">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 shrink-0 text-neutral-600" strokeWidth={1.5} />
            <span>Install this app on your device for quick daily meal check-ins.</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setInstallEvent(null)}
              className="rounded-md border border-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
            >
              Dismiss
            </button>
            <button
              type="button"
              onClick={async () => {
                await installEvent.prompt();
                await installEvent.userChoice;
                setInstallEvent(null);
              }}
              className="rounded-md bg-neutral-900 px-3 py-1 text-xs font-medium text-white hover:bg-neutral-800"
            >
              Install
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
