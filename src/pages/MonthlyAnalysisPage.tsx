import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { MonthlyRoster, StaffMember } from '../types/roster';
import {
  calculateRosterSummary,
  EmployeeMonthlyStats,
  formatMonthYear,
} from '../utils/rosterCalculations';
import { DutyBadge } from '../components/DutyLegend';

interface MonthlyAnalysisPageProps {
  staff: StaffMember[];
  rosters: MonthlyRoster[];
  selectedRosterId: string;
  onSelectRoster: (rosterId: string) => void;
}

export const MonthlyAnalysisPage: React.FC<MonthlyAnalysisPageProps> = ({
  staff,
  rosters,
  selectedRosterId,
  onSelectRoster,
}) => {
  const selectedRoster = rosters.find((r) => r.id === selectedRosterId) ?? rosters[0] ?? null;
  const summary = useMemo(
    () => (selectedRoster ? calculateRosterSummary(selectedRoster, staff) : null),
    [selectedRoster, staff]
  );

  const [search, setSearch] = useState('');
  const [selectedEmp, setSelectedEmp] = useState<EmployeeMonthlyStats | null>(null);

  const filteredEmployees = useMemo(() => {
    if (!summary) return [];
    const q = search.trim().toLowerCase();
    if (!q) return summary.employeeStats;
    return summary.employeeStats.filter(
      (row) =>
        row.staff.name.toLowerCase().includes(q) ||
        row.staff.employeeId.toLowerCase().includes(q) ||
        row.staff.department.toLowerCase().includes(q)
    );
  }, [summary, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#E5E5E5] pb-5">
        <div>
          <p className="text-xs font-medium text-neutral-500">
            Staff Breakdown · Sunday Off is strictly a subset of Total O
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-black">
            Monthly Analysis
          </h1>
        </div>

        <select
          aria-label="Select Reporting Month"
          value={selectedRoster?.id ?? ''}
          onChange={(e) => {
            setSelectedEmp(null);
            onSelectRoster(e.target.value);
          }}
          className="min-h-[42px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm font-medium text-black focus:border-black focus:outline-none"
        >
          {rosters.map((r) => (
            <option key={r.id} value={r.id}>
              {formatMonthYear(r.year, r.month)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee name or ID..."
            className="w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white pl-9 pr-3 py-2 text-sm text-black placeholder:text-neutral-400 focus:border-black focus:outline-none"
          />
        </div>
        {summary && (
          <p className="text-xs text-neutral-500 font-mono-tabular">
            {filteredEmployees.length} staff · {summary.daysInMonth} days · {summary.sundayCount} Sundays
          </p>
        )}
      </div>

      {summary ? (
        <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-[#F7F7F7] text-xs font-semibold text-neutral-700">
                  <th className="px-4 py-3 whitespace-nowrap">Employee</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">M</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">E</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">N</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">O</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Sunday Off</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">EL</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">CL</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">CCL</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">ML</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E5]">
                {filteredEmployees.map((emp) => (
                  <tr
                    key={emp.staff.staffId}
                    onClick={() => setSelectedEmp(emp)}
                    className="cursor-pointer hover:bg-[#F7F7F7] transition-colors"
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-black">{emp.staff.name}</div>
                      <div className="font-mono-tabular text-xs text-neutral-500">
                        {emp.staff.employeeId}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-semibold">{emp.M}</td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-semibold">{emp.E}</td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-semibold">{emp.N}</td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-semibold">{emp.O}</td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-neutral-700">
                      {emp.sundayOff}
                    </td>
                    <td className="px-3 py-3 text-right font-mono-tabular">{emp.EL}</td>
                    <td className="px-3 py-3 text-right font-mono-tabular">{emp.CL}</td>
                    <td className="px-3 py-3 text-right font-mono-tabular">{emp.CCL}</td>
                    <td className="px-3 py-3 text-right font-mono-tabular">{emp.ML}</td>
                  </tr>
                ))}

                {/* Totals Footer Row */}
                <tr className="border-t-2 border-black bg-[#F7F7F7] font-semibold">
                  <td className="px-4 py-3 text-xs text-black whitespace-nowrap">
                    Monthly Totals ({summary.staffCount} staff)
                  </td>
                  <td className="px-3 py-3 text-right font-mono-tabular">{summary.M}</td>
                  <td className="px-3 py-3 text-right font-mono-tabular">{summary.E}</td>
                  <td className="px-3 py-3 text-right font-mono-tabular">{summary.N}</td>
                  <td className="px-3 py-3 text-right font-mono-tabular">{summary.O}</td>
                  <td className="px-3 py-3 text-right font-mono-tabular">{summary.sundayOff}</td>
                  <td className="px-3 py-3 text-right font-mono-tabular">{summary.EL}</td>
                  <td className="px-3 py-3 text-right font-mono-tabular">{summary.CL}</td>
                  <td className="px-3 py-3 text-right font-mono-tabular">{summary.CCL}</td>
                  <td className="px-3 py-3 text-right font-mono-tabular">{summary.ML}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#E5E5E5] bg-[#F7F7F7] p-10 text-center">
          <p className="text-sm font-medium text-black">No roster available to analyze.</p>
        </div>
      )}

      {/* Individual Employee Monthly Detail Modal */}
      {selectedEmp && selectedRoster && summary && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedEmp(null)}
        >
          <div
            className="w-full sm:max-w-xl max-h-[88vh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E5E5E5] pb-3">
              <div>
                <h2 className="text-lg font-semibold text-black">
                  {selectedEmp.staff.name}
                </h2>
                <p className="text-xs text-neutral-500 font-mono-tabular">
                  {selectedEmp.staff.employeeId} · {selectedEmp.staff.role} · {summary.monthLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEmp(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-[#F7F7F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 gap-2.5">
              <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] p-2.5 text-center">
                <DutyBadge code="M" size="xs" />
                <p className="mt-1 font-mono-tabular text-lg font-bold">{selectedEmp.M}</p>
              </div>
              <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] p-2.5 text-center">
                <DutyBadge code="E" size="xs" />
                <p className="mt-1 font-mono-tabular text-lg font-bold">{selectedEmp.E}</p>
              </div>
              <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] p-2.5 text-center">
                <DutyBadge code="N" size="xs" />
                <p className="mt-1 font-mono-tabular text-lg font-bold">{selectedEmp.N}</p>
              </div>
              <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] p-2.5 text-center">
                <DutyBadge code="O" size="xs" />
                <p className="mt-1 font-mono-tabular text-lg font-bold">{selectedEmp.O}</p>
              </div>
              <div className="rounded-lg border border-black bg-[#111111] p-2.5 text-center text-white">
                <span className="text-[11px] font-semibold">Sun Off</span>
                <p className="mt-1 font-mono-tabular text-lg font-bold">{selectedEmp.sundayOff}</p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
              <div className="rounded-lg border border-[#E5E5E5] p-2">
                <span className="text-neutral-500">EL:</span>{' '}
                <strong className="font-mono-tabular">{selectedEmp.EL}</strong>
              </div>
              <div className="rounded-lg border border-[#E5E5E5] p-2">
                <span className="text-neutral-500">CL:</span>{' '}
                <strong className="font-mono-tabular">{selectedEmp.CL}</strong>
              </div>
              <div className="rounded-lg border border-[#E5E5E5] p-2">
                <span className="text-neutral-500">CCL:</span>{' '}
                <strong className="font-mono-tabular">{selectedEmp.CCL}</strong>
              </div>
              <div className="rounded-lg border border-[#E5E5E5] p-2">
                <span className="text-neutral-500">ML:</span>{' '}
                <strong className="font-mono-tabular">{selectedEmp.ML}</strong>
              </div>
            </div>

            <p className="mt-3 text-xs text-neutral-600">
              Sunday Off ({selectedEmp.sundayOff}) is strictly a subset of Total O ({selectedEmp.O}) falling on calendar Sundays.
            </p>

            {/* Day-by-day strip */}
            <div className="mt-4 border-t border-[#E5E5E5] pt-4">
              <h3 className="text-xs font-semibold text-black mb-2">
                Day-by-Day Schedule ({summary.daysInMonth} days)
              </h3>
              <div className="grid grid-cols-7 gap-1.5">
                {summary.calendarDays.map((calDay) => {
                  const code =
                    selectedRoster.assignments[selectedEmp.staff.staffId]?.[calDay.day];
                  return (
                    <div
                      key={calDay.day}
                      className={`rounded-lg border p-1.5 text-center ${
                        calDay.isSunday
                          ? 'border-black bg-[#F7F7F7]'
                          : 'border-[#E5E5E5] bg-white'
                      }`}
                    >
                      <div className="font-mono-tabular text-[10px] font-semibold text-neutral-600">
                        {calDay.day} {calDay.weekdayShort[0]}
                      </div>
                      <div className="mt-1 flex justify-center">
                        <DutyBadge code={code} size="xs" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
