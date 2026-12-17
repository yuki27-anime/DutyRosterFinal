import React, { useState } from 'react';
import { CheckCircle2, Lock, Save, Trash2, Upload } from 'lucide-react';
import { AppSettings } from '../types/roster';
import { hashPin } from '../utils/storage';
import { DutyLegend } from '../components/DutyLegend';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface SettingsPageProps {
  settings: AppSettings;
  storageMode: 'indexeddb' | 'localstorage';
  onSaveSettings: (updated: AppSettings) => Promise<void>;
  onLockNow: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  storageMode,
  onSaveSettings,
  onLockNow,
}) => {
  const [orgName, setOrgName] = useState(settings.organizationName);
  const [preparedBy, setPreparedBy] = useState(settings.defaultPreparedBy);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(settings.logoDataUrl);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // PIN management state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);
  const [confirmDisablePin, setConfirmDisablePin] = useState(false);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings({
      ...settings,
      organizationName: orgName.trim() || 'Duty Operations',
      defaultPreparedBy: preparedBy.trim() || 'Supervisor',
      logoDataUrl,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice('Organization preferences saved offline.');
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);

    if (settings.pinEnabled && settings.pinHash) {
      const currHashed = await hashPin(currentPin);
      if (currHashed !== settings.pinHash) {
        setPinMsg({ type: 'error', text: 'Current PIN is incorrect.' });
        return;
      }
    }

    if (!/^\d{4,6}$/.test(newPin)) {
      setPinMsg({ type: 'error', text: 'New PIN must be 4 to 6 numeric digits.' });
      return;
    }

    if (newPin !== confirmPin) {
      setPinMsg({ type: 'error', text: 'New PIN and confirmation do not match.' });
      return;
    }

    const nextHash = await hashPin(newPin);
    await onSaveSettings({
      ...settings,
      pinEnabled: true,
      pinHash: nextHash,
      updatedAt: new Date().toISOString(),
    });
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setPinMsg({ type: 'ok', text: 'Local PIN updated and active.' });
  };

  const handleDisablePinConfirmed = async () => {
    await onSaveSettings({
      ...settings,
      pinEnabled: false,
      updatedAt: new Date().toISOString(),
    });
    setConfirmDisablePin(false);
    setPinMsg({ type: 'ok', text: 'PIN lock disabled.' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#E5E5E5] pb-5">
        <div>
          <p className="text-xs font-medium text-neutral-500">
            Organization Branding, PIN Security &amp; Offline Storage ({storageMode === 'indexeddb' ? 'IndexedDB Active' : 'localStorage Fallback'})
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-black">
            Settings
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <PWAInstallButton variant="compact" />
          {settings.pinEnabled && settings.pinHash && (
            <button
              type="button"
              onClick={onLockNow}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-black px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#111111]"
            >
              <Lock className="h-3.5 w-3.5" />
              Lock App Now
            </button>
          )}
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-black bg-[#F7F7F7] px-4 py-2.5 text-xs font-medium text-black">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Organization & PDF Defaults */}
        <form
          onSubmit={handleSaveGeneral}
          className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-black">
            Organization &amp; Report Defaults
          </h2>

          <div>
            <label htmlFor="set-org" className="block text-xs font-semibold text-neutral-700">
              Organization Name
            </label>
            <input
              id="set-org"
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="set-prep" className="block text-xs font-semibold text-neutral-700">
              Default &ldquo;Prepared By&rdquo;
            </label>
            <input
              id="set-prep"
              type="text"
              value={preparedBy}
              onChange={(e) => setPreparedBy(e.target.value)}
              className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-neutral-700">
              Optional Organization Logo (Printed on Vector PDFs)
            </span>
            <div className="mt-2 flex items-center gap-3">
              {logoDataUrl ? (
                <img
                  src={logoDataUrl}
                  alt="Organization logo preview"
                  className="h-14 w-14 rounded-lg border border-[#E5E5E5] object-contain bg-[#F7F7F7] p-1"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-[#E5E5E5] bg-[#F7F7F7] text-[10px] text-neutral-500 text-center">
                  No Logo
                </div>
              )}

              <label className="min-h-[40px] cursor-pointer inline-flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-black hover:bg-[#F7F7F7]">
                <Upload className="h-3.5 w-3.5" />
                Upload PNG / JPG
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handleLogoUpload}
                  className="sr-only"
                />
              </label>

              {logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setLogoDataUrl(null)}
                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] px-3 py-2 text-xs font-medium text-neutral-600 hover:text-black"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#111111]"
          >
            <Save className="h-4 w-4" />
            Save Organization Settings
          </button>
        </form>

        {/* PIN Security Management */}
        <form
          onSubmit={handleUpdatePin}
          className="rounded-xl border border-[#E5E5E5] bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-black">Local PIN Lock</h2>
            <span className="text-xs font-semibold text-neutral-600">
              {settings.pinEnabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>

          {settings.pinEnabled && settings.pinHash && (
            <div>
              <label htmlFor="pin-curr" className="block text-xs font-semibold text-neutral-700">
                Current PIN
              </label>
              <input
                id="pin-curr"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                placeholder="Enter current PIN"
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 font-mono-tabular text-sm text-black focus:border-black focus:outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pin-new" className="block text-xs font-semibold text-neutral-700">
                New PIN (4–6 digits)
              </label>
              <input
                id="pin-new"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="4–6 digits"
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 font-mono-tabular text-sm text-black focus:border-black focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="pin-conf" className="block text-xs font-semibold text-neutral-700">
                Confirm New PIN
              </label>
              <input
                id="pin-conf"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Repeat PIN"
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 font-mono-tabular text-sm text-black focus:border-black focus:outline-none"
              />
            </div>
          </div>

          {pinMsg && (
            <p
              className={`rounded-lg border p-3 text-xs font-medium ${
                pinMsg.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : 'border-black bg-[#F7F7F7] text-black'
              }`}
            >
              {pinMsg.text}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#111111]"
            >
              <Lock className="h-4 w-4" />
              {settings.pinEnabled ? 'Update PIN' : 'Enable PIN Lock'}
            </button>

            {settings.pinEnabled && (
              <button
                type="button"
                onClick={() => setConfirmDisablePin(true)}
                className="min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-sm font-medium text-black hover:bg-[#F7F7F7]"
              >
                Disable PIN
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Permanent Assignment Legend */}
      <DutyLegend />

      <ConfirmDialog
        open={confirmDisablePin}
        title="Disable Local PIN Lock?"
        message="Disabling the PIN lock allows anyone opening this app on this device to view and edit rosters immediately without entering a PIN."
        confirmLabel="Disable PIN"
        destructive
        onConfirm={handleDisablePinConfirmed}
        onCancel={() => setConfirmDisablePin(false)}
      />
    </div>
  );
};
