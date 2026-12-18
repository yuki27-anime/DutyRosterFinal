import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AppSettings,
  DUTY_DEFINITIONS,
  DUTY_MAP,
  DutyCode,
  MonthlyRoster,
  StaffMember,
  VALID_DUTY_CODES,
} from '../types/roster';
import {
  calculateRosterSummary,
  resolveRosterStaffSnapshots,
  RosterSummaryTotals,
} from './rosterCalculations';

export type PdfReportType = 'roster' | 'individual' | 'daily' | 'combined';

interface PdfDocWithTable extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

function drawPageHeader(
  doc: jsPDF,
  title: string,
  summary: RosterSummaryTotals,
  settings: AppSettings,
  preparedBy: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;

  let textStartX = margin;
  if (settings.logoDataUrl) {
    try {
      const format = settings.logoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(settings.logoDataUrl, format, margin, 9, 14, 14);
      textStartX = margin + 18;
    } catch {
      textStartX = margin;
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(0, 0, 0);
  doc.text('Duty Roster Management', textStartX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(70, 70, 70);
  doc.text(`${settings.organizationName}  |  ${title}`, textStartX, 19.5);

  const rightX = pageWidth - margin;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text(`Month: ${summary.monthLabel}`, rightX, 14, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(70, 70, 70);
  doc.text(`Prepared By: ${preparedBy || settings.defaultPreparedBy}`, rightX, 19.5, {
    align: 'right',
  });

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.4);
  doc.line(margin, 25, pageWidth - margin, 25);

  return 29;
}

function drawLegendStrip(doc: jsPDF, startY: number): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;

  let y = startY;
  if (y + 18 > pageHeight - 14) {
    doc.addPage();
    y = 16;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text('Legend:', margin, y + 4);

  let x = margin + 15;
  const boxH = 5.5;
  const gap = 2.5;

  for (const def of DUTY_DEFINITIONS) {
    const labelText = `${def.code} ${def.shortLabel}`;
    doc.setFontSize(7);
    const w = Math.max(20, doc.getTextWidth(labelText) + 5);
    if (x + w > pageWidth - margin) {
      x = margin + 15;
      y += 7.5;
    }
    doc.setFillColor(...def.pdfFillRgb);
    doc.setDrawColor(190, 190, 190);
    doc.setLineWidth(0.2);
    doc.roundedRect(x, y, w, boxH, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...def.pdfTextRgb);
    doc.text(labelText, x + 2.5, y + 3.8);
    x += w + gap;
  }

  return y + 10;
}

function stampAllPageFooters(doc: jsPDF, preparedBy: string, generatedAtStr: string): void {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 12;

    doc.setDrawColor(215, 215, 215);
    doc.setLineWidth(0.25);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(90, 90, 90);
    doc.text(
      `Duty Roster Management  ·  Generated ${generatedAtStr}  ·  Prepared By: ${preparedBy}`,
      margin,
      pageHeight - 6.5
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 6.5, {
      align: 'right',
    });
  }
}

function appendRosterGridSection(
  doc: PdfDocWithTable,
  roster: MonthlyRoster,
  summary: RosterSummaryTotals,
  settings: AppSettings,
  preparedBy: string
): void {
  const startY = drawPageHeader(
    doc,
    'Monthly Duty Roster, Staff Totals & Daily Counts (Report A)',
    summary,
    settings,
    preparedBy
  );

  const headRow = [
    'ID',
    'Name',
    ...summary.calendarDays.map((d) => `${d.day}\n${d.weekdayShort[0]}`),
    'M',
    'E',
    'N',
    'O',
    'Sun\nOff',
    'EL',
    'CL',
    'CCL',
    'ML',
  ];

  type PdfCellInput = string | { content: string; colSpan: number };

  const bodyRows: PdfCellInput[][] = summary.employeeStats.map((empStats) => {
    const emp = empStats.staff;
    const dayCells = summary.calendarDays.map((d) => {
      const code = roster.assignments[emp.staffId]?.[d.day];
      return code ?? '';
    });
    return [
      emp.employeeId,
      emp.name,
      ...dayCells,
      String(empStats.M),
      String(empStats.E),
      String(empStats.N),
      String(empStats.O),
      String(empStats.sundayOff),
      String(empStats.EL),
      String(empStats.CL),
      String(empStats.CCL),
      String(empStats.ML),
    ];
  });

  // Employee summary totals row
  const totalsRowIdx = bodyRows.length;
  bodyRows.push([
    '',
    `TOTAL (${summary.staffCount})`,
    ...summary.calendarDays.map(() => ''),
    String(summary.M),
    String(summary.E),
    String(summary.N),
    String(summary.O),
    String(summary.sundayOff),
    String(summary.EL),
    String(summary.CL),
    String(summary.CCL),
    String(summary.ML),
  ]);

  // Daily Analysis count rows (M, E, N, O only) aligned directly under each date column
  const dailyMetrics: Array<{
    code: DutyCode;
    getDayCount: (row: (typeof summary.dailyStats)[number]) => number;
  }> = [
    { code: 'M', getDayCount: (r) => r.M },
    { code: 'E', getDayCount: (r) => r.E },
    { code: 'N', getDayCount: (r) => r.N },
    { code: 'O', getDayCount: (r) => r.O },
  ];

  const dailyRowMeta = new Map<number, DutyCode>();
  const emptySummaryCells = new Array<string>(9).fill('');

  for (const metric of dailyMetrics) {
    const rowIndex = bodyRows.length;
    dailyRowMeta.set(rowIndex, metric.code);

    bodyRows.push([
      { content: metric.code, colSpan: 2 },
      ...summary.dailyStats.map((d) => String(metric.getDayCount(d))),
      ...emptySummaryCells,
    ]);
  }

  const sundayIndices = new Set(
    summary.calendarDays
      .map((d, idx) => (d.isSunday ? idx + 2 : -1))
      .filter((idx) => idx >= 2)
  );

  const dayStartCol = 2;
  const dayEndCol = dayStartCol + summary.daysInMonth - 1;
  const summaryStartCol = dayEndCol + 1;

  const columnStyles: Record<
    number,
    { halign?: 'left' | 'center' | 'right'; cellWidth?: number; fontStyle?: 'normal' | 'bold' }
  > = {
    0: { halign: 'left', cellWidth: 14 },
    1: { halign: 'left', cellWidth: 29 },
  };
  for (let c = dayStartCol; c <= dayEndCol; c++) {
    columnStyles[c] = { halign: 'center', cellWidth: 5.95 };
  }
  const summaryWidths = [5.8, 5.8, 5.8, 5.8, 7.5, 5.8, 5.8, 6.8, 5.8];
  summaryWidths.forEach((w, idx) => {
    columnStyles[summaryStartCol + idx] = {
      halign: 'right',
      cellWidth: w,
      fontStyle: idx === 4 ? 'bold' : 'normal',
    };
  });

  autoTable(doc, {
    startY,
    head: [headRow],
    body: bodyRows,
    theme: 'grid',
    showHead: 'everyPage',
    tableWidth: 'wrap',
    margin: { left: 6, right: 6, top: 28, bottom: 16 },
    styles: {
      fontSize: 5.0,
      cellPadding: { top: 0.85, right: 0.2, bottom: 0.85, left: 0.2 },
      valign: 'middle',
      halign: 'center',
      lineColor: [215, 215, 215],
      lineWidth: 0.18,
      textColor: [20, 20, 20],
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [17, 17, 17],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 5.0,
      halign: 'center',
    },
    columnStyles,
    didParseCell: (data) => {
      const colIdx = data.column.index;
      if (data.section === 'head') {
        if (sundayIndices.has(colIdx)) {
          data.cell.styles.fillColor = [64, 64, 64];
        } else if (colIdx >= summaryStartCol) {
          data.cell.styles.fillColor = [38, 38, 38];
        }
        if (colIdx <= 1) {
          data.cell.styles.halign = 'left';
        }
        return;
      }

      if (data.section === 'body') {
        const rowIdx = data.row.index;

        if (rowIdx === totalsRowIdx) {
          data.cell.styles.fillColor = [236, 236, 236];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [0, 0, 0];
          return;
        }

        const dailyCode = dailyRowMeta.get(rowIdx);
        if (dailyCode) {
          const def = DUTY_MAP[dailyCode];
          if (colIdx === 0) {
            data.cell.styles.fillColor = def.pdfFillRgb;
            data.cell.styles.textColor = def.pdfTextRgb;
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.halign = 'center';
          } else if (colIdx >= dayStartCol && colIdx <= dayEndCol) {
            const countVal = Number(data.cell.raw ?? 0);
            if (sundayIndices.has(colIdx)) {
              data.cell.styles.fillColor = [242, 242, 242];
            } else {
              data.cell.styles.fillColor = [255, 255, 255];
            }
            if (countVal > 0) {
              data.cell.styles.textColor = [17, 17, 17];
              data.cell.styles.fontStyle = 'bold';
            } else {
              data.cell.styles.textColor = [155, 155, 155];
              data.cell.styles.fontStyle = 'normal';
            }
          } else {
            data.cell.styles.fillColor = [250, 250, 250];
          }
          return;
        }

        if (colIdx >= dayStartCol && colIdx <= dayEndCol) {
          const rawVal = String(data.cell.raw ?? '').trim() as DutyCode;
          if (VALID_DUTY_CODES.has(rawVal)) {
            const def = DUTY_MAP[rawVal];
            data.cell.styles.fillColor = def.pdfFillRgb;
            data.cell.styles.textColor = def.pdfTextRgb;
            data.cell.styles.fontStyle = 'bold';
          } else if (sundayIndices.has(colIdx)) {
            data.cell.styles.fillColor = [242, 242, 242];
          }
        } else if (colIdx >= summaryStartCol) {
          data.cell.styles.fillColor = [250, 250, 250];
        }
      }
    },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawPageHeader(
          doc,
          'Monthly Duty Roster, Staff Totals & Daily Counts (Report A - Continued)',
          summary,
          settings,
          preparedBy
        );
      }
    },
  });

  const pageHeight = doc.internal.pageSize.getHeight();
  let legendY = (doc.lastAutoTable?.finalY ?? startY + 30) + 4;
  if (legendY + 12 > pageHeight - 14) {
    doc.addPage('a4', 'landscape');
    legendY =
      drawPageHeader(
        doc,
        'Monthly Duty Roster & Legend (Report A - Continued)',
        summary,
        settings,
        preparedBy
      ) + 2;
  }

  drawLegendStrip(doc, legendY);
}

function appendDailyAnalysisSection(
  doc: PdfDocWithTable,
  summary: RosterSummaryTotals,
  settings: AppSettings,
  preparedBy: string
): void {
  const startY = drawPageHeader(
    doc,
    'Daily Shift, Off & Leave Analysis (Report C)',
    summary,
    settings,
    preparedBy
  );

  const bodyRows = summary.dailyStats.map((row) => {
    const shiftStaffSummary = [
      row.morningStaff.length > 0
        ? `M: ${row.morningStaff.map((s) => s.name.split(' ')[0]).join(', ')}`
        : '',
      row.eveningStaff.length > 0
        ? `E: ${row.eveningStaff.map((s) => s.name.split(' ')[0]).join(', ')}`
        : '',
      row.nightStaff.length > 0
        ? `N: ${row.nightStaff.map((s) => s.name.split(' ')[0]).join(', ')}`
        : '',
    ]
      .filter(Boolean)
      .join(' | ');

    return [
      row.dateIso,
      row.weekdayShort,
      String(row.M),
      String(row.E),
      String(row.N),
      String(row.totalWorkingShifts),
      String(row.O),
      String(row.EL),
      String(row.CL),
      String(row.CCL),
      String(row.ML),
      String(row.totalLeaves),
      shiftStaffSummary || '—',
    ];
  });

  const totalWorkingAll = summary.M + summary.E + summary.N;
  bodyRows.push([
    'TOTAL',
    `${summary.daysInMonth}d`,
    String(summary.M),
    String(summary.E),
    String(summary.N),
    String(totalWorkingAll),
    String(summary.O),
    String(summary.EL),
    String(summary.CL),
    String(summary.CCL),
    String(summary.ML),
    String(summary.totalLeaves),
    'Active Shifts = M+E+N',
  ]);

  const totalsRowIdx = bodyRows.length - 1;

  autoTable(doc, {
    startY,
    head: [
      [
        'Date',
        'Day',
        'M',
        'E',
        'N',
        'Shifts',
        'O',
        'EL',
        'CL',
        'CCL',
        'ML',
        'Leaves',
        'Assigned Shift Staff (M / E / N)',
      ],
    ],
    body: bodyRows,
    theme: 'grid',
    showHead: 'everyPage',
    margin: { left: 8, right: 8, top: 28, bottom: 16 },
    styles: {
      fontSize: 6.5,
      cellPadding: 1.5,
      lineColor: [220, 220, 220],
      lineWidth: 0.18,
      textColor: [20, 20, 20],
      valign: 'middle',
    },
    headStyles: {
      fillColor: [17, 17, 17],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 6.5,
    },
    columnStyles: {
      0: { cellWidth: 18 },
      1: { cellWidth: 14.5 },
      2: { halign: 'right', cellWidth: 7 },
      3: { halign: 'right', cellWidth: 7 },
      4: { halign: 'right', cellWidth: 7 },
      5: { halign: 'right', cellWidth: 10, fontStyle: 'bold' },
      6: { halign: 'right', cellWidth: 7 },
      7: { halign: 'right', cellWidth: 7 },
      8: { halign: 'right', cellWidth: 7 },
      9: { halign: 'right', cellWidth: 8 },
      10: { halign: 'right', cellWidth: 7 },
      11: { halign: 'right', cellWidth: 10.5, fontStyle: 'bold' },
      12: { halign: 'left', cellWidth: 80 },
    },
    didParseCell: (data) => {
      if (data.section === 'head') {
        if (data.column.index === 5 || data.column.index === 11) {
          data.cell.styles.fillColor = [45, 45, 45];
        }
      }
      if (data.section === 'body') {
        if (data.row.index === totalsRowIdx) {
          data.cell.styles.fillColor = [235, 235, 235];
          data.cell.styles.fontStyle = 'bold';
          return;
        }
        const dayIdx = data.row.index;
        const isSun = summary.dailyStats[dayIdx]?.isSunday;
        if (data.column.index === 5) {
          data.cell.styles.fillColor = [238, 238, 238];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.column.index === 11) {
          data.cell.styles.fillColor = [245, 245, 245];
          data.cell.styles.fontStyle = 'bold';
        } else if (isSun) {
          data.cell.styles.fillColor = [245, 245, 245];
          if (data.column.index <= 1) {
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawPageHeader(
          doc,
          'Daily Shift, Off & Leave Analysis (Report C - Continued)',
          summary,
          settings,
          preparedBy
        );
      }
    },
  });

  const finalY = doc.lastAutoTable?.finalY ?? startY + 40;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text(
    'Note: Active Shifts (M + E + N) strictly exclude Normal Off (O) and Leaves (EL + CL + CCL + ML).',
    8,
    finalY + 5.5
  );
}

function appendIndividualAnalysisSection(
  doc: PdfDocWithTable,
  roster: MonthlyRoster,
  summary: RosterSummaryTotals,
  settings: AppSettings,
  preparedBy: string
): void {
  const startY = drawPageHeader(
    doc,
    'Individual Monthly Staff Analysis (Report B)',
    summary,
    settings,
    preparedBy
  );

  const summaryRows = summary.employeeStats.map((emp) => [
    `${emp.staff.name} (${emp.staff.employeeId})`,
    String(emp.M),
    String(emp.E),
    String(emp.N),
    String(emp.O),
    String(emp.sundayOff),
    String(emp.EL),
    String(emp.CL),
    String(emp.CCL),
    String(emp.ML),
  ]);

  summaryRows.push([
    `TOTAL (${summary.staffCount} Staff)`,
    String(summary.M),
    String(summary.E),
    String(summary.N),
    String(summary.O),
    String(summary.sundayOff),
    String(summary.EL),
    String(summary.CL),
    String(summary.CCL),
    String(summary.ML),
  ]);

  autoTable(doc, {
    startY,
    head: [['Employee', 'M', 'E', 'N', 'O', 'Sunday Off', 'EL', 'CL', 'CCL', 'ML']],
    body: summaryRows,
    theme: 'grid',
    showHead: 'everyPage',
    margin: { left: 12, right: 12, top: 28, bottom: 16 },
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      lineColor: [220, 220, 220],
      lineWidth: 0.2,
      textColor: [20, 20, 20],
      halign: 'right',
    },
    headStyles: {
      fillColor: [17, 17, 17],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'left', cellWidth: 56 },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === summaryRows.length - 1) {
        data.cell.styles.fillColor = [240, 240, 240];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  let y = (doc.lastAutoTable?.finalY ?? startY + 40) + 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(70, 70, 70);
  doc.text(
    'Rule Verification: Sunday Off is strictly a subset of Total O (never added to Total O).',
    12,
    y
  );
  y += 6;

  // Individual Employee Day-by-Day Tables
  for (const emp of summary.employeeStats) {
    const pageHeight = doc.internal.pageSize.getHeight();
    if (y + 34 > pageHeight - 16) {
      doc.addPage('a4', 'portrait');
      y = drawPageHeader(
        doc,
        'Individual Staff Schedule Details (Continued)',
        summary,
        settings,
        preparedBy
      );
    }

    const rowDays = summary.calendarDays.map((d) => String(d.day));
    const rowCodes = summary.calendarDays.map((d) => {
      const code = roster.assignments[emp.staff.staffId]?.[d.day];
      return code ?? '—';
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    doc.text(
      `${emp.staff.name} (${emp.staff.employeeId})  ·  M:${emp.M}  E:${emp.E}  N:${emp.N}  O:${emp.O} (Sun Off:${emp.sundayOff})  Leaves:${emp.totalLeaves}`,
      12,
      y + 3
    );

    autoTable(doc, {
      startY: y + 5,
      head: [rowDays],
      body: [rowCodes],
      theme: 'grid',
      margin: { left: 12, right: 12, bottom: 16 },
      styles: {
        fontSize: 6,
        cellPadding: 1,
        halign: 'center',
        lineColor: [220, 220, 220],
        lineWidth: 0.15,
      },
      headStyles: {
        fillColor: [242, 242, 242],
        textColor: [20, 20, 20],
        fontStyle: 'bold',
      },
      didParseCell: (data) => {
        if (data.section === 'body') {
          const code = String(data.cell.raw ?? '').trim() as DutyCode;
          if (VALID_DUTY_CODES.has(code)) {
            const def = DUTY_MAP[code];
            data.cell.styles.fillColor = def.pdfFillRgb;
            data.cell.styles.textColor = def.pdfTextRgb;
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
    });

    y = (doc.lastAutoTable?.finalY ?? y + 18) + 6;
  }

  drawLegendStrip(doc, y);
}

export function generateAndDownloadReportPdf(
  reportType: PdfReportType,
  roster: MonthlyRoster,
  settings: AppSettings,
  preparedByOverride?: string,
  staffList?: StaffMember[]
): string {
  const resolvedRoster = resolveRosterStaffSnapshots(roster, staffList);
  const summary = calculateRosterSummary(resolvedRoster, staffList);
  const preparedBy = (preparedByOverride ?? settings.defaultPreparedBy).trim() || 'Supervisor';
  const generatedAtStr = new Date().toLocaleString();

  const initialOrientation =
    reportType === 'roster' || reportType === 'combined' ? 'landscape' : 'portrait';

  const doc = new jsPDF({
    orientation: initialOrientation,
    unit: 'mm',
    format: 'a4',
  }) as PdfDocWithTable;

  if (reportType === 'roster') {
    appendRosterGridSection(doc, resolvedRoster, summary, settings, preparedBy);
  } else if (reportType === 'individual') {
    appendIndividualAnalysisSection(doc, resolvedRoster, summary, settings, preparedBy);
  } else if (reportType === 'daily') {
    appendDailyAnalysisSection(doc, summary, settings, preparedBy);
  } else {
    // Combined report: Landscape Roster -> Portrait Daily -> Portrait Individual
    appendRosterGridSection(doc, resolvedRoster, summary, settings, preparedBy);
    doc.addPage('a4', 'portrait');
    appendDailyAnalysisSection(doc, summary, settings, preparedBy);
    doc.addPage('a4', 'portrait');
    appendIndividualAnalysisSection(doc, resolvedRoster, summary, settings, preparedBy);
  }

  stampAllPageFooters(doc, preparedBy, generatedAtStr);

  const suffixMap: Record<PdfReportType, string> = {
    roster: 'Monthly-Duty-Roster',
    individual: 'Individual-Staff-Analysis',
    daily: 'Daily-Shift-Analysis',
    combined: 'Complete-Combined-Report',
  };

  const filename = `DutyRoster_${roster.id}_${suffixMap[reportType]}.pdf`;
  doc.save(filename);
  return filename;
}

/**
 * Clean, roster-only printable PDF exclusively for the Duty Roster screen's
 * "Download PDF" button (excludes all Monthly Staff & Daily Analysis sections).
 */
export function generateRosterOnlyPDF(
  roster: MonthlyRoster,
  settings: AppSettings,
  preparedByOverride?: string,
  staffList?: StaffMember[]
): string {
  const resolvedRoster = resolveRosterStaffSnapshots(roster, staffList);
  const summary = calculateRosterSummary(resolvedRoster, staffList);
  const preparedBy = (preparedByOverride ?? settings.defaultPreparedBy).trim() || 'Supervisor';
  const generatedAtStr = new Date().toLocaleString();

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  }) as PdfDocWithTable;

  const startY = drawPageHeader(
    doc,
    'Monthly Duty Roster Schedule',
    summary,
    settings,
    preparedBy
  );

  const headRow = [
    'Employee ID',
    'Employee Name',
    ...summary.calendarDays.map((d) => `${d.day}\n${d.weekdayShort}`),
  ];

  type PdfCellInput = string | { content: string; colSpan: number };

  const bodyRows: PdfCellInput[][] = summary.employeeStats.map((empStats) => {
    const emp = empStats.staff;
    const dayCells = summary.calendarDays.map((d) => {
      const code = resolvedRoster.assignments[emp.staffId]?.[d.day];
      return code ?? '';
    });
    return [emp.employeeId, emp.name, ...dayCells];
  });

  // Daily count footer rows (M, E, N only) aligned under each calendar date
  const dailyMetrics: Array<{
    code: DutyCode;
    getDayCount: (r: (typeof summary.dailyStats)[number]) => number;
  }> = [
    { code: 'M', getDayCount: (r) => r.M },
    { code: 'E', getDayCount: (r) => r.E },
    { code: 'N', getDayCount: (r) => r.N },
  ];

  const dailyRowMeta = new Map<number, DutyCode>();
  for (const metric of dailyMetrics) {
    const rowIdx = bodyRows.length;
    dailyRowMeta.set(rowIdx, metric.code);
    bodyRows.push([
      { content: metric.code, colSpan: 2 },
      ...summary.dailyStats.map((d) => String(metric.getDayCount(d))),
    ]);
  }

  const dayStartCol = 2;
  const dayEndCol = dayStartCol + summary.daysInMonth - 1;
  const sundayIndices = new Set(
    summary.calendarDays
      .map((d, idx) => (d.isSunday ? idx + dayStartCol : -1))
      .filter((idx) => idx >= dayStartCol)
  );

  const columnStyles: Record<
    number,
    { halign?: 'left' | 'center' | 'right'; cellWidth?: number; fontStyle?: 'normal' | 'bold' }
  > = {
    0: { halign: 'left', cellWidth: 18 },
    1: { halign: 'left', cellWidth: 44 },
  };
  for (let c = dayStartCol; c <= dayEndCol; c++) {
    columnStyles[c] = { halign: 'center', cellWidth: 6.9 };
  }

  autoTable(doc, {
    startY,
    head: [headRow],
    body: bodyRows,
    theme: 'grid',
    showHead: 'everyPage',
    tableWidth: 'wrap',
    margin: { left: 8, right: 8, top: 28, bottom: 16 },
    styles: {
      fontSize: 5.8,
      cellPadding: { top: 1.2, right: 0.3, bottom: 1.2, left: 0.3 },
      valign: 'middle',
      halign: 'center',
      lineColor: [215, 215, 215],
      lineWidth: 0.18,
      textColor: [20, 20, 20],
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [17, 17, 17],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 5.5,
      halign: 'center',
    },
    columnStyles,
    didParseCell: (data) => {
      const colIdx = data.column.index;
      if (data.section === 'head') {
        if (sundayIndices.has(colIdx)) {
          data.cell.styles.fillColor = [64, 64, 64];
        }
        if (colIdx <= 1) {
          data.cell.styles.halign = 'left';
        }
        return;
      }

      if (data.section === 'body') {
        const dailyCode = dailyRowMeta.get(data.row.index);
        if (dailyCode) {
          const def = DUTY_MAP[dailyCode];
          if (colIdx === 0) {
            data.cell.styles.fillColor = def.pdfFillRgb;
            data.cell.styles.textColor = def.pdfTextRgb;
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.halign = 'center';
          } else if (colIdx >= dayStartCol && colIdx <= dayEndCol) {
            const countVal = Number(data.cell.raw ?? 0);
            data.cell.styles.fillColor = sundayIndices.has(colIdx)
              ? [242, 242, 242]
              : [255, 255, 255];
            if (countVal > 0) {
              data.cell.styles.textColor = [17, 17, 17];
              data.cell.styles.fontStyle = 'bold';
            } else {
              data.cell.styles.textColor = [155, 155, 155];
              data.cell.styles.fontStyle = 'normal';
            }
          }
          return;
        }

        if (colIdx >= dayStartCol && colIdx <= dayEndCol) {
          const rawVal = String(data.cell.raw ?? '').trim() as DutyCode;
          if (VALID_DUTY_CODES.has(rawVal)) {
            const def = DUTY_MAP[rawVal];
            data.cell.styles.fillColor = def.pdfFillRgb;
            data.cell.styles.textColor = def.pdfTextRgb;
            data.cell.styles.fontStyle = 'bold';
          } else if (sundayIndices.has(colIdx)) {
            data.cell.styles.fillColor = [242, 242, 242];
          }
        }
      }
    },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawPageHeader(
          doc,
          'Monthly Duty Roster Schedule (Continued)',
          summary,
          settings,
          preparedBy
        );
      }
    },
  });

  const pageHeight = doc.internal.pageSize.getHeight();
  let legendY = (doc.lastAutoTable?.finalY ?? startY + 30) + 4.5;
  if (legendY + 12 > pageHeight - 14) {
    doc.addPage('a4', 'landscape');
    legendY =
      drawPageHeader(
        doc,
        'Monthly Duty Roster Schedule - Legend',
        summary,
        settings,
        preparedBy
      ) + 2;
  }

  drawLegendStrip(doc, legendY);
  stampAllPageFooters(doc, preparedBy, generatedAtStr);

  const filename = `DutyRoster_${roster.id}_Duty-Roster-Schedule.pdf`;
  doc.save(filename);
  return filename;
}
