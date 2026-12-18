import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  FileSpreadsheet,
  FileText,
  History,
  LayoutDashboard,
  Lock,
  Menu,
  Settings as SettingsIcon,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AppSettings,
  AuditLogEntry,
  MonthlyRoster,
  PageKey,
  StaffMember,
} from './types/roster';
import {
  appendAuditLogs,
  createSnapshotFromStaff,
  getAllAuditLogs,
  getAllRosters,
  getAllStaff,
  initializeAndSeedIfEmpty,
  saveAppSettings,
  saveRoster,
  saveStaffMember,
} from './utils/storage';
import { formatRosterId } from './utils/rosterCalculations';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { PWAInstallButton } from './components/PWAInstallButton';
import { PinLockScreen } from './components/PinLockScreen';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardPage } from './pages/DashboardPage';
import { StaffPage } from './pages/StaffPage';
import { DutyRosterPage } from './pages/DutyRosterPage';
import { DailyAnalysisPage } from './pages/DailyAnalysisPage';
import { MonthlyAnalysisPage } from './pages/MonthlyAnalysisPage';
import { ReportsPage } from './pages/ReportsPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';

interface NavItem {
  key: PageKey;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
  },
  {
    key: 'roster',
    label: 'Duty Roster',
    shortLabel: 'Roster',
    icon: <Calendar className="h-4 w-4 shrink-0" />,
  },
  {
    key: 'staff',
    label: 'Staff Management',
    shortLabel: 'Staff',
    icon: <Users className="h-4 w-4 shrink-0" />,
  },
  {
    key: 'daily',
    label: 'Daily Analysis',
    shortLabel: 'Daily',
    icon: <CalendarDays className="h-4 w-4 shrink-0" />,
  },
  {
    key: 'monthly',
    label: 'Monthly Analysis',
    shortLabel: 'Monthly',
    icon: <FileSpreadsheet className="h-4 w-4 shrink-0" />,
  },
  {
    key: 'reports',
    label: 'PDF Reports',
    shortLabel: 'Reports',
    icon: <FileText className="h-4 w-4 shrink-0" />,
  },
  {
    key: 'history',
    label: 'History & Audit',
    shortLabel: 'History',
    icon: <History className="h-4 w-4 shrink-0" />,
  },
  {
    key: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    icon: <SettingsIcon className="h-4 w-4 shrink-0" />,
  },
];

const MOBILE_PRIMARY_KEYS: PageKey[] = ['dashboard', 'roster', 'daily', 'monthly'];

export default function App() {
  const isOnline = useOnlineStatus();

  const [loading, setLoading] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [storageMode, setStorageMode] = useState<'indexeddb' | 'localstorage'>('indexeddb');

  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [rosters, setRosters] = useState<MonthlyRoster[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [selectedRosterId, setSelectedRosterId] = useState<string>('');
  const [showMobileMore, setShowMobileMore] = useState(false);

  const [rosterHasUnsaved, setRosterHasUnsaved] = useState(false);
  const [pendingNavTarget, setPendingNavTarget] = useState<{
    page: PageKey;
    rosterId?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    initializeAndSeedIfEmpty().then((data) => {
      if (!active) return;
      setStaff(data.staff);
      setRosters(data.rosters);
      setAuditLogs(data.auditLogs);
      setSettings(data.settings);
      setStorageMode(data.storageMode);
      if (data.rosters.length > 0) {
        const now = new Date();
        const currentId = formatRosterId(now.getFullYear(), now.getMonth() + 1);
        const matchCurrent = data.rosters.find((r) => r.id === currentId);
        setSelectedRosterId(matchCurrent ? matchCurrent.id : data.rosters[0].id);
      }
      if (!data.settings.pinEnabled || !data.settings.pinHash) {
        setUnlocked(true);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleNavigate = (page: PageKey, rosterId?: string) => {
    setShowMobileMore(false);
    if (activePage === 'roster' && page !== 'roster' && rosterHasUnsaved) {
      setPendingNavTarget({ page, rosterId });
      return;
    }
    if (rosterId) setSelectedRosterId(rosterId);
    setActivePage(page);
  };

  const handleConfirmDiscardAndNavigate = () => {
    if (!pendingNavTarget) return;
    setRosterHasUnsaved(false);
    if (pendingNavTarget.rosterId) {
      setSelectedRosterId(pendingNavTarget.rosterId);
    }
    setActivePage(pendingNavTarget.page);
    setPendingNavTarget(null);
  };

  const handleSaveStaff = async (member: StaffMember) => {
    await saveStaffMember(member);
    const [updatedStaff, updatedRosters] = await Promise.all([
      getAllStaff(),
      getAllRosters(),
    ]);
    setStaff(updatedStaff);
    setRosters(updatedRosters);
  };

  const handleSaveRosterWithAudit = async (
    updatedRoster: MonthlyRoster,
    newAuditEntries: AuditLogEntry[]
  ) => {
    await saveRoster(updatedRoster);
    await appendAuditLogs(newAuditEntries);
    const [nextRosters, nextLogs] = await Promise.all([getAllRosters(), getAllAuditLogs()]);
    setRosters(nextRosters);
    setAuditLogs(nextLogs);
    setRosterHasUnsaved(false);
  };

  const handleCreateRoster = async (year: number, month: number): Promise<MonthlyRoster> => {
    const id = formatRosterId(year, month);
    const nowIso = new Date().toISOString();
    const activeSnapshots = staff.filter((s) => s.active).map(createSnapshotFromStaff);
    const freshRoster: MonthlyRoster = {
      id,
      year,
      month,
      status: 'draft',
      staffSnapshots: activeSnapshots,
      assignments: {},
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await saveRoster(freshRoster);
    const nextRosters = await getAllRosters();
    setRosters(nextRosters);
    setSelectedRosterId(freshRoster.id);
    return freshRoster;
  };

  const handleSaveSettings = async (updated: AppSettings) => {
    await saveAppSettings(updated);
    setSettings(updated);
  };

  if (loading || !settings) {
    return (
      <div className="min-h-screen bg-white text-black flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-8 w-8 rounded-lg border-2 border-black border-t-transparent animate-spin" />
          <p className="text-xs font-medium text-neutral-600">Loading offline workspace...</p>
        </div>
      </div>
    );
  }

  if (settings.pinEnabled && settings.pinHash && !unlocked) {
    return (
      <PinLockScreen
        organizationName={settings.organizationName}
        pinHash={settings.pinHash}
        onUnlock={() => setUnlocked(true)}
      />
    );
  }

  const activeNavMeta = ALL_NAV_ITEMS.find((n) => n.key === activePage) ?? ALL_NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#F7F7F7] text-black flex flex-col lg:flex-row">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E5E5E5] bg-white z-30">
        <div className="flex items-center gap-3 border-b border-[#E5E5E5] px-5 py-4">
          {settings.logoDataUrl ? (
            <img
              src={settings.logoDataUrl}
              alt="Organization logo"
              className="h-9 w-9 rounded-lg border border-[#E5E5E5] object-contain bg-white p-0.5 shrink-0"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-black text-white font-display text-xs font-bold shrink-0">
              DR
            </div>
          )}
          <div className="min-w-0">
            <span className="block text-sm font-bold tracking-tight text-black truncate">
              Duty Roster
            </span>
            <span className="block text-[11px] text-neutral-500 truncate">
              {settings.organizationName}
            </span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Main Navigation">
          {ALL_NAV_ITEMS.map((item) => {
            const isActive = activePage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNavigate(item.key)}
                className={`w-full min-h-[42px] flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-black text-white'
                    : 'text-neutral-700 hover:bg-[#F7F7F7] hover:text-black'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E5E5E5] p-3 space-y-2">
          {!isOnline && (
            <div className="flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] px-3 py-2 text-xs font-medium text-black">
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              <span>Offline Mode Active</span>
            </div>
          )}
          <PWAInstallButton variant="full" />
          {settings.pinEnabled && settings.pinHash && (
            <button
              type="button"
              onClick={() => setUnlocked(false)}
              className="w-full min-h-[42px] flex items-center justify-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-[#F7F7F7] transition-colors"
            >
              <Lock className="h-3.5 w-3.5" />
              Lock App
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Bar (48px, <= 15% combined with bottom bar) */}
      <header className="lg:hidden sticky top-0 z-30 h-12 pt-safe border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-black text-white font-display text-[11px] font-bold shrink-0">
            DR
          </div>
          <span className="text-sm font-bold tracking-tight text-black truncate">
            {activeNavMeta.label}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isOnline && (
            <span
              className="inline-flex items-center gap-1 rounded border border-[#E5E5E5] bg-[#F7F7F7] px-2 py-1 text-[10px] font-semibold text-black"
              title="Offline Mode"
            >
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          )}
          <PWAInstallButton variant="compact" />
          {settings.pinEnabled && settings.pinHash && (
            <button
              type="button"
              onClick={() => setUnlocked(false)}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-[#E5E5E5] bg-white text-black hover:bg-[#F7F7F7]"
              aria-label="Lock App"
            >
              <Lock className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-10">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          {activePage === 'dashboard' && (
            <DashboardPage
              staff={staff}
              rosters={rosters}
              selectedRosterId={selectedRosterId}
              onSelectRoster={setSelectedRosterId}
              auditLogs={auditLogs}
              onNavigate={(p) => handleNavigate(p)}
            />
          )}

          {activePage === 'roster' && (
            <DutyRosterPage
              staff={staff}
              rosters={rosters}
              selectedRosterId={selectedRosterId}
              settings={settings}
              onSelectRoster={setSelectedRosterId}
              onSaveRosterWithAudit={handleSaveRosterWithAudit}
              onCreateRoster={handleCreateRoster}
              onUnsavedStateChange={setRosterHasUnsaved}
            />
          )}

          {activePage === 'staff' && (
            <StaffPage staff={staff} onSaveStaff={handleSaveStaff} />
          )}

          {activePage === 'daily' && (
            <DailyAnalysisPage
              staff={staff}
              rosters={rosters}
              selectedRosterId={selectedRosterId}
              onSelectRoster={setSelectedRosterId}
            />
          )}

          {activePage === 'monthly' && (
            <MonthlyAnalysisPage
              staff={staff}
              rosters={rosters}
              selectedRosterId={selectedRosterId}
              onSelectRoster={setSelectedRosterId}
            />
          )}

          {activePage === 'reports' && (
            <ReportsPage
              staff={staff}
              rosters={rosters}
              selectedRosterId={selectedRosterId}
              onSelectRoster={setSelectedRosterId}
              settings={settings}
            />
          )}

          {activePage === 'history' && (
            <HistoryPage
              staff={staff}
              rosters={rosters}
              auditLogs={auditLogs}
              settings={settings}
              onSelectRosterAndNavigate={(rId, page) => handleNavigate(page, rId)}
            />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              settings={settings}
              storageMode={storageMode}
              onSaveSettings={handleSaveSettings}
              onLockNow={() => setUnlocked(false)}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (56px) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#E5E5E5] bg-white/95 backdrop-blur-md pb-safe"
        aria-label="Mobile Bottom Navigation"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {MOBILE_PRIMARY_KEYS.map((key) => {
            const item = ALL_NAV_ITEMS.find((n) => n.key === key)!;
            const isActive = activePage === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleNavigate(key)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive ? 'text-black font-semibold' : 'text-neutral-500 hover:text-black'
                }`}
              >
                <span
                  className={`flex items-center justify-center rounded-md px-2 py-0.5 ${
                    isActive ? 'bg-black text-white' : ''
                  }`}
                >
                  {item.icon}
                </span>
                <span className="text-[10px] tracking-tight leading-none">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowMobileMore(true)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
              !MOBILE_PRIMARY_KEYS.includes(activePage)
                ? 'text-black font-semibold'
                : 'text-neutral-500 hover:text-black'
            }`}
          >
            <span
              className={`flex items-center justify-center rounded-md px-2 py-0.5 ${
                !MOBILE_PRIMARY_KEYS.includes(activePage) ? 'bg-black text-white' : ''
              }`}
            >
              <Menu className="h-4 w-4" />
            </span>
            <span className="text-[10px] tracking-tight leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet for Staff, Reports, History, Settings */}
      {showMobileMore && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/50"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowMobileMore(false)}
        >
          <div
            className="w-full rounded-t-2xl border-t border-[#E5E5E5] bg-white p-5 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-300" />
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
              <div>
                <h2 className="text-base font-bold text-black">All Sections</h2>
                <p className="text-xs text-neutral-500">{settings.organizationName}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowMobileMore(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-[#F7F7F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {ALL_NAV_ITEMS.filter((i) => !MOBILE_PRIMARY_KEYS.includes(i.key)).map((item) => {
                const isActive = activePage === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavigate(item.key)}
                    className={`min-h-[48px] flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'border-black bg-black text-white'
                        : 'border-[#E5E5E5] bg-[#F7F7F7] text-black hover:bg-white'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Roster Navigation Guard */}
      <ConfirmDialog
        open={!!pendingNavTarget}
        title="Unsaved Roster Changes"
        message="You have unsaved edits in the Duty Roster grid. Leaving this page will discard your pending edits."
        confirmLabel="Discard & Leave"
        destructive
        onConfirm={handleConfirmDiscardAndNavigate}
        onCancel={() => setPendingNavTarget(null)}
      />
    </div>
  );
}
