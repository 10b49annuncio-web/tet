import React from 'react';
import type { TetReportPayload } from '../types';

interface TetReportViewProps {
  report: TetReportPayload;
  blankForPending?: boolean;
}

export const TetReportView: React.FC<TetReportViewProps> = ({ report, blankForPending = false }) => {
  if (!report.schools.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
        No schools or teachers match the selected report filters.
      </div>
    );
  }

  return (
    <div className="print-only-container space-y-8">
      {report.schools.map((school) => (
        <div
          key={school.udiseCode}
          className="tet-report-sheet mx-auto w-full max-w-[210mm] bg-white shadow-md border border-slate-200 px-8 py-10 sm:px-12 sm:py-12"
        >
          {/* Official Header matching TET INFORMATION SYSTEM PDF */}
          <div className="text-center mb-5 leading-snug">
            <div className="text-[15px] tracking-wide uppercase font-normal text-black">
              {report.title || 'TET INFORMATION SYSTEM'}
            </div>
            <div className="text-[13.5px] font-normal text-black mt-0.5">
              {report.subtitle || 'DISTRICT EDUCATIONAL OFFICE MARTHANDAM (Secondary)'}
            </div>
          </div>

          <div className="text-[12.5px] font-normal text-black mb-2">
            School Name : <span className="font-semibold">{school.name}</span>
          </div>

          <table className="tet-report-table">
            <thead>
              <tr>
                <th style={{ width: '8%' }}>Sl.No.</th>
                <th style={{ width: '38%' }}>Name of the Teacher</th>
                <th style={{ width: '19%' }}>Mobile No.</th>
                <th style={{ width: '19%' }}>TET Passed Status</th>
                <th style={{ width: '16%' }}>Applied Status</th>
              </tr>
            </thead>
            <tbody>
              {school.teachers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-6 text-slate-500">
                    No teachers matching selected criteria
                  </td>
                </tr>
              ) : (
                school.teachers.map((row) => {
                  const tetDisplay =
                    row.tetPassedStatus || (blankForPending ? '' : 'Pending');
                  const appliedDisplay =
                    row.appliedStatus ||
                    (blankForPending
                      ? ''
                      : row.tetPassedStatus === 'Not Passed'
                      ? 'Pending'
                      : '');

                  return (
                    <tr key={row.id}>
                      <td className="text-center">{row.slNo}</td>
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
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
};

