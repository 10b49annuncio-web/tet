import React from 'react';
import type { ReportTeacherRow, TetReportPayload } from '../types';

interface TetReportViewProps {
  report: TetReportPayload;
  blankForPending?: boolean;
}

interface ReportTableSection {
  key: string;
  schoolHeader?: string;
  showSchoolColumn: boolean;
  rows: Array<{ slNo: number; teacher: ReportTeacherRow; schoolName: string }>;
}

function renderTeacherRow(
  item: { slNo: number; teacher: ReportTeacherRow; schoolName: string },
  showSchoolColumn: boolean,
  blankForPending: boolean
) {
  const { slNo, teacher: row, schoolName } = item;
  const tetDisplay = row.tetPassedStatus || (blankForPending ? '' : 'Pending');
  const appliedDisplay =
    row.appliedStatus ||
    (blankForPending ? '' : row.tetPassedStatus === 'Not Passed' ? 'Pending' : '');

  return (
    <tr key={row.id}>
      <td className="text-center">{slNo}</td>
      <td className="text-left font-normal">{row.name}</td>
      <td className="text-center">{row.mobile || ''}</td>
      <td
        className={`text-center ${
          !row.tetPassedStatus ? 'text-slate-400 italic' : 'text-black'
        }`}
      >
        {tetDisplay}
      </td>
      <td
        className={`text-center ${
          row.tetPassedStatus === 'Not Passed' && !row.appliedStatus
            ? 'text-amber-700 italic'
            : !row.appliedStatus
            ? 'text-slate-400 italic'
            : 'text-black'
        }`}
      >
        {appliedDisplay}
      </td>
      {showSchoolColumn && <td className="text-left font-normal">{schoolName}</td>}
    </tr>
  );
}

export const TetReportView: React.FC<TetReportViewProps> = ({ report, blankForPending = false }) => {
  if (!report.schools.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        No schools or teachers match the selected report filters.
      </div>
    );
  }

  const sections: ReportTableSection[] = report.isAllSchoolsReport
    ? [
        {
          key: 'all-schools',
          showSchoolColumn: true,
          rows: report.schools
            .flatMap((school) => school.teachers.map((teacher) => ({ teacher, schoolName: school.name })))
            .map((entry, idx) => ({ slNo: idx + 1, ...entry })),
        },
      ]
    : report.schools.map((school) => ({
        key: school.udiseCode,
        schoolHeader: school.name,
        showSchoolColumn: false,
        rows: school.teachers.map((teacher) => ({
          slNo: teacher.slNo,
          teacher,
          schoolName: school.name,
        })),
      }));

  return (
    <div className="print-only-container space-y-6 sm:space-y-8 w-full min-w-0">
      {sections.map((section) => (
        <div
          key={section.key}
          className="tet-report-sheet mx-auto w-full sm:max-w-[210mm] bg-white shadow-md border border-slate-200 px-3.5 py-5 sm:px-8 sm:py-10 md:px-12 md:py-12 rounded-lg sm:rounded-none"
        >
          {/* Official Header matching TET INFORMATION SYSTEM PDF */}
          <div className="text-center mb-4 sm:mb-5 leading-snug">
            <div className="text-[14px] sm:text-[15px] tracking-wide uppercase font-normal text-black">
              {report.title || 'TET INFORMATION SYSTEM'}
            </div>
            <div className="text-[12.5px] sm:text-[13.5px] font-normal text-black mt-0.5">
              {report.subtitle || 'DISTRICT EDUCATIONAL OFFICE MARTHANDAM (Secondary)'}
            </div>
          </div>

          {section.schoolHeader && (
            <div className="text-[12px] sm:text-[12.5px] font-normal text-black mb-2">
              School Name : <span className="font-semibold">{section.schoolHeader}</span>
            </div>
          )}

          <div className="tet-report-table-wrap">
            <table
              className={`tet-report-table ${
                section.showSchoolColumn ? 'min-w-[560px] sm:min-w-full' : 'min-w-[460px] sm:min-w-full'
              }`}
            >
              <thead>
                <tr>
                  <th style={{ width: section.showSchoolColumn ? '7%' : '8%' }}>Sl.No.</th>
                  <th style={{ width: section.showSchoolColumn ? '27%' : '38%' }}>Name of the Teacher</th>
                  <th style={{ width: section.showSchoolColumn ? '14%' : '19%' }}>Mobile No.</th>
                  <th style={{ width: section.showSchoolColumn ? '14%' : '19%' }}>TET Passed Status</th>
                  <th style={{ width: section.showSchoolColumn ? '13%' : '16%' }}>Applied Status</th>
                  {section.showSchoolColumn && <th style={{ width: '25%' }}>School Name</th>}
                </tr>
              </thead>
              <tbody>
                {section.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={section.showSchoolColumn ? 6 : 5}
                      className="text-center py-6 text-slate-500"
                    >
                      No teachers matching selected criteria
                    </td>
                  </tr>
                ) : (
                  section.rows.map((item) =>
                    renderTeacherRow(item, section.showSchoolColumn, blankForPending)
                  )
                )}
              </tbody>
            </table>
          </div>
          {section.rows.length > 0 && (
            <div className="sm:hidden no-print mt-2 text-[11px] text-slate-400 text-right">
              Swipe table horizontally to view all columns
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

