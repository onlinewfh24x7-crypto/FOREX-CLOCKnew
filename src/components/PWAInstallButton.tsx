import React, { useState } from 'react';
import { Download, Smartphone, Monitor, X, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  showFallbackGuide?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  showFallbackGuide = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (!showFallbackGuide) return null;
    return (
      <span className="text-xs font-medium text-teal-400 whitespace-nowrap">
        Installed as App
      </span>
    );
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (!isInstallable && !isIOS && !showFallbackGuide) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400 ${
          compact
            ? 'min-h-[38px] px-3 py-1.5 text-xs bg-teal-500/15 text-teal-300 border border-teal-400/25 hover:bg-teal-500/25'
            : 'min-h-[42px] px-4 py-2 text-sm bg-teal-500 text-slate-950 hover:bg-teal-400'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{isInstallable ? 'Install App' : isIOS ? 'Install on iOS' : 'Install Guide'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl surface-panel-elevated p-6 shadow-2xl animate-panel-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="install-guide-title" className="text-lg font-semibold text-slate-100">
                  Install FOREX CLOCK
                </h3>
                <p className="mt-1 text-sm text-slate-400">
                  Run offline like a native app with instant access from your home screen or desktop.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm">
              <div className="pb-4 border-b border-slate-800/80">
                <div className="flex items-center gap-2 font-semibold text-slate-200">
                  <Smartphone className="w-4 h-4 text-teal-400" aria-hidden="true" />
                  <span>Android (Chrome / Edge)</span>
                </div>
                <ol className="mt-2 list-decimal list-inside space-y-1 text-slate-400">
                  <li>Open the browser menu (three dots in the top-right corner).</li>
                  <li>Tap <span className="text-slate-200 font-medium">Install app</span> or <span className="text-slate-200 font-medium">Add to Home screen</span>.</li>
                  <li>Confirm to launch FOREX CLOCK in standalone full-screen mode.</li>
                </ol>
              </div>

              <div className="pb-4 border-b border-slate-800/80">
                <div className="flex items-center gap-2 font-semibold text-slate-200">
                  <Share className="w-4 h-4 text-blue-400" aria-hidden="true" />
                  <span>iPhone &amp; iPad (Safari)</span>
                </div>
                <ol className="mt-2 list-decimal list-inside space-y-1 text-slate-400">
                  <li>Tap the <span className="text-slate-200 font-medium">Share</span> button in Safari&apos;s toolbar.</li>
                  <li>Scroll down and select <span className="text-slate-200 font-medium">Add to Home Screen</span>.</li>
                  <li>Tap <span className="text-slate-200 font-medium">Add</span> to pin the icon.</li>
                </ol>
              </div>

              <div>
                <div className="flex items-center gap-2 font-semibold text-slate-200">
                  <Monitor className="w-4 h-4 text-teal-400" aria-hidden="true" />
                  <span>Desktop (Chrome / Edge / Brave)</span>
                </div>
                <ol className="mt-2 list-decimal list-inside space-y-1 text-slate-400">
                  <li>Click the install icon on the right side of the address bar.</li>
                  <li>Or open the menu and choose <span className="text-slate-200 font-medium">Cast, save, and share → Install FOREX CLOCK</span>.</li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-slate-800 text-sm font-medium text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
