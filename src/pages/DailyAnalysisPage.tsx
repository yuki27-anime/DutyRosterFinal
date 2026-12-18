import React, { useMemo, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { MonthlyRoster, StaffMember } from '../types/roster';
import {
  calculateRosterSummary,
  DailyShiftAnalysisRow,
  formatMonthYear,
} from '../utils/rosterCalculations';
import { DutyBadge } from '../components/DutyLegend';

interface DailyAnalysisPageProps {
  staff: StaffMember[];
  rosters: MonthlyRoster[];
  selectedRosterId: string;
  onSelectRoster: (rosterId: string) => void;
}

export const DailyAnalysisPage: React.FC<DailyAnalysisPageProps> = ({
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

  const [selectedDay, setSelectedDay] = useState<DailyShiftAnalysisRow | null>(null);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#E5E5E5] pb-5">
        <div>
          <p className="text-xs font-medium text-neutral-500">
            Daily Staffing Coverage · Excludes Off (O) and all Leaves from shift counts
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-black">
            Daily Analysis
          </h1>
        </div>

        <select
          aria-label="Select Reporting Month"
          value={selectedRoster?.id ?? ''}
          onChange={(e) => {
            setSelectedDay(null);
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

      {summary ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-500">Morning (M)</span>
                <DutyBadge code="M" size="xs" />
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-bold text-black">{summary.M}</p>
            </div>
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-500">Evening (E)</span>
                <DutyBadge code="E" size="xs" />
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-bold text-black">{summary.E}</p>
            </div>
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-500">Night (N)</span>
                <DutyBadge code="N" size="xs" />
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-bold text-black">{summary.N}</p>
            </div>
            <div className="rounded-xl border border-black bg-[#111111] p-4 text-white">
              <span className="text-xs font-medium text-neutral-300">Active Shifts</span>
              <p className="mt-2 font-mono-tabular text-2xl font-bold text-white">
                {summary.M + summary.E + summary.N}
              </p>
              <p className="mt-0.5 text-[11px] text-neutral-400">M + E + N only</p>
            </div>
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-500">Normal Off (O)</span>
                <DutyBadge code="O" size="xs" />
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-bold text-black">{summary.O}</p>
            </div>
            <div className="rounded-xl border border-[#E5E5E5] bg-white p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-500">Total Leaves</span>
                <span className="font-mono-tabular text-[11px] font-semibold text-neutral-600">
                  EL/CL/CCL/ML
                </span>
              </div>
              <p className="mt-2 font-mono-tabular text-2xl font-bold text-black">
                {summary.totalLeaves}
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#E5E5E5] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E5E5] bg-[#F7F7F7] text-xs font-semibold text-neutral-700">
                    <th className="px-3.5 py-3 whitespace-nowrap">Date</th>
                    <th className="px-3 py-3 whitespace-nowrap">Day</th>
                    <th className="px-2.5 py-3 text-right whitespace-nowrap">M</th>
                    <th className="px-2.5 py-3 text-right whitespace-nowrap">E</th>
                    <th className="px-2.5 py-3 text-right whitespace-nowrap">N</th>
                    <th className="px-3 py-3 text-right whitespace-nowrap bg-[#111111] text-white">
                      Active Shifts
                    </th>
                    <th className="px-2.5 py-3 text-right whitespace-nowrap">O</th>
                    <th className="px-2.5 py-3 text-right whitespace-nowrap">EL</th>
                    <th className="px-2.5 py-3 text-right whitespace-nowrap">CL</th>
                    <th className="px-2.5 py-3 text-right whitespace-nowrap">CCL</th>
                    <th className="px-2.5 py-3 text-right whitespace-nowrap">ML</th>
                    <th className="px-3 py-3 text-right whitespace-nowrap bg-neutral-200/70 text-black">
                      Leaves
                    </th>
                    <th className="px-3 py-3 text-right whitespace-nowrap">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E5]">
                  {summary.dailyStats.map((row) => (
                    <tr
                      key={row.day}
                      onClick={() => setSelectedDay(row)}
                      className={`cursor-pointer transition-colors ${
                        row.isSunday
                          ? 'bg-[#F7F7F7] hover:bg-neutral-200/70'
                          : 'bg-white hover:bg-[#F7F7F7]'
                      }`}
                    >
                      <td className="px-3.5 py-3 font-mono-tabular text-xs font-semibold text-black whitespace-nowrap">
                        {row.dateIso}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            row.isSunday ? 'font-bold text-black' : 'text-neutral-700'
                          }`}
                        >
                          {row.weekdayShort}
                        </span>
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-tabular font-semibold text-black">
                        {row.M}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-tabular font-semibold text-black">
                        {row.E}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-tabular font-semibold text-black">
                        {row.N}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular font-bold text-black bg-neutral-100 border-x border-[#E5E5E5]">
                        {row.totalWorkingShifts}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-tabular font-semibold text-neutral-700">
                        {row.O}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-tabular text-neutral-700">
                        {row.EL}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-tabular text-neutral-700">
                        {row.CL}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-tabular text-neutral-700">
                        {row.CCL}
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-tabular text-neutral-700">
                        {row.ML}
                      </td>
                      <td className="px-3 py-3 text-right font-mono-tabular font-semibold text-black bg-[#F7F7F7]">
                        {row.totalLeaves}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDay(row);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 hover:text-black"
                        >
                          Staff
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}

                  <tr className="border-t-2 border-black bg-[#F7F7F7] font-semibold">
                    <td className="px-3.5 py-3 text-xs text-black whitespace-nowrap">
                      Monthly Totals
                    </td>
                    <td className="px-3 py-3 font-mono-tabular text-xs text-neutral-600">
                      {summary.daysInMonth}d
                    </td>
                    <td className="px-2.5 py-3 text-right font-mono-tabular">{summary.M}</td>
                    <td className="px-2.5 py-3 text-right font-mono-tabular">{summary.E}</td>
                    <td className="px-2.5 py-3 text-right font-mono-tabular">{summary.N}</td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-bold bg-neutral-200 border-x border-[#E5E5E5]">
                      {summary.M + summary.E + summary.N}
                    </td>
                    <td className="px-2.5 py-3 text-right font-mono-tabular">{summary.O}</td>
                    <td className="px-2.5 py-3 text-right font-mono-tabular">{summary.EL}</td>
                    <td className="px-2.5 py-3 text-right font-mono-tabular">{summary.CL}</td>
                    <td className="px-2.5 py-3 text-right font-mono-tabular">{summary.CCL}</td>
                    <td className="px-2.5 py-3 text-right font-mono-tabular">{summary.ML}</td>
                    <td className="px-3 py-3 text-right font-mono-tabular font-bold">
                      {summary.totalLeaves}
                    </td>
                    <td className="px-3 py-3" />
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-[#E5E5E5] bg-[#F7F7F7] p-10 text-center">
          <p className="text-sm font-medium text-black">No roster available to analyze.</p>
        </div>
      )}

      {/* Day Detail Modal */}
      {selectedDay && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedDay(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-[#E5E5E5] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E5E5E5] pb-3">
              <div>
                <h2 className="text-lg font-semibold text-black">
                  {selectedDay.dateIso} · {selectedDay.weekdayFull}
                </h2>
                <p className="text-xs text-neutral-500 font-mono-tabular">
                  Active Shifts: {selectedDay.totalWorkingShifts} (M={selectedDay.M}, E={selectedDay.E}, N={selectedDay.N}) · Off={selectedDay.O} · Leaves={selectedDay.totalLeaves}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-[#F7F7F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {[
                { label: 'Morning Shift', code: 'M' as const, list: selectedDay.morningStaff },
                { label: 'Evening Shift', code: 'E' as const, list: selectedDay.eveningStaff },
                { label: 'Night Shift', code: 'N' as const, list: selectedDay.nightStaff },
              ].map((group) => (
                <div key={group.code} className="rounded-lg border border-[#E5E5E5] p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <DutyBadge code={group.code} size="xs" />
                      <span className="text-xs font-semibold text-black">{group.label}</span>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-neutral-600">
                      {group.list.length} staff
                    </span>
                  </div>
                  {group.list.length === 0 ? (
                    <p className="mt-2 text-xs text-neutral-400">None assigned</p>
                  ) : (
                    <ul className="mt-2 space-y-1">
                      {group.list.map((s) => (
                        <li
                          key={s.staffId}
                          className="flex items-center justify-between text-xs text-neutral-800"
                        >
                          <span className="font-medium">{s.name}</span>
                          <span className="font-mono-tabular text-neutral-500">
                            {s.employeeId}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}

              {/* Non-working summary (excluded from shift counts) */}
              <div className="rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] p-3">
                <p className="text-xs font-semibold text-neutral-700">
                  Off &amp; Leaves (Excluded from Shift Counts)
                </p>
                <div className="mt-2 space-y-1.5 text-xs">
                  {selectedDay.offStaff.map((s) => (
                    <div key={s.staffId} className="flex items-center justify-between">
                      <span>{s.name}</span>
                      <DutyBadge code="O" size="xs" />
                    </div>
                  ))}
                  {selectedDay.leaveStaff.map(({ staff: s, code }) => (
                    <div key={s.staffId} className="flex items-center justify-between">
                      <span>{s.name}</span>
                      <DutyBadge code={code} size="xs" />
                    </div>
                  ))}
                  {selectedDay.unassignedStaff.map((s) => (
                    <div key={s.staffId} className="flex items-center justify-between text-neutral-400">
                      <span>{s.name}</span>
                      <span>Unassigned</span>
                    </div>
                  ))}
                  {selectedDay.offStaff.length === 0 &&
                    selectedDay.leaveStaff.length === 0 &&
                    selectedDay.unassignedStaff.length === 0 && (
                      <p className="text-neutral-500">All staff assigned to working shifts.</p>
                    )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
