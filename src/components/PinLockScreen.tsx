import React, { useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck } from 'lucide-react';
import { hashPin } from '../utils/storage';

interface PinLockScreenProps {
  organizationName: string;
  pinHash: string;
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  organizationName,
  pinHash,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isDefaultPin, setIsDefaultPin] = useState(false);

  useEffect(() => {
    let active = true;
    hashPin('1234').then((defaultH) => {
      if (active) {
        setIsDefaultPin(defaultH === pinHash);
      }
    });
    return () => {
      active = false;
    };
  }, [pinHash]);

  const verifyAndUnlock = async (candidate: string) => {
    const hashed = await hashPin(candidate);
    if (hashed === pinHash) {
      setError('');
      setPin('');
      onUnlock();
    } else {
      setError('Incorrect PIN. Please try again.');
      setPin('');
    }
  };

  const handleDigit = (digit: string) => {
    if (pin.length >= 6) return;
    setError('');
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      // Auto-check at 4 digits if it matches (still allow 5-6 digit PINs via Unlock button)
      hashPin(next).then((h) => {
        if (h === pinHash) {
          setError('');
          setPin('');
          onUnlock();
        }
      });
    }
  };

  const handleBackspace = () => {
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 4) {
      setError('Enter at least 4 digits.');
      return;
    }
    await verifyAndUnlock(pin);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Enter' && pin.length >= 4) {
        verifyAndUnlock(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="min-h-screen bg-[#111111] text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-800 bg-black p-6 sm:p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-neutral-700 bg-[#111111]">
            <Lock className="h-5 w-5 text-white" />
          </div>
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-white">
            Duty Roster Management
          </h1>
          <p className="mt-1 text-xs text-neutral-400">
            {organizationName} · Local Offline Vault
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6">
          <div className="flex items-center justify-center gap-3 py-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const filled = idx < pin.length;
              const hiddenExtra = idx >= 4 && pin.length <= 4;
              if (hiddenExtra) return null;
              return (
                <div
                  key={idx}
                  className={`h-3.5 w-3.5 rounded-full border transition-colors ${
                    filled
                      ? 'bg-white border-white'
                      : 'bg-transparent border-neutral-600'
                  }`}
                />
              );
            })}
          </div>

          {error ? (
            <p className="mt-1 min-h-[20px] text-center text-xs text-red-400" role="alert">
              {error}
            </p>
          ) : (
            <p className="mt-1 min-h-[20px] text-center text-xs text-neutral-500">
              Enter your 4–6 digit PIN to unlock
            </p>
          )}

          <div className="mt-5 grid grid-cols-3 gap-2.5">
            {keys.map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="min-h-[52px] rounded-xl border border-neutral-800 bg-[#111111] font-mono-tabular text-lg font-semibold text-white hover:bg-neutral-800 active:scale-[0.98] transition"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPin('');
                setError('');
              }}
              className="min-h-[52px] rounded-xl border border-neutral-800 bg-[#111111] text-xs font-medium text-neutral-300 hover:bg-neutral-800"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="min-h-[52px] rounded-xl border border-neutral-800 bg-[#111111] font-mono-tabular text-lg font-semibold text-white hover:bg-neutral-800 active:scale-[0.98] transition"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              className="min-h-[52px] flex items-center justify-center rounded-xl border border-neutral-800 bg-[#111111] text-neutral-300 hover:bg-neutral-800"
              aria-label="Delete digit"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>

          <button
            type="submit"
            disabled={pin.length < 4}
            className="mt-4 w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-black hover:bg-neutral-200 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <ShieldCheck className="h-4 w-4" />
            Unlock Workspace
          </button>
        </form>

        {isDefaultPin && (
          <div className="mt-5 border-t border-neutral-800 pt-4 text-center">
            <p className="text-xs text-neutral-400">
              Default initial PIN: <span className="font-mono-tabular font-semibold text-white">1234</span> · Change or disable in Settings
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
