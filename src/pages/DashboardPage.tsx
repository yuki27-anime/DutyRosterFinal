import React from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  FileSpreadsheet,
  FileText,
  History,
  Users,
} from 'lucide-react';
import {
  AuditLogEntry,
  DUTY_DEFINITIONS,
  MonthlyRoster,
  PageKey,
  StaffMember,
} from '../types/roster';
import { calculateRosterSummary, formatMonthYear } from '../utils/rosterCalculations';
import { DutyBadge } from '../components/DutyLegend';

interface DashboardPageProps {
  staff: StaffMember[];
  rosters: MonthlyRoster[];
  selectedRosterId: string;
  onSelectRoster: (rosterId: string) => void;
  auditLogs: AuditLogEntry[];
  onNavigate: (page: PageKey) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  staff,
  rosters,
  selectedRosterId,
  onSelectRoster,
  auditLogs,
  onNavigate,
}) => {
  const activeStaffCount = staff.filter((s) => s.active).length;
  const inactiveStaffCount = staff.length - activeStaffCount;
  const selectedRoster = rosters.find((r) => r.id === selectedRosterId) ?? rosters[0] ?? null;

  const summary = selectedRoster ? calculateRosterSummary(selectedRoster, staff) : null;
  const activeStaffNameById = new Map(
    staff.filter((s) => s.active).map((s) => [s.id, s.name])
  );

  const chartItems = summary
    ? [
        { code: 'M' as const, count: summary.M },
        { code: 'E' as const, count: summary.E },
        { code: 'N' as const, count: summary.N },
        { code: 'O' as const, count: summary.O },
        { code: 'CL' as const, count: summary.CL },
        { code: 'CCL' as const, count: summary.CCL },
        { code: 'EL' as const, count: summary.EL },
        { code: 'ML' as const, count: summary.ML },
      ]
    : [];

  const maxChartCount = Math.max(1, ...chartItems.map((c) => c.count));
  const recentLogs = auditLogs.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Header & Month Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#E5E5E5] pb-5">
        <div>
          <p className="text-xs font-medium text-neutral-500">
            Operations Overview · {activeStaffCount} active staff · {rosters.length} stored rosters
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-black">
            Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="dash-month-select" className="text-xs font-medium text-neutral-600">
            Reporting Month
          </label>
          <select
            id="dash-month-select"
            value={selectedRoster?.id ?? ''}
            onChange={(e) => onSelectRoster(e.target.value)}
            className="min-h-[42px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm font-medium text-black focus:border-black focus:outline-none"
          >
            {rosters.length === 0 ? (
              <option value="">No rosters created</option>
            ) : (
              rosters.map((r) => (
                <option key={r.id} value={r.id}>
                  {formatMonthYear(r.year, r.month)} ({r.status === 'published' ? 'Published' : 'Draft'})
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            onClick={() => onNavigate('roster')}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#111111] transition-colors whitespace-nowrap"
          >
            Open Duty Roster
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">Active Staff</p>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-black">
            {activeStaffCount}
          </p>
          <p className="mt-1 text-xs text-neutral-500 tabular-nums">
            {inactiveStaffCount} deactivated
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">Selected Month</p>
          <p className="mt-2 text-lg font-bold tracking-tight text-black truncate">
            {summary ? summary.monthLabel : 'None'}
          </p>
          <p className="mt-1 text-xs text-neutral-500 tabular-nums">
            {summary ? `${summary.daysInMonth} days · ${summary.sundayCount} Sundays` : 'Create a roster'}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">Roster Status</p>
          <p className="mt-2 text-lg font-bold tracking-tight text-black capitalize">
            {selectedRoster ? selectedRoster.status : 'Not Created'}
          </p>
          <p className="mt-1 text-xs text-neutral-500 tabular-nums">
            {summary ? `${summary.completionPercent}% populated` : '0% populated'}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">Incomplete Cells</p>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-black">
            {summary ? summary.incompleteCells : 0}
          </p>
          <p className="mt-1 text-xs text-neutral-500 tabular-nums">
            {summary ? `of ${summary.totalCells} total cells` : 'No grid cells'}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-xl border border-[#E5E5E5] bg-[#111111] p-4 text-white">
          <p className="text-xs font-medium text-neutral-400">Working Shifts (M+E+N)</p>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-white">
            {summary ? summary.M + summary.E + summary.N : 0}
          </p>
          <p className="mt-1 text-xs text-neutral-400 tabular-nums">
            {summary ? `${summary.O} Off (${summary.sundayOff} Sun) · ${summary.totalLeaves} Leaves` : '—'}
          </p>
        </div>
      </div>

      {/* Totals Breakdown + Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl border border-[#E5E5E5] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-black">
                Shift &amp; Leave Distribution
              </h2>
              <p className="text-xs text-neutral-500">
                {summary
                  ? `${summary.monthLabel} · Total O = ${summary.O} (includes ${summary.sundayOff} Sunday Off)`
                  : 'Select or create a monthly roster to view distribution'}
              </p>
            </div>
            {summary && (
              <span className="font-mono-tabular text-xs font-semibold text-neutral-700">
                {summary.filledCells} / {summary.totalCells} assigned
              </span>
            )}
          </div>

          {summary ? (
            <div className="mt-5 space-y-3">
              {chartItems.map((item) => {
                const def = DUTY_DEFINITIONS.find((d) => d.code === item.code)!;
                const widthPct = Math.round((item.count / maxChartCount) * 100);
                return (
                  <div key={item.code} className="grid grid-cols-12 items-center gap-3">
                    <div className="col-span-4 sm:col-span-3 flex items-center gap-2 min-w-0">
                      <DutyBadge code={item.code} size="xs" />
                      <span className="text-xs font-medium text-neutral-700 truncate">
                        {def.shortLabel}
                      </span>
                    </div>
                    <div className="col-span-6 sm:col-span-7">
                      <div className="h-6 w-full rounded-md bg-[#F7F7F7] border border-[#E5E5E5] overflow-hidden">
                        <div
                          className="h-full rounded-r-sm transition-all duration-300"
                          style={{
                            width: `${item.count === 0 ? 0 : Math.max(4, widthPct)}%`,
                            backgroundColor: def.accentHex,
                          }}
                        />
                      </div>
                    </div>
                    <div className="col-span-2 text-right font-mono-tabular text-xs font-semibold text-black">
                      {item.count}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 rounded-lg border border-dashed border-[#E5E5E5] bg-[#F7F7F7] p-8 text-center">
              <p className="text-sm font-medium text-black">No monthly roster selected</p>
              <p className="mt-1 text-xs text-neutral-500">
                Open Duty Roster to create your first monthly schedule.
              </p>
            </div>
          )}
        </div>

        {/* Quick Links & Recent Changes */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-5">
            <h2 className="text-base font-semibold text-black">Quick Workflows</h2>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('roster')}
                className="min-h-[48px] flex items-center justify-between rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] px-3.5 py-2.5 text-left hover:border-black hover:bg-white transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-black">
                  <Calendar className="h-4 w-4 shrink-0" />
                  Edit Roster
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-500" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('daily')}
                className="min-h-[48px] flex items-center justify-between rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] px-3.5 py-2.5 text-left hover:border-black hover:bg-white transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-black">
                  <CalendarDays className="h-4 w-4 shrink-0" />
                  Daily Shifts
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-500" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('monthly')}
                className="min-h-[48px] flex items-center justify-between rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] px-3.5 py-2.5 text-left hover:border-black hover:bg-white transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-black">
                  <FileSpreadsheet className="h-4 w-4 shrink-0" />
                  Monthly Analysis
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-500" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="min-h-[48px] flex items-center justify-between rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] px-3.5 py-2.5 text-left hover:border-black hover:bg-white transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-black">
                  <FileText className="h-4 w-4 shrink-0" />
                  Export PDF
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-500" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('staff')}
                className="min-h-[48px] flex items-center justify-between rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] px-3.5 py-2.5 text-left hover:border-black hover:bg-white transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-black">
                  <Users className="h-4 w-4 shrink-0" />
                  Manage Staff
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-500" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="min-h-[48px] flex items-center justify-between rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] px-3.5 py-2.5 text-left hover:border-black hover:bg-white transition-colors"
              >
                <span className="flex items-center gap-2.5 text-sm font-medium text-black">
                  <History className="h-4 w-4 shrink-0" />
                  History &amp; Audit
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-500" />
              </button>
            </div>
          </div>

          {/* Recent Audit Changes */}
          <div className="rounded-xl border border-[#E5E5E5] bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-black">Recent Changes</h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-medium text-neutral-600 hover:text-black underline underline-offset-4"
              >
                Full Audit Log
              </button>
            </div>

            {recentLogs.length === 0 ? (
              <p className="mt-4 text-xs text-neutral-500">
                No assignment edits logged yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#E5E5E5]">
                {recentLogs.map((log) => {
                  const primaryName = activeStaffNameById.get(log.staffId) ?? log.staffName;
                  const isSwap = log.actionType === 'swap' && !!log.swapPartner;
                  const partnerName = log.swapPartner
                    ? activeStaffNameById.get(log.swapPartner.staffId) ?? log.swapPartner.staffName
                    : '';

                  return (
                    <li key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {isSwap && (
                            <span className="rounded bg-black px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white shrink-0">
                              SWAP
                            </span>
                          )}
                          <p className="text-sm font-medium text-black truncate">
                            {isSwap ? `${primaryName} ⇄ ${partnerName}` : primaryName}
                          </p>
                        </div>
                        <p className="text-xs text-neutral-500 font-mono-tabular truncate">
                          {isSwap && log.swapPartner
                            ? `${log.dateIso} / ${log.swapPartner.dateIso}`
                            : log.dateIso}{' '}
                          · {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <DutyBadge code={log.previousCode} size="xs" />
                        <span className="text-xs text-neutral-400">
                          {isSwap ? '⇄' : '→'}
                        </span>
                        <DutyBadge code={log.newCode} size="xs" />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
