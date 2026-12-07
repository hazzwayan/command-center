import React, { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnected(true);
      const timer = setTimeout(() => setShowReconnected(false), 3500);
      return () => clearTimeout(timer);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowReconnected(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (showReconnected) {
    return (
      <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-emerald-600/90 backdrop-blur-sm px-3.5 py-2 text-xs font-semibold text-white shadow-xl shadow-emerald-950/50 border border-emerald-400/40 animate-in fade-in slide-in-from-bottom-3">
        <Wifi className="w-4 h-4 text-emerald-200" />
        <span>Koneksi Kembali Online &bull; Data tersinkron</span>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600/90 backdrop-blur-sm px-3.5 py-2 text-xs font-semibold text-white shadow-xl shadow-amber-950/50 border border-amber-400/40 animate-in fade-in slide-in-from-bottom-3">
        <WifiOff className="w-4 h-4 text-amber-200 animate-pulse" />
        <span>Mode Offline &bull; Menggunakan Cache Lokal</span>
      </div>
    );
  }

  return null;
};
