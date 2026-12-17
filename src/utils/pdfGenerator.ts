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
    'Monthly Duty Roster (Report A)',
    summary,
    settings,
    preparedBy
  );

  const headRow = [
    'Employee',
    ...summary.calendarDays.map((d) => `${d.day}\n${d.weekdayShort[0]}`),
    'M',
    'E',
    'N',
    'O',
    'Sun O',
  ];

  const bodyRows = summary.employeeStats.map((empStats) => {
    const emp = empStats.staff;
    const dayCells = summary.calendarDays.map((d) => {
      const code = roster.assignments[emp.staffId]?.[d.day];
      return code ?? '';
    });
    return [
      `${emp.name}\n(${emp.employeeId})`,
      ...dayCells,
      String(empStats.M),
      String(empStats.E),
      String(empStats.N),
      String(empStats.O),
      String(empStats.sundayOff),
    ];
  });

  const sundayIndices = new Set(
    summary.calendarDays
      .map((d, idx) => (d.isSunday ? idx + 1 : -1))
      .filter((idx) => idx > 0)
  );

  autoTable(doc, {
    startY,
    head: [headRow],
    body: bodyRows,
    theme: 'grid',
    showHead: 'everyPage',
    margin: { left: 10, right: 10, top: 28, bottom: 16 },
    styles: {
      fontSize: 6.5,
      cellPadding: 1.3,
      valign: 'middle',
      halign: 'center',
      lineColor: [220, 220, 220],
      lineWidth: 0.2,
      textColor: [20, 20, 20],
    },
    headStyles: {
      fillColor: [17, 17, 17],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 6.5,
    },
    columnStyles: {
      0: { halign: 'left', cellWidth: 32 },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && sundayIndices.has(data.column.index)) {
        data.cell.styles.fillColor = [55, 55, 55];
      }
      if (data.section === 'body') {
        const colIdx = data.column.index;
        if (colIdx >= 1 && colIdx <= summary.daysInMonth) {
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
          'Monthly Duty Roster (Report A - Continued)',
          summary,
          settings,
          preparedBy
        );
      }
    },
  });

  const finalY = doc.lastAutoTable?.finalY ?? startY + 30;
  drawLegendStrip(doc, finalY + 5);
}

function appendDailyAnalysisSection(
  doc: PdfDocWithTable,
  summary: RosterSummaryTotals,
  settings: AppSettings,
  preparedBy: string
): void {
  const startY = drawPageHeader(
    doc,
    'Daily Shift Analysis (Report C)',
    summary,
    settings,
    preparedBy
  );

  const bodyRows = summary.dailyStats.map((row) => [
    row.dateIso,
    row.weekdayFull,
    String(row.M),
    String(row.E),
    String(row.N),
    row.morningStaff.map((s) => s.name.split(' ')[0]).join(', ') || '—',
    row.eveningStaff.map((s) => s.name.split(' ')[0]).join(', ') || '—',
    row.nightStaff.map((s) => s.name.split(' ')[0]).join(', ') || '—',
  ]);

  autoTable(doc, {
    startY,
    head: [['Date', 'Day', 'M', 'E', 'N', 'Morning Staff', 'Evening Staff', 'Night Staff']],
    body: bodyRows,
    theme: 'grid',
    showHead: 'everyPage',
    margin: { left: 12, right: 12, top: 28, bottom: 16 },
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
      lineColor: [225, 225, 225],
      lineWidth: 0.2,
      textColor: [20, 20, 20],
    },
    headStyles: {
      fillColor: [17, 17, 17],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 21 },
      2: { halign: 'right', cellWidth: 10 },
      3: { halign: 'right', cellWidth: 10 },
      4: { halign: 'right', cellWidth: 10 },
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const dayIdx = data.row.index;
        const isSun = summary.dailyStats[dayIdx]?.isSunday;
        if (isSun) {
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
          'Daily Shift Analysis (Report C - Continued)',
          summary,
          settings,
          preparedBy
        );
      }
    },
  });

  const finalY = doc.lastAutoTable?.finalY ?? startY + 40;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(80, 80, 80);
  doc.text(
    'Note: Morning (M), Evening (E), and Night (N) counts strictly exclude Normal Off (O) and all Leave codes.',
    12,
    finalY + 6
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
