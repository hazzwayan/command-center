import React, { useState } from 'react';
import { Download, Smartphone, X, CheckCircle2, Share2, PlusSquare } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { ModalPortal } from './ModalPortal';

interface PWAInstallButtonProps {
  className?: string;
  variant?: 'button' | 'banner' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  className = '',
  variant = 'button',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // If already running as an installed PWA, hide the button
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop flow
  if (isInstallable) {
    if (variant === 'compact') {
      return (
        <button
          onClick={install}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 transition-colors shadow-sm ${className}`}
          title="Install Aplikasi ke Perangkat"
        >
          <Download className="w-3.5 h-3.5 text-emerald-400" />
          <span>Install App</span>
        </button>
      );
    }

    return (
      <button
        onClick={install}
        className={`flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-emerald-950/40 hover:from-emerald-500 hover:to-teal-500 transition-all ${className}`}
      >
        <Download className="w-4 h-4 animate-bounce" />
        <span>Install Aplikasi ke HP / Desktop</span>
      </button>
    );
  }

  // iOS Safari flow
  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-300 border border-emerald-800/50 transition-colors ${className}`}
          title="Petunjuk Install di iPhone/iPad"
        >
          <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
          <span>Install di iOS</span>
        </button>

        {showIOSGuide && (
          <ModalPortal>
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
              <div className="w-full max-w-sm rounded-2xl bg-[#12141A] border border-white/[0.12] p-6 shadow-2xl space-y-4 modal-enter">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-emerald-400" />
                  Install di iPhone / iPad
                </h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
                  <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 mt-0.5">
                    <Share2 className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-slate-100">1. Tekan Tombol Share</strong>
                    <p className="text-slate-400">Tekan ikon bagikan (kotak dengan panah ke atas) pada toolbar Safari.</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60">
                  <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 mt-0.5">
                    <PlusSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-slate-100">2. Pilih &apos;Add to Home Screen&apos;</strong>
                    <p className="text-slate-400">Gulir ke bawah dan pilih &ldquo;Tambah ke Layar Utama&rdquo; (Add to Home Screen).</p>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors shadow-lg"
              >
                Mengerti
              </button>
              </div>
            </div>
          </ModalPortal>
        )}
      </>
    );
  }

  // Fallback trigger modal button for all devices/browsers
  return (
    <>
      <button
        onClick={() => setShowModal(true)}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors ${className}`}
        title="Pasang Aplikasi di Perangkat (PWA)"
      >
        <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
        <span>Install App</span>
      </button>

      {showModal && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#12141A] border border-white/[0.12] p-6 shadow-2xl space-y-4 modal-enter">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-emerald-400" />
                Pasang di HP / Komputer
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-emerald-300">
                <p className="font-semibold text-emerald-200">Aplikasi PWA Siap Diinstal</p>
                <p className="mt-1 text-emerald-300/80">
                  Command Center Pribadi ini sudah mendukung standar Progressive Web App (PWA) lengkap dengan offline caching dan antarmuka mandiri.
                </p>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-400">
                <li><strong>Chrome/Edge (Android/PC)</strong>: Klik tombol titik tiga di browser &rarr; pilih <em>&ldquo;Install App&rdquo;</em> atau <em>&ldquo;Tambahkan ke Layar Utama&rdquo;</em>.</li>
                <li><strong>Safari (iOS/iPhone)</strong>: Klik tombol <em>Share &rarr; Add to Home Screen</em>.</li>
              </ul>
            </div>
            <button
              onClick={() => setShowModal(false)}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors shadow-lg"
            >
              Tutup
            </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  );
};
