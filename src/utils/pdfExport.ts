import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ReportTeacherRow, TetReportPayload } from '../types';

function formatTeacherCells(
  slNo: number,
  t: ReportTeacherRow,
  blankForEmpty: boolean,
  schoolName?: string
): string[] {
  const row = [
    String(slNo),
    t.name,
    t.mobile || '',
    t.tetPassedStatus || (blankForEmpty ? '' : 'Pending'),
    t.appliedStatus || (blankForEmpty ? '' : t.tetPassedStatus === 'Not Passed' ? 'Pending' : ''),
  ];
  if (schoolName !== undefined) {
    row.push(schoolName);
  }
  return row;
}

function drawPdfHeader(doc: jsPDF, report: TetReportPayload, pageWidth: number) {
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(0, 0, 0);

  doc.setFontSize(12.5);
  doc.text(report.title || 'TET INFORMATION SYSTEM', pageWidth / 2, 20, { align: 'center' });

  doc.setFontSize(11);
  doc.text(
    report.subtitle || 'DISTRICT EDUCATIONAL OFFICE MARTHANDAM (Secondary)',
    pageWidth / 2,
    26.5,
    { align: 'center' }
  );
}

export function downloadTetReportPdf(report: TetReportPayload, blankForEmpty = true) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const printableWidth = pageWidth - marginX * 2; // 182mm

  if (report.isAllSchoolsReport) {
    drawPdfHeader(doc, report, pageWidth);

    let sl = 1;
    const allRows = report.schools.flatMap((school) =>
      school.teachers.map((t) => formatTeacherCells(sl++, t, blankForEmpty, school.name))
    );
    const body =
      allRows.length > 0 ? allRows : [['', 'No teachers matching selected filter', '', '', '', '']];

    autoTable(doc, {
      startY: 32,
      margin: { left: marginX, right: marginX, top: 18, bottom: 14 },
      head: [['Sl.No.', 'Name of the Teacher', 'Mobile No.', 'TET Passed Status', 'Applied Status', 'School Name']],
      body,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.8,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.3,
        fillColor: [255, 255, 255],
        cellPadding: { top: 2.0, right: 2.0, bottom: 2.0, left: 2.0 },
        valign: 'middle',
      },
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        fontStyle: 'bold',
        halign: 'center',
        lineColor: [0, 0, 0],
        lineWidth: 0.35,
      },
      columnStyles: {
        0: { cellWidth: printableWidth * 0.07, halign: 'center' },
        1: { cellWidth: printableWidth * 0.27, halign: 'left' },
        2: { cellWidth: printableWidth * 0.14, halign: 'center' },
        3: { cellWidth: printableWidth * 0.14, halign: 'center' },
        4: { cellWidth: printableWidth * 0.13, halign: 'center' },
        5: { cellWidth: printableWidth * 0.25, halign: 'left' },
      },
      didDrawPage: (data) => {
        if (data.pageNumber > 1) {
          doc.setFontSize(8.5);
          doc.setTextColor(80, 80, 80);
          doc.text(`${report.title} — All Schools (contd.)`, marginX, 12);
          doc.setTextColor(0, 0, 0);
        }
      },
    });

    doc.save('TET_Information_Marthandam_All_Schools.pdf');
    return;
  }

  report.schools.forEach((school, idx) => {
    if (idx > 0) {
      doc.addPage();
    }

    drawPdfHeader(doc, report, pageWidth);

    // Left-aligned School Name line
    doc.setFontSize(10.5);
    doc.text(`School Name : ${school.name}`, marginX, 34.5);

    const rows =
      school.teachers.length > 0
        ? school.teachers.map((t) => formatTeacherCells(t.slNo, t, blankForEmpty))
        : [['', 'No teachers matching selected filter', '', '', '']];

    autoTable(doc, {
      startY: 38,
      margin: { left: marginX, right: marginX, top: 18, bottom: 14 },
      head: [['Sl.No.', 'Name of the Teacher', 'Mobile No.', 'TET Passed Status', 'Applied Status']],
      body: rows,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 9.5,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.3,
        fillColor: [255, 255, 255],
        cellPadding: { top: 2.2, right: 2.5, bottom: 2.2, left: 2.5 },
        valign: 'middle',
      },
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        fontStyle: 'bold',
        halign: 'center',
        lineColor: [0, 0, 0],
        lineWidth: 0.35,
      },
      columnStyles: {
        0: { cellWidth: printableWidth * 0.085, halign: 'center' },
        1: { cellWidth: printableWidth * 0.385, halign: 'left' },
        2: { cellWidth: printableWidth * 0.185, halign: 'center' },
        3: { cellWidth: printableWidth * 0.185, halign: 'center' },
        4: { cellWidth: printableWidth * 0.16, halign: 'center' },
      },
      didDrawPage: (data) => {
        // On continuation pages of the same school, keep compact school reference at top
        if (data.pageNumber > 1) {
          doc.setFontSize(8.5);
          doc.setTextColor(80, 80, 80);
          doc.text(`${report.title} — ${school.name} (contd.)`, marginX, 12);
          doc.setTextColor(0, 0, 0);
        }
      },
    });
  });

  const filename =
    report.schools.length === 1
      ? `TET_Information_${report.schools[0].name.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`
      : `TET_Information_Marthandam_${report.schools.length}_Schools.pdf`;

  doc.save(filename);
}

