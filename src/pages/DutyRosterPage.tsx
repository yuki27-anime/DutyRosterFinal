import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Eraser,
  FileDown,
  Plus,
  RotateCcw,
  Save,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AppSettings,
  AuditLogEntry,
  DUTY_DEFINITIONS,
  DutyCode,
  MonthlyRoster,
  RosterAssignments,
  StaffMember,
} from '../types/roster';
import {
  calculateRosterSummary,
  formatDayMonthShort,
  formatMonthYear,
  formatRosterId,
  getMonthName,
  resolveRosterStaffSnapshots,
} from '../utils/rosterCalculations';
import { generateRosterOnlyPDF } from '../utils/pdfGenerator';
import { createSnapshotFromStaff } from '../utils/storage';
import { DutyBadge, DutyLegend } from '../components/DutyLegend';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface DutyRosterPageProps {
  staff: StaffMember[];
  rosters: MonthlyRoster[];
  selectedRosterId: string;
  settings: AppSettings;
  onSelectRoster: (rosterId: string) => void;
  onSaveRosterWithAudit: (
    updatedRoster: MonthlyRoster,
    newAuditEntries: AuditLogEntry[]
  ) => Promise<void>;
  onCreateRoster: (year: number, month: number) => Promise<MonthlyRoster>;
  onUnsavedStateChange: (hasUnsaved: boolean) => void;
}

interface ActiveCell {
  staffId: string;
  staffName: string;
  employeeId: string;
  day: number;
  dateIso: string;
  weekdayFull: string;
  isSunday: boolean;
}

export const DutyRosterPage: React.FC<DutyRosterPageProps> = ({
  staff,
  rosters,
  selectedRosterId,
  settings,
  onSelectRoster,
  onSaveRosterWithAudit,
  onCreateRoster,
  onUnsavedStateChange,
}) => {
  const baseRoster = rosters.find((r) => r.id === selectedRosterId) ?? rosters[0] ?? null;

  const [draftAssignments, setDraftAssignments] = useState<RosterAssignments>({});
  const [draftSnapshots, setDraftSnapshots] = useState(baseRoster?.staffSnapshots ?? []);
  const [activeCell, setActiveCell] = useState<ActiveCell | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // New month/year creator modal
  const now = new Date();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newYear, setNewYear] = useState(now.getFullYear());
  const [newMonth, setNewMonth] = useState(now.getMonth() + 1);
  const [createError, setCreateError] = useState('');

  // Confirmation dialogs
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [pendingSwitchRosterId, setPendingSwitchRosterId] = useState<string | null>(null);
  const [confirmPublishIncomplete, setConfirmPublishIncomplete] = useState(false);
  const [confirmSaveBeforePdf, setConfirmSaveBeforePdf] = useState(false);

  // Swap Duty modal state
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [swapStaff1Id, setSwapStaff1Id] = useState('');
  const [swapDay1, setSwapDay1] = useState(1);
  const [swapStaff2Id, setSwapStaff2Id] = useState('');
  const [swapDay2, setSwapDay2] = useState(1);
  const [swapError, setSwapError] = useState('');

  // Sync local draft state whenever selected baseRoster changes
  useEffect(() => {
    if (baseRoster) {
      setDraftAssignments(structuredClone(baseRoster.assignments));
      setDraftSnapshots(structuredClone(baseRoster.staffSnapshots));
      setActiveCell(null);
      setFeedbackMsg(null);
    } else {
      setDraftAssignments({});
      setDraftSnapshots([]);
    }
  }, [baseRoster?.id, baseRoster?.updatedAt]);

  const resolvedDraftSnapshots = useMemo(() => {
    if (!baseRoster) return [];
    return resolveRosterStaffSnapshots(
      { ...baseRoster, staffSnapshots: draftSnapshots },
      staff
    ).staffSnapshots;
  }, [baseRoster, draftSnapshots, staff]);

  // Compute pending changes diff for unsaved indicator and immutable audit logs
  const pendingDiffs = useMemo(() => {
    if (!baseRoster) return [];
    const diffs: Array<{
      staffId: string;
      employeeId: string;
      staffName: string;
      day: number;
      previousCode: DutyCode | null;
      newCode: DutyCode | null;
    }> = [];

    for (const snap of resolvedDraftSnapshots) {
      const origRow = baseRoster.assignments[snap.staffId] ?? {};
      const currRow = draftAssignments[snap.staffId] ?? {};
      const allDays = new Set<number>([
        ...Object.keys(origRow).map(Number),
        ...Object.keys(currRow).map(Number),
      ]);
      for (const day of allDays) {
        const prev = origRow[day] ?? null;
        const next = currRow[day] ?? null;
        if (prev !== next) {
          diffs.push({
            staffId: snap.staffId,
            employeeId: snap.employeeId,
            staffName: snap.name,
            day,
            previousCode: prev,
            newCode: next,
          });
        }
      }
    }
    return diffs;
  }, [baseRoster, draftAssignments, resolvedDraftSnapshots]);

  const snapshotsChanged = useMemo(() => {
    if (!baseRoster) return false;
    return draftSnapshots.length !== baseRoster.staffSnapshots.length;
  }, [baseRoster, draftSnapshots]);

  const hasUnsavedChanges = pendingDiffs.length > 0 || snapshotsChanged;

  useEffect(() => {
    onUnsavedStateChange(hasUnsavedChanges);
  }, [hasUnsavedChanges, onUnsavedStateChange]);

  const workingRoster: MonthlyRoster | null = useMemo(() => {
    if (!baseRoster) return null;
    return {
      ...baseRoster,
      staffSnapshots: resolvedDraftSnapshots,
      assignments: draftAssignments,
    };
  }, [baseRoster, resolvedDraftSnapshots, draftAssignments]);

  const summary = useMemo(
    () => (workingRoster ? calculateRosterSummary(workingRoster, staff) : null),
    [workingRoster, staff]
  );

  // Active staff not yet in this roster
  const missingActiveStaff = useMemo(() => {
    const existingIds = new Set(draftSnapshots.map((s) => s.staffId));
    return staff.filter((s) => s.active && !existingIds.has(s.id));
  }, [staff, draftSnapshots]);

  const handleAssignCode = (code: DutyCode | null) => {
    if (!activeCell) return;
    setDraftAssignments((prev) => {
      const next = { ...prev };
      const row = { ...(next[activeCell.staffId] ?? {}) };
      if (code === null) {
        delete row[activeCell.day];
      } else {
        row[activeCell.day] = code;
      }
      next[activeCell.staffId] = row;
      return next;
    });
    setActiveCell(null);
  };

  const handleAddMissingStaff = () => {
    if (missingActiveStaff.length === 0) return;
    const newSnaps = missingActiveStaff.map(createSnapshotFromStaff);
    setDraftSnapshots((prev) => [...prev, ...newSnaps]);
    setFeedbackMsg(`Added ${newSnaps.length} active staff member(s) to grid. Save to persist.`);
  };

  const buildAuditEntries = (roster: MonthlyRoster): AuditLogEntry[] => {
    const nowIso = new Date().toISOString();
    const mm = String(roster.month).padStart(2, '0');
    return pendingDiffs.map((d, idx) => ({
      id: `aud-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      rosterId: roster.id,
      year: roster.year,
      month: roster.month,
      day: d.day,
      dateIso: `${roster.year}-${mm}-${String(d.day).padStart(2, '0')}`,
      staffId: d.staffId,
      employeeId: d.employeeId,
      staffName: d.staffName,
      previousCode: d.previousCode,
      newCode: d.newCode,
      timestamp: nowIso,
    }));
  };

  const persistRoster = async (
    targetStatus: 'draft' | 'published'
  ): Promise<MonthlyRoster | null> => {
    if (!baseRoster) return null;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const updatedRoster: MonthlyRoster = {
        ...baseRoster,
        status: targetStatus,
        staffSnapshots: resolvedDraftSnapshots,
        assignments: draftAssignments,
        updatedAt: nowIso,
        publishedAt:
          targetStatus === 'published'
            ? baseRoster.publishedAt ?? nowIso
            : baseRoster.publishedAt,
      };
      const auditEntries = buildAuditEntries(updatedRoster);
      await onSaveRosterWithAudit(updatedRoster, auditEntries);
      setFeedbackMsg(
        targetStatus === 'published'
          ? `Roster published (${auditEntries.length} change(s) logged).`
          : `Draft saved (${auditEntries.length} change(s) logged).`
      );
      return updatedRoster;
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdfClick = () => {
    if (!baseRoster) return;
    if (hasUnsavedChanges) {
      setConfirmSaveBeforePdf(true);
      return;
    }
    const filename = generateRosterOnlyPDF(baseRoster, settings, undefined, staff);
    setFeedbackMsg(`Downloaded ${filename}.`);
  };

  const handleSaveAndDownloadPdf = async () => {
    setConfirmSaveBeforePdf(false);
    if (!baseRoster) return;
    const savedRoster = await persistRoster(baseRoster.status);
    if (!savedRoster) return;
    const filename = generateRosterOnlyPDF(savedRoster, settings, undefined, staff);
    setFeedbackMsg(`Changes saved and downloaded ${filename}.`);
  };

  const handlePublishClick = () => {
    if (!summary) return;
    if (summary.incompleteCells > 0) {
      setConfirmPublishIncomplete(true);
      return;
    }
    persistRoster('published');
  };

  const handleAttemptSwitchRoster = (targetId: string) => {
    if (targetId === baseRoster?.id) return;
    if (hasUnsavedChanges) {
      setPendingSwitchRosterId(targetId);
      setConfirmDiscard(true);
    } else {
      onSelectRoster(targetId);
    }
  };

  const handleDiscardConfirmed = () => {
    if (baseRoster) {
      setDraftAssignments(structuredClone(baseRoster.assignments));
      setDraftSnapshots(structuredClone(baseRoster.staffSnapshots));
    }
    setConfirmDiscard(false);
    if (pendingSwitchRosterId) {
      onSelectRoster(pendingSwitchRosterId);
      setPendingSwitchRosterId(null);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = formatRosterId(newYear, newMonth);
    const exists = rosters.find((r) => r.id === targetId);
    if (exists) {
      setCreateError(
        `A roster for ${formatMonthYear(newYear, newMonth)} already exists (${exists.status}). Duplicate month/year rosters are prevented.`
      );
      return;
    }
    const created = await onCreateRoster(newYear, newMonth);
    setShowCreateModal(false);
    setCreateError('');
    onSelectRoster(created.id);
  };

  const openSwapModal = () => {
    if (resolvedDraftSnapshots.length === 0 || !summary) return;
    setSwapStaff1Id(resolvedDraftSnapshots[0].staffId);
    setSwapStaff2Id(
      resolvedDraftSnapshots[1]?.staffId ?? resolvedDraftSnapshots[0].staffId
    );
    setSwapDay1(1);
    setSwapDay2(1);
    setSwapError('');
    setShowSwapModal(true);
  };

  const swapStaff1 = resolvedDraftSnapshots.find((s) => s.staffId === swapStaff1Id) ?? null;
  const swapStaff2 = resolvedDraftSnapshots.find((s) => s.staffId === swapStaff2Id) ?? null;
  const swapCode1: DutyCode | null = swapStaff1
    ? draftAssignments[swapStaff1.staffId]?.[swapDay1] ?? null
    : null;
  const swapCode2: DutyCode | null = swapStaff2
    ? draftAssignments[swapStaff2.staffId]?.[swapDay2] ?? null
    : null;

  const handleConfirmSwap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!baseRoster || !swapStaff1 || !swapStaff2) return;

    if (swapStaff1.staffId === swapStaff2.staffId && swapDay1 === swapDay2) {
      setSwapError('Select two different employees or two different dates to swap.');
      return;
    }

    if (swapCode1 === swapCode2) {
      setSwapError('Both selected cells currently have the exact same duty assignment.');
      return;
    }

    setSaving(true);
    try {
      const nextAssignments: RosterAssignments = structuredClone(draftAssignments);
      const row1 = { ...(nextAssignments[swapStaff1.staffId] ?? {}) };
      if (swapCode2 === null) {
        delete row1[swapDay1];
      } else {
        row1[swapDay1] = swapCode2;
      }
      nextAssignments[swapStaff1.staffId] = row1;

      const row2 = { ...(nextAssignments[swapStaff2.staffId] ?? {}) };
      if (swapCode1 === null) {
        delete row2[swapDay2];
      } else {
        row2[swapDay2] = swapCode1;
      }
      nextAssignments[swapStaff2.staffId] = row2;

      const nowIso = new Date().toISOString();
      const mm = String(baseRoster.month).padStart(2, '0');
      const dateIso1 = `${baseRoster.year}-${mm}-${String(swapDay1).padStart(2, '0')}`;
      const dateIso2 = `${baseRoster.year}-${mm}-${String(swapDay2).padStart(2, '0')}`;
      const short1 = formatDayMonthShort(swapDay1, baseRoster.month);
      const short2 = formatDayMonthShort(swapDay2, baseRoster.month);
      const label1Prev = swapCode1 ?? '—';
      const label2Prev = swapCode2 ?? '—';
      const summaryText = `SWAP: ${swapStaff1.name} (${short1}: ${label1Prev} → ${label2Prev}) ⇄ ${swapStaff2.name} (${short2}: ${label2Prev} → ${label1Prev})`;

      // Preserve any other pending cell edits in audit log without double-logging swapped cells
      const otherEditEntries: AuditLogEntry[] = pendingDiffs
        .filter(
          (d) =>
            !(d.staffId === swapStaff1.staffId && d.day === swapDay1) &&
            !(d.staffId === swapStaff2.staffId && d.day === swapDay2)
        )
        .map((d, idx) => ({
          id: `aud-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          rosterId: baseRoster.id,
          year: baseRoster.year,
          month: baseRoster.month,
          day: d.day,
          dateIso: `${baseRoster.year}-${mm}-${String(d.day).padStart(2, '0')}`,
          staffId: d.staffId,
          employeeId: d.employeeId,
          staffName: d.staffName,
          previousCode: d.previousCode,
          newCode: d.newCode,
          timestamp: nowIso,
          actionType: 'edit',
        }));

      const swapAuditEntry: AuditLogEntry = {
        id: `aud-swap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        rosterId: baseRoster.id,
        year: baseRoster.year,
        month: baseRoster.month,
        day: swapDay1,
        dateIso: dateIso1,
        staffId: swapStaff1.staffId,
        employeeId: swapStaff1.employeeId,
        staffName: swapStaff1.name,
        previousCode: swapCode1,
        newCode: swapCode2,
        timestamp: nowIso,
        actionType: 'swap',
        swapId: `swp-${Date.now()}`,
        swapPartner: {
          staffId: swapStaff2.staffId,
          employeeId: swapStaff2.employeeId,
          staffName: swapStaff2.name,
          day: swapDay2,
          dateIso: dateIso2,
          previousCode: swapCode2,
          newCode: swapCode1,
        },
        summaryText,
      };

      const updatedRoster: MonthlyRoster = {
        ...baseRoster,
        staffSnapshots: resolvedDraftSnapshots,
        assignments: nextAssignments,
        updatedAt: nowIso,
      };

      await onSaveRosterWithAudit(updatedRoster, [...otherEditEntries, swapAuditEntry]);
      setDraftAssignments(nextAssignments);
      setShowSwapModal(false);
      setFeedbackMsg(summaryText);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Page Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E5E5E5] pb-4">
        <div>
          <p className="text-xs font-medium text-neutral-500">
            Interactive Shift Grid · {baseRoster ? (baseRoster.status === 'published' ? 'Published (Editable with Audit Trail)' : 'Draft') : 'No Roster'}
            {summary ? ` · ${summary.daysInMonth} days · ${summary.sundayCount} Sundays` : ''}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-black">
              Duty Roster
            </h1>
            {hasUnsavedChanges && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-black bg-black px-2.5 py-1 text-xs font-semibold text-white">
                <AlertCircle className="h-3.5 w-3.5" />
                Unsaved Changes ({pendingDiffs.length + (snapshotsChanged ? 1 : 0)})
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select Month and Year Roster"
            value={baseRoster?.id ?? ''}
            onChange={(e) => handleAttemptSwitchRoster(e.target.value)}
            className="min-h-[42px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm font-medium text-black focus:border-black focus:outline-none"
          >
            {rosters.map((r) => (
              <option key={r.id} value={r.id}>
                {formatMonthYear(r.year, r.month)} ({r.status === 'published' ? 'Published' : 'Draft'})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setCreateError('');
              setShowCreateModal(true);
            }}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm font-medium text-black hover:bg-[#F7F7F7] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            New Month
          </button>

          {missingActiveStaff.length > 0 && baseRoster && (
            <button
              type="button"
              onClick={handleAddMissingStaff}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] px-3 py-2 text-xs font-medium text-black hover:bg-white whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Sync +{missingActiveStaff.length} Active Staff
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] px-3.5 py-2.5 text-xs font-medium text-black">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedbackMsg}
          </span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-neutral-500 hover:text-black"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Action Toolbar */}
      {baseRoster && summary && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-[#F7F7F7] p-3">
          <div className="text-xs text-neutral-700 font-mono-tabular">
            Completion: <strong className="text-black">{summary.filledCells}/{summary.totalCells}</strong> cells ({summary.completionPercent}%) · Incomplete: <strong className="text-black">{summary.incompleteCells}</strong>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {resolvedDraftSnapshots.length > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={openSwapModal}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-neutral-100 disabled:opacity-50 whitespace-nowrap"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Swap Duty
              </button>
            )}

            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={() => {
                  setPendingSwitchRosterId(null);
                  setConfirmDiscard(true);
                }}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-neutral-100 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Discard
              </button>
            )}

            <button
              type="button"
              disabled={saving}
              onClick={handleDownloadPdfClick}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-neutral-100 disabled:opacity-50 whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" />
              Download PDF
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => persistRoster(baseRoster.status)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-black bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-neutral-100 disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              {baseRoster.status === 'published' ? 'Save Edits' : 'Save Draft'}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handlePublishClick}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-black px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#111111] disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              {baseRoster.status === 'published' ? 'Re-Publish Roster' : 'Publish Roster'}
            </button>
          </div>
        </div>
      )}

      {/* Spreadsheet Grid */}
      {workingRoster && summary ? (
        <div className="rounded-xl border border-[#E5E5E5] bg-white overflow-hidden">
          <div className="roster-scroll overflow-x-auto">
            <table className="w-max min-w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-[#F7F7F7]">
                  <th className="sticky left-0 z-20 min-w-[160px] sm:min-w-[200px] border-r border-[#E5E5E5] bg-[#F7F7F7] px-3 py-2.5 text-xs font-semibold text-black">
                    Employee
                  </th>
                  {summary.calendarDays.map((d) => (
                    <th
                      key={d.day}
                      className={`min-w-[48px] border-r border-[#E5E5E5] px-1.5 py-2 text-center ${
                        d.isSunday ? 'bg-[#111111] text-white' : 'bg-[#F7F7F7] text-black'
                      }`}
                    >
                      <div className="font-mono-tabular text-xs font-bold leading-tight">
                        {d.day}
                      </div>
                      <div
                        className={`text-[10px] font-medium leading-tight ${
                          d.isSunday ? 'text-neutral-300' : 'text-neutral-500'
                        }`}
                      >
                        {d.weekdayShort}
                      </div>
                    </th>
                  ))}
                  {[
                    { key: 'M', label: 'M', minW: 'min-w-[42px]', isStart: true },
                    { key: 'E', label: 'E', minW: 'min-w-[42px]' },
                    { key: 'N', label: 'N', minW: 'min-w-[42px]' },
                    { key: 'O', label: 'O', minW: 'min-w-[42px]' },
                    { key: 'sunOff', label: 'Sun Off', minW: 'min-w-[56px]' },
                    { key: 'EL', label: 'EL', minW: 'min-w-[42px]' },
                    { key: 'CL', label: 'CL', minW: 'min-w-[42px]' },
                    { key: 'CCL', label: 'CCL', minW: 'min-w-[44px]' },
                    { key: 'ML', label: 'ML', minW: 'min-w-[42px]' },
                  ].map((col) => (
                    <th
                      key={col.key}
                      className={`${col.minW} ${
                        col.isStart ? 'border-l-2 border-l-neutral-400' : ''
                      } border-r border-[#E5E5E5] last:border-r-0 bg-[#111111] px-1.5 py-2 text-center text-[11px] font-bold text-white whitespace-nowrap`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E5E5E5]">
                {summary.employeeStats.length === 0 ? (
                  <tr>
                    <td
                      colSpan={summary.daysInMonth + 10}
                      className="px-6 py-10 text-center text-sm text-neutral-500"
                    >
                      No staff in this roster yet. Add active staff in Staff Management or click Sync Active Staff.
                    </td>
                  </tr>
                ) : (
                  summary.employeeStats.map((empStats) => {
                    const emp = empStats.staff;
                    const monthlyValues = [
                      { key: 'M', val: empStats.M, isStart: true, bold: true },
                      { key: 'E', val: empStats.E, bold: true },
                      { key: 'N', val: empStats.N, bold: true },
                      { key: 'O', val: empStats.O, bold: true },
                      { key: 'sunOff', val: empStats.sundayOff, bold: true, mutedTone: true },
                      { key: 'EL', val: empStats.EL },
                      { key: 'CL', val: empStats.CL },
                      { key: 'CCL', val: empStats.CCL },
                      { key: 'ML', val: empStats.ML },
                    ];

                    return (
                      <tr key={emp.staffId} className="group">
                        <td className="sticky left-0 z-10 border-r border-[#E5E5E5] bg-white group-hover:bg-[#F7F7F7] px-3 py-2 transition-colors">
                          <div className="text-xs sm:text-sm font-semibold text-black truncate max-w-[145px] sm:max-w-[185px]">
                            {emp.name}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-neutral-500 truncate">
                            {emp.employeeId}
                            {!emp.activeAtSnapshot ? ' · Archived' : ''}
                          </div>
                        </td>

                        {summary.calendarDays.map((d) => {
                          const code = workingRoster.assignments[emp.staffId]?.[d.day];
                          const isSelected =
                            activeCell?.staffId === emp.staffId && activeCell?.day === d.day;

                          return (
                            <td
                              key={d.day}
                              className={`border-r border-[#E5E5E5] p-1 text-center ${
                                d.isSunday ? 'bg-neutral-100/90' : 'bg-white'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveCell({
                                    staffId: emp.staffId,
                                    staffName: emp.name,
                                    employeeId: emp.employeeId,
                                    day: d.day,
                                    dateIso: d.dateIso,
                                    weekdayFull: d.weekdayFull,
                                    isSunday: d.isSunday,
                                  })
                                }
                                className={`min-h-[40px] min-w-[40px] w-full flex items-center justify-center rounded-md transition ${
                                  isSelected
                                    ? 'ring-2 ring-black bg-neutral-100'
                                    : 'hover:bg-neutral-100'
                                }`}
                                aria-label={`${emp.name}, ${d.dateIso}, ${code ?? 'Unassigned'}`}
                              >
                                <DutyBadge code={code} size="xs" />
                              </button>
                            </td>
                          );
                        })}

                        {monthlyValues.map((m) => (
                          <td
                            key={m.key}
                            className={`${
                              m.isStart ? 'border-l-2 border-l-neutral-400' : ''
                            } border-r border-[#E5E5E5] last:border-r-0 bg-[#F7F7F7]/70 group-hover:bg-[#F7F7F7] px-2 py-2 text-center font-mono-tabular text-xs transition-colors ${
                              m.val > 0
                                ? m.mutedTone
                                  ? 'font-semibold text-neutral-700'
                                  : m.bold
                                    ? 'font-bold text-black'
                                    : 'font-semibold text-black'
                                : 'text-neutral-400'
                            }`}
                          >
                            {m.val}
                          </td>
                        ))}
                      </tr>
                    );
                  })
                )}
              </tbody>

              {summary.employeeStats.length > 0 && (
                <tfoot className="border-t-2 border-black divide-y divide-[#E5E5E5]">
                  {(
                    [
                      { code: 'M', label: 'Morning Count' },
                      { code: 'E', label: 'Evening Count' },
                      { code: 'N', label: 'Night Count' },
                      { code: 'O', label: 'Normal Off' },
                    ] as const
                  ).map((rowMeta) => (
                    <tr key={rowMeta.code} className="bg-[#F7F7F7]">
                      <th
                        scope="row"
                        className="sticky left-0 z-10 border-r border-[#E5E5E5] bg-[#F7F7F7] px-3 py-2 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <DutyBadge code={rowMeta.code} size="xs" />
                          <span className="text-xs font-semibold text-black whitespace-nowrap">
                            {rowMeta.label}
                          </span>
                        </div>
                      </th>
                      {summary.dailyStats.map((d) => {
                        const count = d[rowMeta.code];
                        return (
                          <td
                            key={d.day}
                            className={`border-r border-[#E5E5E5] px-1.5 py-2 text-center font-mono-tabular text-xs ${
                              d.isSunday ? 'bg-neutral-200/70' : 'bg-[#F7F7F7]'
                            } ${count > 0 ? 'font-bold text-black' : 'text-neutral-400'}`}
                          >
                            {count}
                          </td>
                        );
                      })}
                      <td
                        colSpan={9}
                        className="border-l-2 border-l-neutral-400 bg-[#F7F7F7] px-3 py-2"
                      />
                    </tr>
                  ))}
                </tfoot>
              )}
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#E5E5E5] bg-[#F7F7F7] p-10 text-center">
          <p className="text-sm font-semibold text-black">No Monthly Roster Created</p>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="mt-3 min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white"
          >
            <Plus className="h-4 w-4" />
            Create First Monthly Roster
          </button>
        </div>
      )}

      {/* Permanent Color Legend */}
      <DutyLegend />

      {/* Cell Picker Modal / Bottom Sheet */}
      {activeCell && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cell-picker-title"
          onClick={() => setActiveCell(null)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl border border-[#E5E5E5] bg-white p-5 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-neutral-300 sm:hidden" />
            <div className="flex items-start justify-between gap-3 border-b border-[#E5E5E5] pb-3">
              <div>
                <h3 id="cell-picker-title" className="text-base font-semibold text-black">
                  {activeCell.staffName}
                </h3>
                <p className="text-xs text-neutral-600 font-mono-tabular">
                  {activeCell.employeeId} · {activeCell.dateIso} ({activeCell.weekdayFull}
                  {activeCell.isSunday ? ' — Sunday' : ''})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCell(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-[#F7F7F7] hover:text-black"
                aria-label="Close selector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {DUTY_DEFINITIONS.map((def) => {
                const current =
                  workingRoster?.assignments[activeCell.staffId]?.[activeCell.day];
                const isActive = current === def.code;
                return (
                  <button
                    key={def.code}
                    type="button"
                    onClick={() => handleAssignCode(def.code)}
                    className={`min-h-[48px] flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition ${
                      isActive
                        ? 'border-black ring-2 ring-black bg-[#F7F7F7]'
                        : 'border-[#E5E5E5] bg-white hover:bg-[#F7F7F7]'
                    }`}
                  >
                    <DutyBadge code={def.code} size="sm" />
                    <span className="text-xs font-medium text-black truncate">
                      {def.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center gap-2.5 border-t border-[#E5E5E5] pt-3">
              <button
                type="button"
                onClick={() => handleAssignCode(null)}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] px-3 py-2 text-xs font-semibold text-black hover:bg-neutral-200"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear Cell
              </button>
              <button
                type="button"
                onClick={() => setActiveCell(null)}
                className="flex-1 min-h-[44px] rounded-lg bg-black px-3 py-2 text-xs font-semibold text-white hover:bg-[#111111]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create New Month/Year Roster Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-roster-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="create-roster-title" className="text-lg font-semibold text-black">
                Create Monthly Roster
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-[#F7F7F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              Includes all currently active staff members. Duplicate month/year rosters are blocked.
            </p>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-month" className="block text-xs font-semibold text-neutral-700">
                    Month
                  </label>
                  <select
                    id="new-month"
                    value={newMonth}
                    onChange={(e) => {
                      setNewMonth(Number(e.target.value));
                      setCreateError('');
                    }}
                    className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>
                        {getMonthName(m)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="new-year" className="block text-xs font-semibold text-neutral-700">
                    Year
                  </label>
                  <input
                    id="new-year"
                    type="number"
                    min={2020}
                    max={2099}
                    value={newYear}
                    onChange={(e) => {
                      setNewYear(Number(e.target.value));
                      setCreateError('');
                    }}
                    className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 font-mono-tabular text-sm text-black focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              {createError && (
                <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
                  {createError}
                </p>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-sm font-medium text-black hover:bg-[#F7F7F7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#111111]"
                >
                  Create Draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Swap Duty Modal */}
      {showSwapModal && summary && baseRoster && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="swap-duty-title"
          onClick={() => setShowSwapModal(false)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-xl border border-[#E5E5E5] bg-white p-6 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E5E5E5] pb-3">
              <div>
                <h2 id="swap-duty-title" className="text-lg font-semibold text-black">
                  Swap Shift / Off Duty
                </h2>
                <p className="text-xs text-neutral-500">
                  Exchange two assignments in {summary.monthLabel} and record a linked SWAP audit entry.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSwapModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-[#F7F7F7]"
                aria-label="Close swap modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmSwap} className="mt-4 space-y-4">
              {/* Slot 1 */}
              <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-black">First Assignment</span>
                  <div className="flex items-center gap-1.5 text-xs text-neutral-600">
                    <span>Current:</span>
                    <DutyBadge code={swapCode1} size="xs" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    aria-label="First Employee"
                    value={swapStaff1Id}
                    onChange={(e) => {
                      setSwapStaff1Id(e.target.value);
                      setSwapError('');
                    }}
                    className="min-h-[42px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-black focus:border-black focus:outline-none"
                  >
                    {resolvedDraftSnapshots.map((s) => (
                      <option key={s.staffId} value={s.staffId}>
                        {s.name} ({s.employeeId})
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="First Date"
                    value={swapDay1}
                    onChange={(e) => {
                      const nextDay = Number(e.target.value);
                      setSwapDay1(nextDay);
                      setSwapDay2(nextDay);
                      setSwapError('');
                    }}
                    className="min-h-[42px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 font-mono-tabular text-xs font-medium text-black focus:border-black focus:outline-none"
                  >
                    {summary.calendarDays.map((d) => (
                      <option key={d.day} value={d.day}>
                        {formatDayMonthShort(d.day, baseRoster.month)} ({d.weekdayShort})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Slot 2 */}
              <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-black">Second Assignment</span>
                  <div className="flex items-center gap-1.5 text-xs text-neutral-600">
                    <span>Current:</span>
                    <DutyBadge code={swapCode2} size="xs" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <select
                    aria-label="Second Employee"
                    value={swapStaff2Id}
                    onChange={(e) => {
                      setSwapStaff2Id(e.target.value);
                      setSwapError('');
                    }}
                    className="min-h-[42px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-black focus:border-black focus:outline-none"
                  >
                    {resolvedDraftSnapshots.map((s) => (
                      <option key={s.staffId} value={s.staffId}>
                        {s.name} ({s.employeeId})
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Second Date"
                    value={swapDay2}
                    onChange={(e) => {
                      setSwapDay2(Number(e.target.value));
                      setSwapError('');
                    }}
                    className="min-h-[42px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 font-mono-tabular text-xs font-medium text-black focus:border-black focus:outline-none"
                  >
                    {summary.calendarDays.map((d) => (
                      <option key={d.day} value={d.day}>
                        {formatDayMonthShort(d.day, baseRoster.month)} ({d.weekdayShort})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Live Swap Preview */}
              {swapStaff1 && swapStaff2 && (
                <div className="rounded-lg border border-black bg-white p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-black px-1.5 py-0.5 text-[10px] font-bold text-white">
                      SWAP
                    </span>
                    <span className="text-xs font-semibold text-black">Audit Entry Preview</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-black truncate">
                        {swapStaff1.name} · {formatDayMonthShort(swapDay1, baseRoster.month)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        <DutyBadge code={swapCode1} size="xs" />
                        <span className="text-neutral-400">→</span>
                        <DutyBadge code={swapCode2} size="xs" />
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-black truncate">
                        {swapStaff2.name} · {formatDayMonthShort(swapDay2, baseRoster.month)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        <DutyBadge code={swapCode2} size="xs" />
                        <span className="text-neutral-400">→</span>
                        <DutyBadge code={swapCode1} size="xs" />
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {swapError && (
                <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
                  {swapError}
                </p>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowSwapModal(false)}
                  className="min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-sm font-medium text-black hover:bg-[#F7F7F7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:bg-[#111111] disabled:opacity-50"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  {saving ? 'Recording...' : 'Apply & Log Swap'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Discard Unsaved Changes Confirm */}
      <ConfirmDialog
        open={confirmDiscard}
        title="Discard Unsaved Roster Changes?"
        message={`You have ${pendingDiffs.length} unsaved cell edit(s). Discarding will revert the grid to its last saved state.`}
        confirmLabel="Discard Changes"
        destructive
        onConfirm={handleDiscardConfirmed}
        onCancel={() => {
          setConfirmDiscard(false);
          setPendingSwitchRosterId(null);
        }}
      />

      {/* Publish Incomplete Roster Confirm */}
      <ConfirmDialog
        open={confirmPublishIncomplete}
        title="Publish Incomplete Roster?"
        message={`This roster still has ${summary?.incompleteCells ?? 0} unassigned cell(s). You can publish now and continue editing later with full audit logging.`}
        confirmLabel="Publish Anyway"
        onConfirm={() => {
          setConfirmPublishIncomplete(false);
          persistRoster('published');
        }}
        onCancel={() => setConfirmPublishIncomplete(false)}
      />

      {/* Save Unsaved Changes Before Exporting Roster-Only PDF */}
      <ConfirmDialog
        open={confirmSaveBeforePdf}
        title="Save Changes Before Downloading PDF?"
        message={`You have ${pendingDiffs.length + (snapshotsChanged ? 1 : 0)} unsaved change(s) in this roster. Save your changes first so the downloaded Duty Roster PDF matches your latest edits?`}
        confirmLabel="Save & Download PDF"
        cancelLabel="Cancel"
        onConfirm={handleSaveAndDownloadPdf}
        onCancel={() => setConfirmSaveBeforePdf(false)}
      />
    </div>
  );
};
