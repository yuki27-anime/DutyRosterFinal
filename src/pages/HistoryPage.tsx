import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  FileDown,
  FileSpreadsheet,
  Search,
} from 'lucide-react';
import { AppSettings, AuditLogEntry, MonthlyRoster, PageKey, StaffMember } from '../types/roster';
import { calculateRosterSummary, formatMonthYear } from '../utils/rosterCalculations';
import { generateAndDownloadReportPdf } from '../utils/pdfGenerator';
import { DutyBadge } from '../components/DutyLegend';

interface HistoryPageProps {
  staff: StaffMember[];
  rosters: MonthlyRoster[];
  auditLogs: AuditLogEntry[];
  settings: AppSettings;
  onSelectRosterAndNavigate: (rosterId: string, page: PageKey) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  staff,
  rosters,
  auditLogs,
  settings,
  onSelectRosterAndNavigate,
}) => {
  const [tab, setTab] = useState<'rosters' | 'audit'>('rosters');
  const [auditSearch, setAuditSearch] = useState('');
  const [auditRosterFilter, setAuditRosterFilter] = useState('all');
  const [auditTypeFilter, setAuditTypeFilter] = useState<'all' | 'swap' | 'edit'>('all');

  const swapCount = useMemo(
    () => auditLogs.filter((entry) => entry.actionType === 'swap').length,
    [auditLogs]
  );

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (auditRosterFilter !== 'all' && entry.rosterId !== auditRosterFilter) return false;
      const isSwap = entry.actionType === 'swap';
      if (auditTypeFilter === 'swap' && !isSwap) return false;
      if (auditTypeFilter === 'edit' && isSwap) return false;
      if (!q) return true;
      return (
        entry.staffName.toLowerCase().includes(q) ||
        entry.employeeId.toLowerCase().includes(q) ||
        entry.dateIso.includes(q) ||
        (entry.previousCode ?? '').toLowerCase().includes(q) ||
        (entry.newCode ?? '').toLowerCase().includes(q) ||
        (entry.swapPartner?.staffName ?? '').toLowerCase().includes(q) ||
        (entry.swapPartner?.employeeId ?? '').toLowerCase().includes(q) ||
        (entry.swapPartner?.dateIso ?? '').includes(q) ||
        (entry.summaryText ?? '').toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditSearch, auditRosterFilter, auditTypeFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#E5E5E5] pb-5">
        <div>
          <p className="text-xs font-medium text-neutral-500">
            Archives &amp; Compliance · Preserves historical staff snapshots &amp; insert-only audit log
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-black">
            History &amp; Audit Log
          </h1>
        </div>

        <div className="inline-flex items-center rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] p-1 self-start">
          <button
            type="button"
            onClick={() => setTab('rosters')}
            className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'rosters' ? 'bg-black text-white' : 'text-neutral-600 hover:text-black'
            }`}
          >
            Monthly Archives ({rosters.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'audit' ? 'bg-black text-white' : 'text-neutral-600 hover:text-black'
            }`}
          >
            Immutable Audit Log ({auditLogs.length})
          </button>
        </div>
      </div>

      {tab === 'rosters' ? (
        rosters.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E5E5E5] bg-[#F7F7F7] p-10 text-center">
            <p className="text-sm font-medium text-black">No monthly rosters stored yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {rosters.map((roster) => {
              const summary = calculateRosterSummary(roster, staff);
              const archivedCount = roster.staffSnapshots.filter(
                (s) => !s.activeAtSnapshot
              ).length;

              return (
                <div
                  key={roster.id}
                  className="rounded-xl border border-[#E5E5E5] bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                      <span className="font-semibold text-black uppercase tracking-wide">
                        {roster.status}
                      </span>
                      <span>·</span>
                      <span className="font-mono-tabular">
                        Updated {new Date(roster.updatedAt).toLocaleDateString()}
                      </span>
                      {archivedCount > 0 && (
                        <>
                          <span>·</span>
                          <span>{archivedCount} deactivated snapshot(s) preserved</span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-1 text-xl font-bold tracking-tight text-black">
                      {formatMonthYear(roster.year, roster.month)}
                    </h2>
                    <p className="mt-1 font-mono-tabular text-xs text-neutral-600">
                      {summary.staffCount} staff · {summary.completionPercent}% complete · M:{summary.M} · E:{summary.E} · N:{summary.N} · O:{summary.O} (Sun Off:{summary.sundayOff}) · Leaves:{summary.totalLeaves}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectRosterAndNavigate(roster.id, 'roster')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-[#F7F7F7]"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Open / Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectRosterAndNavigate(roster.id, 'daily')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-[#F7F7F7]"
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      Daily
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectRosterAndNavigate(roster.id, 'monthly')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-[#F7F7F7]"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        generateAndDownloadReportPdf('combined', roster, settings, undefined, staff)
                      }
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-black px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#111111]"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      Combined PDF
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                type="search"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Filter by employee name, ID, date, swap, or shift code..."
                className="w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white pl-9 pr-3 py-2 text-sm text-black placeholder:text-neutral-400 focus:border-black focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] p-1">
                {(
                  [
                    { key: 'all', label: `All (${auditLogs.length})` },
                    { key: 'swap', label: `Swaps (${swapCount})` },
                    { key: 'edit', label: `Edits (${auditLogs.length - swapCount})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setAuditTypeFilter(item.key)}
                    className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      auditTypeFilter === item.key
                        ? 'bg-black text-white'
                        : 'text-neutral-600 hover:text-black'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter Audit Log by Month"
                value={auditRosterFilter}
                onChange={(e) => setAuditRosterFilter(e.target.value)}
                className="min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none"
              >
                <option value="all">All Months ({auditLogs.length} entries)</option>
                {rosters.map((r) => (
                  <option key={r.id} value={r.id}>
                    {formatMonthYear(r.year, r.month)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5E5E5] bg-[#F7F7F7] p-10 text-center">
              <p className="text-sm font-medium text-black">No audit log entries match this filter.</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E5E5] bg-[#F7F7F7] text-xs font-semibold text-neutral-700">
                      <th className="px-4 py-3 whitespace-nowrap">Timestamp</th>
                      <th className="px-3 py-3 whitespace-nowrap">Action</th>
                      <th className="px-4 py-3 whitespace-nowrap">Employee(s) &amp; Date</th>
                      <th className="px-4 py-3 whitespace-nowrap">Shift Exchange</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E5]">
                    {filteredLogs.map((log) => {
                      const isSwap = log.actionType === 'swap' && !!log.swapPartner;
                      return (
                        <tr key={log.id} className="hover:bg-[#F7F7F7]/60 align-top">
                          <td className="px-4 py-3 font-mono-tabular text-xs text-neutral-600 whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleString()}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {isSwap ? (
                              <span className="inline-flex items-center rounded bg-black px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
                                SWAP
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-neutral-500">Edit</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {isSwap && log.swapPartner ? (
                              <div className="space-y-1">
                                <p className="text-xs font-semibold text-black">
                                  {log.summaryText ??
                                    `SWAP: ${log.staffName} (${log.dateIso}) ⇄ ${log.swapPartner.staffName} (${log.swapPartner.dateIso})`}
                                </p>
                                <p className="font-mono-tabular text-[11px] text-neutral-500">
                                  {log.employeeId} ({log.dateIso}) ⇄ {log.swapPartner.employeeId} ({log.swapPartner.dateIso})
                                </p>
                              </div>
                            ) : (
                              <div>
                                <div className="font-medium text-black">{log.staffName}</div>
                                <div className="font-mono-tabular text-xs text-neutral-500">
                                  {log.employeeId} · {log.dateIso}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {isSwap && log.swapPartner ? (
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5 text-xs">
                                  <span className="text-neutral-600 w-24 truncate">
                                    {log.staffName.split(' ')[0]}:
                                  </span>
                                  <DutyBadge code={log.previousCode} size="xs" />
                                  <span className="text-neutral-400">→</span>
                                  <DutyBadge code={log.newCode} size="xs" />
                                </div>
                                <div className="flex items-center gap-1.5 text-xs">
                                  <span className="text-neutral-600 w-24 truncate">
                                    {log.swapPartner.staffName.split(' ')[0]}:
                                  </span>
                                  <DutyBadge code={log.swapPartner.previousCode} size="xs" />
                                  <span className="text-neutral-400">→</span>
                                  <DutyBadge code={log.swapPartner.newCode} size="xs" />
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <DutyBadge code={log.previousCode} size="xs" />
                                <span className="text-xs text-neutral-400">→</span>
                                <DutyBadge code={log.newCode} size="xs" />
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
