import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileDown, FileSpreadsheet, FileText, Layers, Users } from 'lucide-react';
import { AppSettings, MonthlyRoster, StaffMember } from '../types/roster';
import { calculateRosterSummary, formatMonthYear } from '../utils/rosterCalculations';
import { generateAndDownloadReportPdf, PdfReportType } from '../utils/pdfGenerator';
import { DutyLegend } from '../components/DutyLegend';

interface ReportsPageProps {
  staff: StaffMember[];
  rosters: MonthlyRoster[];
  selectedRosterId: string;
  onSelectRoster: (rosterId: string) => void;
  settings: AppSettings;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  staff,
  rosters,
  selectedRosterId,
  onSelectRoster,
  settings,
}) => {
  const selectedRoster = rosters.find((r) => r.id === selectedRosterId) ?? rosters[0] ?? null;
  const summary = useMemo(
    () => (selectedRoster ? calculateRosterSummary(selectedRoster, staff) : null),
    [selectedRoster, staff]
  );

  const [preparedBy, setPreparedBy] = useState(settings.defaultPreparedBy);
  const [lastDownloaded, setLastDownloaded] = useState<string | null>(null);

  const handleDownload = (type: PdfReportType) => {
    if (!selectedRoster) return;
    const filename = generateAndDownloadReportPdf(type, selectedRoster, settings, preparedBy, staff);
    setLastDownloaded(filename);
  };

  const reportCards: Array<{
    type: PdfReportType;
    code: string;
    title: string;
    format: string;
    description: string;
    icon: React.ReactNode;
  }> = [
    {
      type: 'roster',
      code: 'Report A',
      title: 'Monthly Duty Roster',
      format: 'A4 Landscape · Repeating Headers',
      description:
        'Full color-coded monthly calendar grid across all staff with Sunday columns shaded, complete summary totals (M/E/N/O/Sun Off/EL/CL/CCL/ML), and legend.',
      icon: <FileSpreadsheet className="h-5 w-5" />,
    },
    {
      type: 'individual',
      code: 'Report B',
      title: 'Individual Monthly Staff Analysis',
      format: 'A4 Portrait · Per-Employee Schedules',
      description:
        'Aggregated M/E/N/O/Sunday Off/Leave summary table followed by individual day-by-day strip breakdowns for every employee.',
      icon: <Users className="h-5 w-5" />,
    },
    {
      type: 'daily',
      code: 'Report C',
      title: 'Daily Shift Analysis',
      format: 'A4 Portrait · Staffing, Off & Leaves',
      description:
        'Date-by-date staffing breakdown showing M, E, N, Active Shifts (M+E+N), Normal Off (O), EL, CL, CCL, ML, Total Leaves, and assigned shift staff.',
      icon: <FileText className="h-5 w-5" />,
    },
    {
      type: 'combined',
      code: 'Report D',
      title: 'Complete Combined Report',
      format: 'Multi-Orientation · Full Audit Package',
      description:
        'Single unified vector PDF containing the A4 Landscape Duty Roster, Daily Shift Analysis, and Individual Staff Analysis with continuous page numbering.',
      icon: <Layers className="h-5 w-5" />,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#E5E5E5] pb-5">
        <div>
          <p className="text-xs font-medium text-neutral-500">
            Vector PDF Engine · Color-coded · Multi-page with headers &amp; page numbers
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-black">
            PDF Reports
          </h1>
        </div>
      </div>

      {/* Report Configuration Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-[#E5E5E5] bg-[#F7F7F7] p-4">
        <div>
          <label htmlFor="pdf-month" className="block text-xs font-semibold text-neutral-700">
            Reporting Month
          </label>
          <select
            id="pdf-month"
            value={selectedRoster?.id ?? ''}
            onChange={(e) => onSelectRoster(e.target.value)}
            className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm font-medium text-black focus:border-black focus:outline-none"
          >
            {rosters.map((r) => (
              <option key={r.id} value={r.id}>
                {formatMonthYear(r.year, r.month)} ({r.status === 'published' ? 'Published' : 'Draft'})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pdf-prepared-by" className="block text-xs font-semibold text-neutral-700">
            Prepared By (Printed in Header &amp; Footer)
          </label>
          <input
            id="pdf-prepared-by"
            type="text"
            value={preparedBy}
            onChange={(e) => setPreparedBy(e.target.value)}
            placeholder="e.g. Operations Supervisor"
            className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-black focus:border-black focus:outline-none"
          />
        </div>
      </div>

      {lastDownloaded && (
        <div className="flex items-center gap-2 rounded-lg border border-black bg-[#F7F7F7] px-4 py-3 text-xs font-medium text-black">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Generated vector PDF: <strong className="font-mono-tabular">{lastDownloaded}</strong>
          </span>
        </div>
      )}

      {summary ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reportCards.map((card) => (
            <div
              key={card.type}
              className="flex flex-col justify-between rounded-xl border border-[#E5E5E5] bg-white p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-neutral-500">
                    {card.code} · {card.format}
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] text-black">
                    {card.icon}
                  </div>
                </div>
                <h2 className="mt-3 text-lg font-semibold text-black">{card.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">
                  {card.description}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-[#E5E5E5] flex items-center justify-between gap-3">
                <span className="font-mono-tabular text-xs text-neutral-500">
                  {summary.monthLabel} · {summary.staffCount} staff
                </span>
                <button
                  type="button"
                  onClick={() => handleDownload(card.type)}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-[#111111] transition-colors whitespace-nowrap"
                >
                  <FileDown className="h-4 w-4" />
                  Download PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#E5E5E5] bg-[#F7F7F7] p-10 text-center">
          <p className="text-sm font-medium text-black">Create a monthly roster first to export PDFs.</p>
        </div>
      )}

      <DutyLegend compact />
    </div>
  );
};
