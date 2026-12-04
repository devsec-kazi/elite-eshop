import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-white/20 text-xs font-medium text-white hover:border-[#C59B38] transition-colors active:scale-95"
      >
        <Download className="w-3.5 h-3.5 text-[#C59B38]" aria-hidden="true" />
        <span>Add to home screen</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-white/20 text-xs font-medium text-white hover:border-[#C59B38] transition-colors active:scale-95"
        >
          <Download className="w-3.5 h-3.5 text-[#C59B38]" aria-hidden="true" />
          <span>Add to home screen</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-lg bg-white text-[#0B1B2B] p-6 shadow-xl space-y-4">
              <h3 className="font-serif text-lg font-semibold">Add to Home Screen</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari.<br />
                2. Tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-lg bg-[#0B1B2B] text-white text-sm font-medium"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
