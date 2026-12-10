import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Lock,
  LogOut,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../api';
import type {
  AdminOverviewResponse,
  AppliedStatus,
  AuthUser,
  School,
  SchoolStats,
  Teacher,
  TetPassedStatus,
  TetReportPayload,
} from '../types';
import { downloadTetReportPdf } from '../utils/pdfExport';
import { ChangePasswordModal } from './ChangePasswordModal';
import { TetReportView } from './TetReportView';

interface AdminPortalProps {
  user: AuthUser;
  onLogout: () => void;
}

type AdminTab = 'overview' | 'report' | 'editor' | 'data';

export const AdminPortal: React.FC<AdminPortalProps> = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [showPassModal, setShowPassModal] = useState(false);

  // Overview school table filters
  const [schoolSearch, setSchoolSearch] = useState('');
  const [blockFilter, setBlockFilter] = useState('ALL');
  const [subFilter, setSubFilter] = useState('ALL');

  // Report tab state
  const [reportScope, setReportScope] = useState<'single' | 'block' | 'all'>('single');
  const [reportUdise, setReportUdise] = useState<string>('');
  const [reportBlock, setReportBlock] = useState<string>('THIRUVATTAR');
  const [reportCadre, setReportCadre] = useState<string>('ALL');
  const [reportStatus, setReportStatus] = useState<string>('ALL');
  const [blankPending, setBlankPending] = useState<boolean>(false);
  const [reportData, setReportData] = useState<TetReportPayload | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Editor tab state
  const [editorUdise, setEditorUdise] = useState<string>('');
  const [editorSchool, setEditorSchool] = useState<School | null>(null);
  const [editorTeachers, setEditorTeachers] = useState<Teacher[]>([]);
  const [editorStats, setEditorStats] = useState<SchoolStats | null>(null);
  const [editorSearch, setEditorSearch] = useState('');
  const [editorLoading, setEditorLoading] = useState(false);
  const [resetPassValue, setResetPassValue] = useState('school@123');

  // Data upload state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadMode, setUploadMode] = useState<'merge' | 'replace'>('merge');
  const [uploading, setUploading] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3000);
  };

  const loadOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getAdminOverview();
      setOverview(res);
      if (!reportUdise && res.schools.length > 0) {
        setReportUdise(res.schools[0].udiseCode);
      }
      if (!editorUdise && res.schools.length > 0) {
        setEditorUdise(res.schools[0].udiseCode);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load district overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [user.username]);

  const reportParams = useMemo(() => {
    const params: Record<string, string> = {
      cadre: reportCadre,
      status: reportStatus,
    };
    if (reportScope === 'single' && reportUdise) {
      params.udise = reportUdise;
    } else if (reportScope === 'block') {
      params.udise = 'ALL';
      params.block = reportBlock;
    } else {
      params.udise = 'ALL';
      params.block = 'ALL';
    }
    return params;
  }, [reportScope, reportUdise, reportBlock, reportCadre, reportStatus]);

  const loadReport = async () => {
    if (reportScope === 'single' && !reportUdise) return;
    setLoadingReport(true);
    setError('');
    try {
      const res = await api.getAdminReport(reportParams);
      setReportData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate report');
    } finally {
      setLoadingReport(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'report') {
      loadReport();
    }
  }, [activeTab, reportParams]);

  const loadEditorSchool = async (udise: string) => {
    if (!udise) return;
    setEditorLoading(true);
    setError('');
    try {
      const res = await api.getAdminSchoolDetail(udise);
      setEditorSchool(res.school);
      setEditorTeachers(res.teachers);
      setEditorStats(res.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load school detail');
    } finally {
      setEditorLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'editor' && editorUdise) {
      loadEditorSchool(editorUdise);
    }
  }, [activeTab, editorUdise]);

  const filteredSchools = useMemo(() => {
    if (!overview) return [];
    const q = schoolSearch.trim().toLowerCase();
    return overview.schools.filter((s) => {
      if (blockFilter !== 'ALL' && s.block !== blockFilter) return false;
      if (subFilter !== 'ALL' && s.submissionStatus !== subFilter) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.udiseCode.includes(q);
    });
  }, [overview, schoolSearch, blockFilter, subFilter]);

  const filteredEditorTeachers = useMemo(() => {
    const q = editorSearch.trim().toLowerCase();
    if (!q) return editorTeachers;
    return editorTeachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.cadre.toLowerCase().includes(q) ||
        t.mobile.includes(q)
    );
  }, [editorTeachers, editorSearch]);

  const openSchoolReport = (udise: string) => {
    setReportScope('single');
    setReportUdise(udise);
    setActiveTab('report');
  };

  const openSchoolEditor = (udise: string) => {
    setEditorUdise(udise);
    setActiveTab('editor');
  };

  const handleToggleLock = async (udise: string, currentlyLocked: boolean) => {
    try {
      const res = await api.toggleSchoolLock(udise, !currentlyLocked);
      showToast(res.school.isLocked ? `Locked ${res.school.name}` : `Unlocked ${res.school.name}`);
      loadOverview();
      if (editorSchool?.udiseCode === udise) {
        setEditorSchool(res.school);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lock update failed');
    }
  };

  const handleAdminTeacherPatch = async (
    teacherId: number,
    patch: Parameters<typeof api.updateAdminTeacher>[1]
  ) => {
    try {
      const res = await api.updateAdminTeacher(teacherId, patch);
      setEditorTeachers((prev) => prev.map((t) => (t.id === teacherId ? res.teacher : t)));
      setEditorSchool(res.school);
      setEditorStats(res.stats);
      showToast(`Updated ${res.teacher.name}`);
      loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update teacher');
    }
  };

  const handleResetSchoolPassword = async () => {
    if (!editorUdise) return;
    try {
      await api.resetSchoolPassword(editorUdise, resetPassValue);
      showToast(`Password reset for UDISE ${editorUdise}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password');
    }
  };

  const handleExcelUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploading(true);
    setError('');
    try {
      const res = await api.uploadConsolidateSheet(uploadFile, uploadMode);
      showToast(
        `Consolidate synced: ${res.schoolsCount} schools, ${res.inserted} inserted, ${res.updated} updated`
      );
      setUploadFile(null);
      loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const exportExcelUrl = (mode: 'format' | 'consolidated') => {
    const qs = new URLSearchParams({ ...reportParams, mode }).toString();
    return `/api/admin/export-excel?${qs}`;
  };

  if (loading && !overview) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Loading DEO Marthandam Admin Portal...
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50">
      {/* Header (Hidden on Print) */}
      <header className="bg-[#0F2942] text-white shadow-sm md:sticky md:top-0 z-30 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-3.5 pb-0">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 shrink-0 rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center text-amber-300">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-lg font-bold tracking-tight leading-snug">
                  TET Information System — DEO Admin Portal
                </h1>
                <p className="text-xs text-sky-200 truncate">
                  District Educational Office, Marthandam (Secondary)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={loadOverview}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer flex-1 sm:flex-none"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
              <button
                type="button"
                onClick={() => setShowPassModal(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer flex-1 sm:flex-none"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Password
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 text-xs font-semibold cursor-pointer flex-1 sm:flex-none"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>

          {/* Nav Tabs */}
          <nav className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1 -mx-4 px-4 sm:mx-0 sm:px-0">
            {[
              { id: 'overview', label: 'Dashboard & Schools', icon: BarChart3 },
              { id: 'report', label: 'TET Information Report', icon: FileText },
              { id: 'editor', label: 'School Roll Editor', icon: Edit3 },
              { id: 'data', label: 'Consolidate Sheet & Logs', icon: Database },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as AdminTab)}
                  className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-slate-50 text-[#0F2942]'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6">
        {error && (
          <div className="no-print p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center justify-between gap-2">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ==================== TAB 1: OVERVIEW & SCHOOLS ==================== */}
        {activeTab === 'overview' && overview && (
          <div className="space-y-6">
            {/* District KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
                <div className="text-xs font-medium text-slate-500">Schools Submitted</div>
                <div className="text-2xl font-bold text-[#0F2942] mt-1">
                  {overview.summary.submittedSchools}/{overview.summary.totalSchools}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {overview.summary.inProgressSchools} in progress • {overview.summary.pendingSchools} pending
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
                <div className="text-xs font-medium text-slate-500">Total Active Teachers</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {overview.summary.totalActive}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {overview.summary.completedCount} updated ({Math.round((overview.summary.completedCount / Math.max(1, overview.summary.totalActive)) * 100)}%)
                </div>
              </div>

              <div className="bg-white rounded-xl border border-emerald-200 p-4 shadow-2xs">
                <div className="text-xs font-medium text-emerald-700">TET Passed</div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">
                  {overview.summary.passed}
                </div>
                <div className="text-[11px] text-emerald-600 mt-1">Qualified teachers</div>
              </div>

              <div className="bg-white rounded-xl border border-sky-200 p-4 shadow-2xs">
                <div className="text-xs font-medium text-sky-700">Not Passed (Applied)</div>
                <div className="text-2xl font-bold text-sky-700 mt-1">
                  {overview.summary.notPassedApplied}
                </div>
                <div className="text-[11px] text-sky-600 mt-1">Applied for TET</div>
              </div>

              <div className="bg-white rounded-xl border border-rose-200 p-4 shadow-2xs">
                <div className="text-xs font-medium text-rose-700">Not Applied</div>
                <div className="text-2xl font-bold text-rose-700 mt-1">
                  {overview.summary.notPassedNotApplied}
                </div>
                <div className="text-[11px] text-rose-600 mt-1">Not Passed &amp; Not Applied</div>
              </div>

              <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-2xs">
                <div className="text-xs font-medium text-amber-700">Exempted / Pending</div>
                <div className="text-2xl font-bold text-amber-700 mt-1">
                  {overview.summary.exempted} / {overview.summary.pendingTet}
                </div>
                <div className="text-[11px] text-amber-700 mt-1">Exempted • Pending entry</div>
              </div>
            </div>

            {/* Block & Cadre Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Block-wise Progress
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setReportScope('all');
                      setActiveTab('report');
                    }}
                    className="text-xs font-semibold text-[#0F2942] hover:underline cursor-pointer"
                  >
                    Open Full District Report →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] text-slate-500 bg-slate-50/50">
                        <th className="py-2.5 px-3">Block</th>
                        <th className="py-2.5 px-3 text-center">Schools</th>
                        <th className="py-2.5 px-3 text-center">Teachers</th>
                        <th className="py-2.5 px-3 text-center text-emerald-700">Passed</th>
                        <th className="py-2.5 px-3 text-center text-sky-700">Applied</th>
                        <th className="py-2.5 px-3 text-center text-rose-700">Not Applied</th>
                        <th className="py-2.5 px-3 text-center">Pending</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {overview.blocks.map((b) => (
                        <tr key={b.block} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{b.block}</td>
                          <td className="py-2.5 px-3 text-center">
                            {b.submittedSchools}/{b.schoolsCount}
                          </td>
                          <td className="py-2.5 px-3 text-center font-medium">{b.totalActive}</td>
                          <td className="py-2.5 px-3 text-center font-semibold text-emerald-700">
                            {b.passed}
                          </td>
                          <td className="py-2.5 px-3 text-center font-semibold text-sky-700">
                            {b.notPassedApplied}
                          </td>
                          <td className="py-2.5 px-3 text-center font-semibold text-rose-700">
                            {b.notPassedNotApplied}
                          </td>
                          <td className="py-2.5 px-3 text-center text-slate-500">{b.pendingTet}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                  <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Cadre-wise Summary (Govt Consolidate)
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] text-slate-500 bg-slate-50/50">
                        <th className="py-2.5 px-3">Cadre</th>
                        <th className="py-2.5 px-3 text-center">Active</th>
                        <th className="py-2.5 px-3 text-center text-emerald-700">Passed</th>
                        <th className="py-2.5 px-3 text-center text-sky-700">Applied</th>
                        <th className="py-2.5 px-3 text-center text-rose-700">Not Applied</th>
                        <th className="py-2.5 px-3 text-center text-amber-700">Exempted</th>
                        <th className="py-2.5 px-3 text-center">Pending</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {overview.cadres.map((c) => (
                        <tr key={c.cadre} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{c.cadre}</td>
                          <td className="py-2.5 px-3 text-center font-medium">{c.totalActive}</td>
                          <td className="py-2.5 px-3 text-center font-semibold text-emerald-700">
                            {c.passed}
                          </td>
                          <td className="py-2.5 px-3 text-center font-semibold text-sky-700">
                            {c.notPassedApplied}
                          </td>
                          <td className="py-2.5 px-3 text-center font-semibold text-rose-700">
                            {c.notPassedNotApplied}
                          </td>
                          <td className="py-2.5 px-3 text-center font-semibold text-amber-700">
                            {c.exempted}
                          </td>
                          <td className="py-2.5 px-3 text-center text-slate-500">{c.pendingTet}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* All 63 Schools Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    School-wise TET Submission Status ({filteredSchools.length} Schools)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click &quot;TET Report&quot; on any school to open its official TET Information format report.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  <div className="relative w-full sm:w-auto">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={schoolSearch}
                      onChange={(e) => setSchoolSearch(e.target.value)}
                      placeholder="Search school or UDISE..."
                      className="w-full sm:w-48 pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/30"
                    />
                  </div>
                  <select
                    aria-label="Filter by block"
                    value={blockFilter}
                    onChange={(e) => setBlockFilter(e.target.value)}
                    className="flex-1 sm:flex-none px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALL">All Blocks</option>
                    {overview.blocks.map((b) => (
                      <option key={b.block} value={b.block}>
                        {b.block}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter by submission status"
                    value={subFilter}
                    onChange={(e) => setSubFilter(e.target.value)}
                    className="flex-1 sm:flex-none px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALL">All Submissions</option>
                    <option value="SUBMITTED">Submitted</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="PENDING">Pending</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                      <th className="py-2.5 px-3 w-10 text-center">Sl.</th>
                      <th className="py-2.5 px-3">UDISE &amp; School Name</th>
                      <th className="py-2.5 px-3">Block</th>
                      <th className="py-2.5 px-3 text-center">Updated</th>
                      <th className="py-2.5 px-3 text-center">Passed</th>
                      <th className="py-2.5 px-3 text-center">Applied</th>
                      <th className="py-2.5 px-3 text-center">Not Applied</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSchools.map((s, idx) => (
                      <tr key={s.udiseCode} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 text-center text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{s.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {s.udiseCode} • {s.level}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-700">{s.block}</td>
                        <td className="py-2.5 px-3 text-center font-semibold">
                          {s.stats.completedCount}/{s.stats.totalActive}
                        </td>
                        <td className="py-2.5 px-3 text-center font-semibold text-emerald-700">
                          {s.stats.passed}
                        </td>
                        <td className="py-2.5 px-3 text-center font-semibold text-sky-700">
                          {s.stats.notPassedApplied}
                        </td>
                        <td className="py-2.5 px-3 text-center font-semibold text-rose-700">
                          {s.stats.notPassedNotApplied}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {s.isLocked ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 text-white text-[10px] font-semibold">
                              <Lock className="w-3 h-3" /> Locked
                            </span>
                          ) : s.submissionStatus === 'SUBMITTED' ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                              Submitted
                            </span>
                          ) : s.submissionStatus === 'IN_PROGRESS' ? (
                            <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-semibold">
                              In Progress
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => openSchoolReport(s.udiseCode)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F2942] hover:bg-[#173b5e] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            <FileText className="w-3 h-3" />
                            TET Report
                          </button>
                          <button
                            type="button"
                            onClick={() => openSchoolEditor(s.udiseCode)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            title={s.isLocked ? 'Unlock school' : 'Lock school'}
                            onClick={() => handleToggleLock(s.udiseCode, s.isLocked)}
                            className="inline-flex items-center p-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                          >
                            {s.isLocked ? (
                              <Unlock className="w-3.5 h-3.5 text-amber-600" />
                            ) : (
                              <Lock className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: TET INFORMATION FORMAT REPORT ==================== */}
        {activeTab === 'report' && overview && (
          <div className="space-y-5">
            {/* Report Controls (hidden when printing) */}
            <div className="no-print bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    TET Information Format Report Generator
                  </h2>
                  <p className="text-xs text-slate-500">
                    Official format: TET INFORMATION SYSTEM • DISTRICT EDUCATIONAL OFFICE MARTHANDAM (Secondary)
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    disabled={!reportData || reportData.schools.length === 0}
                    className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg bg-[#0F2942] hover:bg-[#173b5e] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>Print Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => reportData && downloadTetReportPdf(reportData, blankPending)}
                    disabled={!reportData || reportData.schools.length === 0}
                    className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>Download PDF</span>
                  </button>
                  <a
                    href={exportExcelUrl('format')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                    <span>Excel (Format)</span>
                  </a>
                  <a
                    href={exportExcelUrl('consolidated')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                    <span>Excel (Consolidated)</span>
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Report Scope</label>
                  <select
                    value={reportScope}
                    onChange={(e) =>
                      setReportScope(e.target.value as 'single' | 'block' | 'all')
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-medium"
                  >
                    <option value="single">Single School</option>
                    <option value="block">By Education Block (Batch)</option>
                    <option value="all">All 63 Schools (Batch)</option>
                  </select>
                </div>

                {reportScope === 'single' && (
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">School Name</label>
                    <select
                      value={reportUdise}
                      onChange={(e) => setReportUdise(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-medium"
                    >
                      {overview.schools.map((s) => (
                        <option key={s.udiseCode} value={s.udiseCode}>
                          [{s.block}] {s.name} ({s.udiseCode}) — {s.stats.completedCount}/{s.stats.totalActive}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {reportScope === 'block' && (
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">Block</label>
                    <select
                      value={reportBlock}
                      onChange={(e) => setReportBlock(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-medium"
                    >
                      {overview.blocks.map((b) => (
                        <option key={b.block} value={b.block}>
                          {b.block} ({b.schoolsCount} schools)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {reportScope === 'all' && (
                  <div className="sm:col-span-2 flex items-end pb-2 text-slate-500">
                    Showing all schools in a combined table with School Name column.
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cadre Filter</label>
                  <select
                    value={reportCadre}
                    onChange={(e) => setReportCadre(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALL">All Teachers (6 Cadres)</option>
                    <option value="TET_CORE">BT &amp; SEC GRADE Only</option>
                    <option value="HSS HM">HSS HM</option>
                    <option value="HS HM">HS HM</option>
                    <option value="PG">PG / Vocational / Comp / PD</option>
                    <option value="BT">BT Assistants</option>
                    <option value="SEC GRADE">Secondary Grade</option>
                    <option value="SPL TEACHER">Special Teachers</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">TET / Applied Filter</label>
                  <select
                    value={reportStatus}
                    onChange={(e) => setReportStatus(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="Passed">TET Passed Only</option>
                    <option value="Not Passed">Not Passed (All)</option>
                    <option value="Applied">Not Passed &amp; Applied</option>
                    <option value="Not Applied">Not Passed &amp; Not Applied</option>
                    <option value="Exempted">Exempted Only</option>
                    <option value="Pending">Pending Update Only</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1 text-xs">
                <label className="inline-flex items-start sm:items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={blankPending}
                    onChange={(e) => setBlankPending(e.target.checked)}
                    className="rounded border-slate-300 mt-0.5 sm:mt-0 shrink-0"
                  />
                  <span>Leave pending status cells blank (printable blank proforma mode)</span>
                </label>

                {reportData && (
                  <span className="text-slate-500 font-medium">
                    Previewing {reportData.schools.length} school{reportData.schools.length === 1 ? '' : 's'} •{' '}
                    {reportData.schools.reduce((acc, s) => acc + s.teachers.length, 0)} teacher rows
                  </span>
                )}
              </div>
            </div>

            {loadingReport ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                Generating TET Information report...
              </div>
            ) : (
              reportData && <TetReportView report={reportData} blankForPending={blankPending} />
            )}
          </div>
        )}

        {/* ==================== TAB 3: SCHOOL ROLL EDITOR ==================== */}
        {activeTab === 'editor' && overview && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0 w-full lg:w-auto">
                <select
                  aria-label="Select School to Inspect"
                  value={editorUdise}
                  onChange={(e) => setEditorUdise(e.target.value)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-semibold text-slate-900 max-w-md w-full"
                >
                  {overview.schools.map((s) => (
                    <option key={s.udiseCode} value={s.udiseCode}>
                      [{s.block}] {s.name} ({s.udiseCode})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={editorSearch}
                  onChange={(e) => setEditorSearch(e.target.value)}
                  placeholder="Filter teachers..."
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg w-full sm:w-52"
                />
              </div>

              {editorSchool && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => openSchoolReport(editorSchool.udiseCode)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2942] text-white font-semibold cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    View TET Report
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleLock(editorSchool.udiseCode, editorSchool.isLocked)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                      editorSchool.isLocked
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    {editorSchool.isLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    {editorSchool.isLocked ? 'Unlock School' : 'Lock Submission'}
                  </button>
                  <div className="inline-flex items-center gap-1 border border-slate-300 rounded-lg px-2 py-1 bg-slate-50">
                    <input
                      type="text"
                      value={resetPassValue}
                      onChange={(e) => setResetPassValue(e.target.value)}
                      className="w-24 text-xs bg-white border border-slate-200 rounded px-1.5 py-0.5 font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleResetSchoolPassword}
                      className="text-[11px] font-semibold text-[#0F2942] hover:underline px-1 cursor-pointer"
                    >
                      Reset Pass
                    </button>
                  </div>
                </div>
              )}
            </div>

            {editorStats && (
              <div className="text-xs text-slate-600 flex flex-wrap gap-4 px-1">
                <span>
                  Active: <strong>{editorStats.totalActive}</strong>
                </span>
                <span>
                  Completed: <strong>{editorStats.completedCount}</strong>
                </span>
                <span className="text-emerald-700">
                  Passed: <strong>{editorStats.passed}</strong>
                </span>
                <span className="text-sky-700">
                  Applied: <strong>{editorStats.notPassedApplied}</strong>
                </span>
                <span className="text-rose-700">
                  Not Applied: <strong>{editorStats.notPassedNotApplied}</strong>
                </span>
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
              {editorLoading ? (
                <div className="p-8 text-center text-xs text-slate-500">Loading teachers...</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                        <th className="py-2.5 px-3 w-10 text-center">Sl.</th>
                        <th className="py-2.5 px-3">Teacher Name &amp; Cadre</th>
                        <th className="py-2.5 px-3">Mobile No.</th>
                        <th className="py-2.5 px-3">TET Passed Status</th>
                        <th className="py-2.5 px-3">Applied Status</th>
                        <th className="py-2.5 px-3 text-center">Active</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredEditorTeachers.map((t, i) => (
                        <tr key={t.id} className={!t.isActive ? 'bg-slate-100/70 opacity-70' : ''}>
                          <td className="py-2.5 px-3 text-center text-slate-500">{i + 1}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{t.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {t.cadre} • {t.designation} {t.mainSubject ? `• ${t.mainSubject}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              defaultValue={t.mobile}
                              onBlur={(e) => {
                                if (e.target.value !== t.mobile) {
                                  handleAdminTeacherPatch(t.id, { mobile: e.target.value });
                                }
                              }}
                              className="w-32 px-2 py-1 border border-slate-200 rounded font-mono text-xs"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={t.tetPassedStatus}
                              onChange={(e) =>
                                handleAdminTeacherPatch(t.id, {
                                  tetPassedStatus: e.target.value as TetPassedStatus,
                                })
                              }
                              className="px-2.5 py-1 border border-slate-300 rounded-lg bg-white text-xs font-medium"
                            >
                              <option value="">Pending</option>
                              <option value="Passed">Passed</option>
                              <option value="Not Passed">Not Passed</option>
                              <option value="Exempted">Exempted</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={t.appliedStatus}
                              onChange={(e) =>
                                handleAdminTeacherPatch(t.id, {
                                  appliedStatus: e.target.value as AppliedStatus,
                                })
                              }
                              className="px-2.5 py-1 border border-slate-300 rounded-lg bg-white text-xs font-medium"
                            >
                              <option value="">Pending</option>
                              <option value="Applied">Applied</option>
                              <option value="Not Applied">Not Applied</option>
                              <option value="N/A">N/A</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={t.isActive}
                              onChange={(e) =>
                                handleAdminTeacherPatch(t.id, { isActive: e.target.checked })
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: CONSOLIDATE SHEET & AUDIT LOGS ==================== */}
        {activeTab === 'data' && overview && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Sync Updated Govt Consolidate Sheet (.xlsx)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Already pre-loaded with all 63 schools and 817 teaching staff from the Marthandam
                  consolidate workbook (`HSS HM`, `HS HM`, `PG`, `BT`, `SEC GRADE`, `SPL TEACHER`).
                </p>
              </div>

              <form onSubmit={handleExcelUpload} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Consolidate Excel File (.xlsx)
                  </label>
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Import Mode</label>
                  <select
                    value={uploadMode}
                    onChange={(e) => setUploadMode(e.target.value as 'merge' | 'replace')}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="merge">
                      Merge (Add new teachers/schools, keep existing TET statuses)
                    </option>
                    <option value="replace">
                      Replace All Teachers (Resets TET statuses from scratch)
                    </option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={!uploadFile || uploading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F2942] hover:bg-[#173b5e] text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Importing...' : 'Upload & Sync Consolidate Sheet'}
                </button>
              </form>

              <div className="pt-4 border-t border-slate-200 space-y-2">
                <div className="text-xs font-bold text-slate-800">Full District Exports</div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href="/api/admin/export-excel?udise=ALL&mode=consolidated"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Consolidated Register (.xlsx)
                  </a>
                  <a
                    href="/api/admin/export-excel?udise=ALL&mode=format"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    All Schools TET Format (.xlsx)
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Recent System Activity &amp; Submissions
                </h2>
              </div>
              <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
                {overview.recentLogs.map((log) => (
                  <div key={log.id} className="px-4 py-2.5 text-xs flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-3">
                    <div>
                      <span className="font-semibold text-slate-900">{log.action}</span>
                      <span className="text-slate-500">
                        {' '}
                        by {log.actorUsername} ({log.actorRole})
                      </span>
                      {log.details && <div className="text-slate-600 mt-0.5">{log.details}</div>}
                    </div>
                    <div className="text-[11px] text-slate-400 whitespace-nowrap font-mono">
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      <ChangePasswordModal open={showPassModal} onClose={() => setShowPassModal(false)} />
    </div>
  );
};

