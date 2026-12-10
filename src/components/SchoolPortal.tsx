import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { api } from '../api';
import type {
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

interface SchoolPortalProps {
  user: AuthUser;
  onLogout: () => void;
}

const CADRE_TABS = ['ALL', 'HSS HM', 'HS HM', 'PG', 'BT', 'SEC GRADE', 'SPL TEACHER'] as const;

export const SchoolPortal: React.FC<SchoolPortalProps> = ({ user, onLogout }) => {
  const [school, setSchool] = useState<School | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [stats, setStats] = useState<SchoolStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [search, setSearch] = useState('');
  const [cadreFilter, setCadreFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showInactive, setShowInactive] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [savingId, setSavingId] = useState<number | null>(null);
  const [editingMobile, setEditingMobile] = useState<Record<number, string>>({});
  const [editingRemarks, setEditingRemarks] = useState<Record<number, string>>({});

  const [previewMode, setPreviewMode] = useState(false);
  const [reportData, setReportData] = useState<TetReportPayload | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPassModal, setShowPassModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [newTeacher, setNewTeacher] = useState({
    name: '',
    cadre: 'BT',
    designation: 'BT. ASST.',
    mainSubject: '',
    mobile: '',
    tetPassedStatus: '' as TetPassedStatus,
    appliedStatus: '' as AppliedStatus,
    tetRemarks: '',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 2800);
  };

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getSchoolDashboard();
      setSchool(res.school);
      setTeachers(res.teachers);
      setStats(res.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load school data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [user.username]);

  const isLocked = Boolean(school?.isLocked);

  const filteredTeachers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (!showInactive && !t.isActive) return false;
      if (showInactive && t.isActive) return false;
      if (cadreFilter !== 'ALL' && t.cadre !== cadreFilter) return false;

      if (statusFilter === 'PENDING') {
        const incomplete =
          !t.tetPassedStatus ||
          (t.tetPassedStatus === 'Not Passed' &&
            t.appliedStatus !== 'Applied' &&
            t.appliedStatus !== 'Not Applied');
        if (!incomplete) return false;
      } else if (statusFilter === 'PASSED' && t.tetPassedStatus !== 'Passed') return false;
      else if (statusFilter === 'NOT_PASSED' && t.tetPassedStatus !== 'Not Passed') return false;
      else if (
        statusFilter === 'NOT_APPLIED' &&
        !(t.tetPassedStatus === 'Not Passed' && t.appliedStatus === 'Not Applied')
      )
        return false;
      else if (statusFilter === 'EXEMPTED' && t.tetPassedStatus !== 'Exempted') return false;
      else if (statusFilter === 'MOBILE_ISSUE') {
        const cleanDigits = t.mobile.replace(/\D/g, '');
        if (cleanDigits.length === 10 || t.mobile.includes('/')) return false;
      }

      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.designation.toLowerCase().includes(q) ||
        t.mainSubject.toLowerCase().includes(q) ||
        t.mobile.toLowerCase().includes(q)
      );
    });
  }, [teachers, showInactive, cadreFilter, statusFilter, search]);

  const handlePatchTeacher = async (
    teacherId: number,
    patch: Parameters<typeof api.updateSchoolTeacher>[1],
    successText?: string
  ) => {
    if (isLocked) return;
    setSavingId(teacherId);
    setError('');
    try {
      const res = await api.updateSchoolTeacher(teacherId, patch);
      setTeachers((prev) => prev.map((t) => (t.id === teacherId ? res.teacher : t)));
      setSchool(res.school);
      setStats(res.stats);
      if (successText) showToast(successText);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update teacher');
    } finally {
      setSavingId(null);
    }
  };

  const handleBulkUpdate = async (tetPassedStatus: TetPassedStatus, appliedStatus?: AppliedStatus) => {
    if (isLocked || selectedIds.size === 0) return;
    setError('');
    try {
      const res = await api.bulkUpdateSchoolTeachers(
        Array.from(selectedIds),
        tetPassedStatus,
        appliedStatus
      );
      setTeachers(res.teachers);
      setSchool(res.school);
      setStats(res.stats);
      setSelectedIds(new Set());
      showToast(`Updated ${selectedIds.size} selected teachers`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk update failed');
    }
  };

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.addSchoolTeacher(newTeacher);
      setTeachers(res.teachers);
      setSchool(res.school);
      setStats(res.stats);
      setShowAddModal(false);
      setNewTeacher({
        name: '',
        cadre: 'BT',
        designation: 'BT. ASST.',
        mainSubject: '',
        mobile: '',
        tetPassedStatus: '',
        appliedStatus: '',
        tetRemarks: '',
      });
      showToast('Teacher added to school roll');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add teacher');
    }
  };

  const handleSubmitToDeo = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await api.submitSchoolReport();
      setSchool(res.school);
      showToast('TET report submitted successfully to DEO Marthandam!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission validation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReopen = async () => {
    setError('');
    try {
      const res = await api.reopenSchoolReport();
      setSchool(res.school);
      showToast('Submission reopened for editing');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reopen submission');
    }
  };

  const openReportPreview = async () => {
    setError('');
    try {
      const res = await api.getSchoolReport({ cadre: 'ALL', status: 'ALL' });
      setReportData(res);
      setPreviewMode(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report preview');
    }
  };

  const toggleSelectAllVisible = () => {
    if (
      filteredTeachers.length > 0 &&
      filteredTeachers.every((t) => selectedIds.has(t.id))
    ) {
      const next = new Set(selectedIds);
      filteredTeachers.forEach((t) => next.delete(t.id));
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      filteredTeachers.forEach((t) => next.add(t.id));
      setSelectedIds(next);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 text-sm">
        Loading school staff details...
      </div>
    );
  }

  if (previewMode && reportData) {
    return (
      <div className="min-h-screen overflow-x-clip bg-slate-100">
        <div className="no-print sticky top-0 z-30 bg-[#0F2942] text-white border-b border-slate-700 px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setPreviewMode(false)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back to Entry Table</span>
              <span className="sm:hidden">Back</span>
            </button>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold truncate">{school?.name}</div>
              <div className="text-[11px] sm:text-xs text-sky-200 truncate">Official TET Information Format Preview</div>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-[#0F2942] hover:bg-slate-100 text-xs font-semibold cursor-pointer flex-1 sm:flex-none"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={() => downloadTetReportPdf(reportData, true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer flex-1 sm:flex-none"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
          </div>
        </div>
        <div className="p-2.5 sm:p-8">
          <TetReportView report={reportData} blankForPending={false} />
        </div>
      </div>
    );
  }

  const pct =
    stats && stats.totalActive > 0
      ? Math.round((stats.completedCount / stats.totalActive) * 100)
      : 0;

  const renderMobileField = (t: Teacher, mobileVal: string, mobileWarn: boolean) => (
    <div className="space-y-1">
      <input
        type="text"
        disabled={isLocked}
        value={mobileVal}
        placeholder="10-digit mobile"
        onChange={(e) =>
          setEditingMobile((prev) => ({ ...prev, [t.id]: e.target.value }))
        }
        onBlur={() => {
          if (editingMobile[t.id] !== undefined && editingMobile[t.id] !== t.mobile) {
            handlePatchTeacher(t.id, { mobile: editingMobile[t.id] }, 'Mobile saved');
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            (e.target as HTMLInputElement).blur();
          }
        }}
        className={`w-full md:w-36 px-2.5 py-1.5 rounded-lg border font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#0F2942]/30 ${
          mobileWarn
            ? 'border-amber-300 bg-amber-50/70 text-amber-900'
            : 'border-slate-200 bg-white text-slate-800'
        }`}
      />
      {mobileWarn && (
        <div className="flex items-center gap-1 text-[10px] text-amber-700 font-medium">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          {mobileVal.replace(/\D/g, '').length === 0 ? 'Missing mobile' : 'Verify 10 digits'}
        </div>
      )}
    </div>
  );

  const renderTetStatusButtons = (t: Teacher) => (
    <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 gap-0.5">
      {(['Passed', 'Not Passed', 'Exempted'] as const).map((opt) => {
        const active = t.tetPassedStatus === opt;
        const activeStyle =
          opt === 'Passed'
            ? 'bg-emerald-600 text-white shadow-2xs'
            : opt === 'Not Passed'
            ? 'bg-rose-600 text-white shadow-2xs'
            : 'bg-amber-500 text-slate-950 shadow-2xs';
        return (
          <button
            key={opt}
            type="button"
            disabled={isLocked || savingId === t.id}
            onClick={() =>
              handlePatchTeacher(
                t.id,
                {
                  tetPassedStatus: active ? '' : opt,
                },
                `${t.name}: ${active ? 'Cleared' : opt}`
              )
            }
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
              active
                ? activeStyle
                : 'text-slate-600 hover:bg-white hover:text-slate-900'
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );

  const renderAppliedStatusButtons = (t: Teacher, needsApplied: boolean) => (
    <div className="space-y-1">
      <div
        className={`inline-flex flex-wrap rounded-lg border p-0.5 gap-0.5 ${
          needsApplied ? 'border-amber-400 bg-amber-50' : 'border-slate-200 bg-slate-50'
        }`}
      >
        {(['Applied', 'Not Applied', 'N/A'] as const).map((opt) => {
          const active = t.appliedStatus === opt;
          const activeStyle =
            opt === 'Applied'
              ? 'bg-sky-600 text-white shadow-2xs'
              : opt === 'Not Applied'
              ? 'bg-rose-700 text-white shadow-2xs'
              : 'bg-slate-600 text-white shadow-2xs';
          return (
            <button
              key={opt}
              type="button"
              disabled={isLocked || savingId === t.id}
              onClick={() =>
                handlePatchTeacher(
                  t.id,
                  { appliedStatus: active ? '' : opt },
                  `${t.name}: Applied Status = ${active ? 'Cleared' : opt}`
                )
              }
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
                active
                  ? activeStyle
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {needsApplied && (
        <div className="text-[10px] font-semibold text-amber-700">
          Select Applied or Not Applied
        </div>
      )}
    </div>
  );

  const renderRemarksAndToggle = (t: Teacher) => (
    <div className="flex items-center gap-1.5">
      <input
        type="text"
        disabled={isLocked}
        value={editingRemarks[t.id] ?? t.tetRemarks}
        placeholder="Optional note / App No."
        onChange={(e) =>
          setEditingRemarks((prev) => ({ ...prev, [t.id]: e.target.value }))
        }
        onBlur={() => {
          if (
            editingRemarks[t.id] !== undefined &&
            editingRemarks[t.id] !== t.tetRemarks
          ) {
            handlePatchTeacher(
              t.id,
              { tetRemarks: editingRemarks[t.id] },
              'Remark saved'
            );
          }
        }}
        className="flex-1 md:flex-none md:w-32 px-2.5 py-1.5 md:px-2 md:py-1 rounded-lg border border-slate-200 text-xs md:text-[11px] bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2942]/30"
      />
      {!isLocked && (
        <button
          type="button"
          title={
            t.isActive
              ? 'Mark Retired / Transferred Out'
              : 'Restore to Active Roll'
          }
          onClick={() =>
            handlePatchTeacher(
              t.id,
              { isActive: !t.isActive },
              t.isActive ? 'Marked inactive' : 'Restored to active roll'
            )
          }
          className={`p-1.5 rounded-lg border cursor-pointer shrink-0 ${
            t.isActive
              ? 'border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200'
              : 'border-emerald-200 text-emerald-700 bg-emerald-50'
          }`}
        >
          {t.isActive ? (
            <UserMinus className="w-3.5 h-3.5" />
          ) : (
            <RotateCcw className="w-3.5 h-3.5" />
          )}
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50">
      {/* Top Navbar */}
      <header className="bg-[#0F2942] text-white shadow-sm md:sticky md:top-0 z-30 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight">
                {school?.name || user.displayName}
              </h1>
              <span className="px-2 py-0.5 rounded bg-white/15 text-sky-200 text-xs font-mono">
                UDISE: {school?.udiseCode}
              </span>
              <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-100 text-xs font-semibold">
                {school?.block} BLOCK
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              TET Information System • District Educational Office, Marthandam (Secondary)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {school?.isLocked ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-200 text-xs font-semibold border border-amber-400/30">
                <Lock className="w-3.5 h-3.5" /> Locked by DEO
              </span>
            ) : school?.submissionStatus === 'SUBMITTED' ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-200 text-xs font-semibold border border-emerald-400/30">
                <CheckCircle2 className="w-3.5 h-3.5" /> Submitted
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-200 text-xs font-semibold border border-amber-400/30">
                {school?.submissionStatus === 'IN_PROGRESS' ? 'In Progress' : 'Pending Entry'}
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowPassModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Password</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 text-xs font-semibold cursor-pointer ml-auto sm:ml-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5">
        {toast && (
          <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start justify-between gap-3">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {isLocked && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-700 shrink-0" />
            This school&apos;s TET submission has been locked by DEO Admin. Contact DEO Marthandam if corrections are needed.
          </div>
        )}

        {/* KPI Cards */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs">
              <div className="text-xs font-medium text-slate-500">Active Teachers</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{stats.totalActive}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {stats.inactiveCount > 0 ? `${stats.inactiveCount} inactive/retired` : 'From consolidate sheet'}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs">
              <div className="text-xs font-medium text-slate-500">Completion</div>
              <div className="text-2xl font-bold text-[#0F2942] mt-1">
                {stats.completedCount}/{stats.totalActive}
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            <div className="bg-white rounded-xl border border-emerald-200 p-3.5 shadow-2xs">
              <div className="text-xs font-medium text-emerald-700">TET Passed</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">{stats.passed}</div>
              <div className="text-[11px] text-emerald-600/80 mt-0.5">Qualified</div>
            </div>

            <div className="bg-white rounded-xl border border-sky-200 p-3.5 shadow-2xs">
              <div className="text-xs font-medium text-sky-700">Not Passed (Applied)</div>
              <div className="text-2xl font-bold text-sky-700 mt-1">{stats.notPassedApplied}</div>
              <div className="text-[11px] text-sky-600/80 mt-0.5">Applied for TET</div>
            </div>

            <div className="bg-white rounded-xl border border-rose-200 p-3.5 shadow-2xs">
              <div className="text-xs font-medium text-rose-700">Not Applied</div>
              <div className="text-2xl font-bold text-rose-700 mt-1">{stats.notPassedNotApplied}</div>
              <div className="text-[11px] text-rose-600/80 mt-0.5">Not Passed &amp; Not Applied</div>
            </div>

            <div className="bg-white rounded-xl border border-amber-200 p-3.5 shadow-2xs">
              <div className="text-xs font-medium text-amber-700">Exempted / Mobile</div>
              <div className="text-2xl font-bold text-amber-700 mt-1">{stats.exempted}</div>
              <div className="text-[11px] text-amber-700/90 mt-0.5">
                {stats.missingMobile > 0
                  ? `${stats.missingMobile} missing mobile`
                  : 'All mobiles present'}
              </div>
            </div>
          </div>
        )}

        {/* Toolbar & Actions */}
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 shadow-2xs space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <div className="relative w-full sm:flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search teacher, subject, mobile..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/30"
                />
              </div>

              <select
                aria-label="Filter by TET Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="flex-1 sm:flex-none px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 font-medium"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending Entry Only</option>
                <option value="PASSED">TET Passed</option>
                <option value="NOT_PASSED">Not Passed</option>
                <option value="NOT_APPLIED">Not Passed — Not Applied</option>
                <option value="EXEMPTED">Exempted</option>
                <option value="MOBILE_ISSUE">Missing / Check Mobile</option>
              </select>

              <button
                type="button"
                onClick={() => setShowInactive((v) => !v)}
                className={`px-3 py-2 text-xs rounded-lg border font-medium cursor-pointer whitespace-nowrap ${
                  showInactive
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {showInactive ? 'Viewing Inactive/Retired' : `Inactive (${stats?.inactiveCount || 0})`}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Teacher
                </button>
              )}

              <button
                type="button"
                onClick={openReportPreview}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#0F2942]/30 bg-sky-50 hover:bg-sky-100 text-[#0F2942] text-xs font-semibold cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Preview Report Format
              </button>

              {!isLocked &&
                (school?.submissionStatus === 'SUBMITTED' ? (
                  <button
                    type="button"
                    onClick={handleReopen}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reopen Editing
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitToDeo}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submitting ? 'Submitting...' : 'Submit Report to DEO'}
                  </button>
                ))}
            </div>
          </div>

          {/* Cadre Tabs */}
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 overflow-x-auto no-scrollbar pb-0.5">
            {CADRE_TABS.map((cadre) => {
              const count =
                cadre === 'ALL'
                  ? teachers.filter((t) => (showInactive ? !t.isActive : t.isActive)).length
                  : teachers.filter(
                      (t) => t.cadre === cadre && (showInactive ? !t.isActive : t.isActive)
                    ).length;
              return (
                <button
                  key={cadre}
                  type="button"
                  onClick={() => setCadreFilter(cadre)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                    cadreFilter === cadre
                      ? 'bg-[#0F2942] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cadre} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Bulk Action Bar */}
        {!isLocked && selectedIds.size > 0 && (
          <div className="bg-[#0F2942] text-white rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-md">
            <div className="text-xs font-semibold">
              {selectedIds.size} teacher{selectedIds.size > 1 ? 's' : ''} selected
            </div>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => handleBulkUpdate('Passed', 'N/A')}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Mark TET Passed
              </button>
              <button
                type="button"
                onClick={() => handleBulkUpdate('Not Passed', 'Applied')}
                className="px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Not Passed + Applied
              </button>
              <button
                type="button"
                onClick={() => handleBulkUpdate('Not Passed', 'Not Applied')}
                className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold cursor-pointer"
              >
                Not Passed + Not Applied
              </button>
              <button
                type="button"
                onClick={() => handleBulkUpdate('Exempted', 'N/A')}
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Mark Exempted
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="col-span-2 sm:col-span-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Teachers Mobile Cards (< md) & Desktop Table (>= md) */}
        <div className="md:hidden space-y-3">
          {!isLocked && filteredTeachers.length > 0 && (
            <div className="flex items-center justify-between bg-white rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  aria-label="Select all visible teachers (mobile)"
                  checked={
                    filteredTeachers.length > 0 &&
                    filteredTeachers.every((t) => selectedIds.has(t.id))
                  }
                  onChange={toggleSelectAllVisible}
                  className="rounded border-slate-300"
                />
                Select All ({filteredTeachers.length})
              </label>
              <span className="text-slate-500">{selectedIds.size} selected</span>
            </div>
          )}

          {filteredTeachers.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 py-10 px-4 text-center text-xs text-slate-500">
              No teachers found matching the current filter.
            </div>
          ) : (
            filteredTeachers.map((t, idx) => {
              const mobileVal = editingMobile[t.id] ?? t.mobile;
              const cleanDigits = mobileVal.replace(/\D/g, '');
              const mobileWarn =
                cleanDigits.length === 0 || (cleanDigits.length !== 10 && !mobileVal.includes('/'));
              const needsApplied =
                t.tetPassedStatus === 'Not Passed' &&
                t.appliedStatus !== 'Applied' &&
                t.appliedStatus !== 'Not Applied';

              return (
                <div
                  key={t.id}
                  className={`bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs space-y-3 ${
                    !t.tetPassedStatus ? 'ring-1 ring-amber-200/80 bg-amber-50/15' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {!isLocked && (
                        <input
                          type="checkbox"
                          aria-label={`Select ${t.name}`}
                          checked={selectedIds.has(t.id)}
                          onChange={(e) => {
                            const next = new Set(selectedIds);
                            if (e.target.checked) next.add(t.id);
                            else next.delete(t.id);
                            setSelectedIds(next);
                          }}
                          className="rounded border-slate-300 mt-1 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-xs text-slate-900">
                          <span className="text-slate-400 mr-1.5">#{idx + 1}</span>
                          {t.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                            {t.cadre}
                          </span>
                          {t.designation && (
                            <span className="text-[11px] text-slate-500">{t.designation}</span>
                          )}
                          {t.mainSubject && (
                            <span className="text-[11px] text-slate-500">• {t.mainSubject}</span>
                          )}
                        </div>
                        {t.sheetRemarks && (
                          <div className="mt-1.5 text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 inline-block">
                            Sheet note: {t.sheetRemarks}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500 mb-1">Mobile No.</div>
                      {renderMobileField(t, mobileVal, mobileWarn)}
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500 mb-1">TET Passed Status</div>
                      {renderTetStatusButtons(t)}
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500 mb-1">Applied Status</div>
                      {renderAppliedStatusButtons(t, needsApplied)}
                    </div>
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500 mb-1">Remarks / Roll</div>
                      {renderRemarksAndToggle(t)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  {!isLocked && (
                    <th className="py-3 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        aria-label="Select all visible teachers"
                        checked={
                          filteredTeachers.length > 0 &&
                          filteredTeachers.every((t) => selectedIds.has(t.id))
                        }
                        onChange={toggleSelectAllVisible}
                        className="rounded border-slate-300"
                      />
                    </th>
                  )}
                  <th className="py-3 px-3 w-12 text-center">Sl.</th>
                  <th className="py-3 px-3 min-w-[210px]">Name of the Teacher</th>
                  <th className="py-3 px-3 min-w-[140px]">Mobile No.</th>
                  <th className="py-3 px-3 min-w-[250px]">TET Passed Status</th>
                  <th className="py-3 px-3 min-w-[220px]">Applied Status</th>
                  <th className="py-3 px-3 min-w-[160px]">Remarks / Roll</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredTeachers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      No teachers found matching the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredTeachers.map((t, idx) => {
                    const mobileVal = editingMobile[t.id] ?? t.mobile;
                    const cleanDigits = mobileVal.replace(/\D/g, '');
                    const mobileWarn =
                      cleanDigits.length === 0 || (cleanDigits.length !== 10 && !mobileVal.includes('/'));
                    const needsApplied =
                      t.tetPassedStatus === 'Not Passed' &&
                      t.appliedStatus !== 'Applied' &&
                      t.appliedStatus !== 'Not Applied';

                    return (
                      <tr
                        key={t.id}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          !t.tetPassedStatus ? 'bg-amber-50/20' : ''
                        }`}
                      >
                        {!isLocked && (
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              aria-label={`Select ${t.name}`}
                              checked={selectedIds.has(t.id)}
                              onChange={(e) => {
                                const next = new Set(selectedIds);
                                if (e.target.checked) next.add(t.id);
                                else next.delete(t.id);
                                setSelectedIds(next);
                              }}
                              className="rounded border-slate-300"
                            />
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-center font-semibold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{t.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                              {t.cadre}
                            </span>
                            {t.designation && (
                              <span className="text-[11px] text-slate-500">{t.designation}</span>
                            )}
                            {t.mainSubject && (
                              <span className="text-[11px] text-slate-500">• {t.mainSubject}</span>
                            )}
                          </div>
                          {t.sheetRemarks && (
                            <div className="mt-1 text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 inline-block">
                              Sheet note: {t.sheetRemarks}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-3">
                          {renderMobileField(t, mobileVal, mobileWarn)}
                        </td>

                        <td className="py-2.5 px-3">
                          {renderTetStatusButtons(t)}
                        </td>

                        <td className="py-2.5 px-3">
                          {renderAppliedStatusButtons(t, needsApplied)}
                        </td>

                        <td className="py-2.5 px-3">
                          {renderRemarksAndToggle(t)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Add Teacher Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2 font-semibold text-slate-900 text-sm">
                <Plus className="w-4 h-4 text-[#0F2942]" />
                Add Newly Joined / Missing Teacher
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddTeacher} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Teacher Name *
                </label>
                <input
                  type="text"
                  required
                  value={newTeacher.name}
                  onChange={(e) => setNewTeacher((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Full Name in Capitals"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg uppercase"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cadre</label>
                  <select
                    value={newTeacher.cadre}
                    onChange={(e) => setNewTeacher((p) => ({ ...p, cadre: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="HSS HM">HSS HM</option>
                    <option value="HS HM">HS HM</option>
                    <option value="PG">PG</option>
                    <option value="BT">BT</option>
                    <option value="SEC GRADE">SEC GRADE</option>
                    <option value="SPL TEACHER">SPL TEACHER</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile No.</label>
                  <input
                    type="text"
                    value={newTeacher.mobile}
                    onChange={(e) => setNewTeacher((p) => ({ ...p, mobile: e.target.value }))}
                    placeholder="10-digit number"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Designation</label>
                  <input
                    type="text"
                    value={newTeacher.designation}
                    onChange={(e) => setNewTeacher((p) => ({ ...p, designation: e.target.value }))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subject</label>
                  <input
                    type="text"
                    value={newTeacher.mainSubject}
                    onChange={(e) => setNewTeacher((p) => ({ ...p, mainSubject: e.target.value }))}
                    placeholder="e.g. MATHS, ENGLISH"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    TET Passed Status
                  </label>
                  <select
                    value={newTeacher.tetPassedStatus}
                    onChange={(e) => {
                      const v = e.target.value as TetPassedStatus;
                      setNewTeacher((p) => ({
                        ...p,
                        tetPassedStatus: v,
                        appliedStatus: v === 'Passed' || v === 'Exempted' ? 'N/A' : '',
                      }));
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Pending</option>
                    <option value="Passed">Passed</option>
                    <option value="Not Passed">Not Passed</option>
                    <option value="Exempted">Exempted</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Applied Status</label>
                  <select
                    value={newTeacher.appliedStatus}
                    onChange={(e) =>
                      setNewTeacher((p) => ({ ...p, appliedStatus: e.target.value as AppliedStatus }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Pending</option>
                    <option value="Applied">Applied</option>
                    <option value="Not Applied">Not Applied</option>
                    <option value="N/A">N/A</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-semibold bg-[#0F2942] hover:bg-[#173b5e] text-white rounded-lg cursor-pointer"
                >
                  Add Teacher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ChangePasswordModal open={showPassModal} onClose={() => setShowPassModal(false)} />
    </div>
  );
};

