import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'full'
            ? 'w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-black bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#111111] transition-colors whitespace-nowrap shrink-0'
            : 'min-h-[40px] flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-[#F7F7F7] transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{isInstallable ? 'Install App' : isIOS ? 'Add to Home' : 'Install PWA'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-[#E5E5E5] bg-white p-6 text-black shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="pwa-install-title" className="text-lg font-semibold tracking-tight">
                  Install Duty Roster App
                </h3>
                <p className="mt-1 text-xs text-neutral-600">
                  Works 100% offline directly from your home screen.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-[#E5E5E5] text-black hover:bg-[#F7F7F7]"
                aria-label="Close install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm text-neutral-800 border-t border-[#E5E5E5] pt-4">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular text-xs font-semibold border border-[#E5E5E5] rounded px-1.5 py-0.5 bg-[#F7F7F7]">
                    1
                  </span>
                  <span>
                    Open this app in <strong>Safari</strong> and tap the{' '}
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Share className="w-3.5 h-3.5" /> Share
                    </span>{' '}
                    button in the browser toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular text-xs font-semibold border border-[#E5E5E5] rounded px-1.5 py-0.5 bg-[#F7F7F7]">
                    2
                  </span>
                  <span>
                    Scroll down and select <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular text-xs font-semibold border border-[#E5E5E5] rounded px-1.5 py-0.5 bg-[#F7F7F7]">
                    3
                  </span>
                  <span>
                    Tap <strong>Add</strong> to launch in standalone full-screen mode.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm text-neutral-800 border-t border-[#E5E5E5] pt-4">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular text-xs font-semibold border border-[#E5E5E5] rounded px-1.5 py-0.5 bg-[#F7F7F7]">
                    1
                  </span>
                  <span>
                    In <strong>Chrome</strong> or <strong>Edge</strong>, open the browser menu (three
                    dots) or address bar install icon.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono-tabular text-xs font-semibold border border-[#E5E5E5] rounded px-1.5 py-0.5 bg-[#F7F7F7]">
                    2
                  </span>
                  <span>
                    Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#111111]"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
