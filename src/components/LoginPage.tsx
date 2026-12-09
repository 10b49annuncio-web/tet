import React, { useEffect, useMemo, useState } from 'react';
import { Building2, GraduationCap, Lock, ShieldCheck, Search, LogIn, Eye, EyeOff } from 'lucide-react';
import { api } from '../api';
import type { AuthUser, PublicSchool, Role } from '../types';

interface LoginPageProps {
  onLoginSuccess: (user: AuthUser) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [roleTab, setRoleTab] = useState<Role>('school');
  const [schools, setSchools] = useState<PublicSchool[]>([]);
  const [directoryError, setDirectoryError] = useState('');
  const [schoolSearch, setSchoolSearch] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .getPublicSchools()
      .then((res) => {
        setSchools(res.schools);
        setDirectoryError('');
      })
      .catch((err) => {
        setDirectoryError(err instanceof Error ? err.message : 'Unable to load school directory.');
      });
  }, []);

  const filteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return schools;
    return schools.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.udiseCode.includes(q) ||
        s.block.toLowerCase().includes(q)
    );
  }, [schools, schoolSearch]);

  const handleRoleSwitch = (nextRole: Role) => {
    setRoleTab(nextRole);
    setError('');
    setUsername(nextRole === 'admin' ? 'admin' : '');
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(username.trim(), password, roleTab);
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCredentials = () => {
    setError('');
    if (roleTab === 'admin') {
      setUsername('admin');
      setPassword('deo@2026');
    } else {
      setUsername('33300600708');
      setPassword('school@123');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-[#0F2942] to-slate-900 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Branding Panel */}
        <div className="lg:col-span-6 text-white space-y-6">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-amber-300 text-xs font-semibold tracking-wider uppercase">
            <GraduationCap className="w-4 h-4" />
            Government Schools Portal • EBS 2026–2027
          </div>

          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              TET Information System
            </h1>
            <p className="text-base sm:text-lg text-sky-200 font-medium">
              District Educational Office, Marthandam (Secondary)
            </p>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            Centralized portal pre-loaded from the Government Consolidation Workbook for collecting
            teacher-wise <span className="text-white font-medium">TET Passed Status</span> and{' '}
            <span className="text-white font-medium">TET Applied Status</span> across all 63
            Government High &amp; Higher Secondary Schools in Marthandam Educational District.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="rounded-xl bg-white/10 border border-white/10 p-3.5">
              <div className="text-2xl font-bold text-white">63</div>
              <div className="text-xs text-sky-200 mt-0.5">Govt Schools</div>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/10 p-3.5">
              <div className="text-2xl font-bold text-white">5</div>
              <div className="text-xs text-sky-200 mt-0.5">Education Blocks</div>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/10 p-3.5">
              <div className="text-2xl font-bold text-white">817</div>
              <div className="text-xs text-sky-200 mt-0.5">Teaching Staff</div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-950/40 border border-white/10 p-4 text-xs text-slate-300 space-y-1.5">
            <div className="font-semibold text-amber-300 uppercase tracking-wide">
              Default Login Reference
            </div>
            <div>
              <span className="text-slate-400">School Login:</span> 11-digit UDISE Code (e.g.{' '}
              <code className="text-white bg-white/10 px-1.5 py-0.5 rounded">33300600708</code>) •
              Password: <code className="text-white bg-white/10 px-1.5 py-0.5 rounded">school@123</code>
            </div>
            <div>
              <span className="text-slate-400">DEO Admin Login:</span> Username{' '}
              <code className="text-white bg-white/10 px-1.5 py-0.5 rounded">admin</code> • Password:{' '}
              <code className="text-white bg-white/10 px-1.5 py-0.5 rounded">deo@2026</code>
            </div>
          </div>
        </div>

        {/* Right Login Card */}
        <div className="lg:col-span-6">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            {/* Role Selector Tabs */}
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => handleRoleSwitch('school')}
                className={`flex items-center justify-center gap-2 py-4 px-4 text-sm font-semibold transition-colors cursor-pointer ${
                  roleTab === 'school'
                    ? 'bg-white text-[#0F2942] border-b-2 border-[#0F2942]'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Building2 className="w-4 h-4" />
                School Login
              </button>
              <button
                type="button"
                onClick={() => handleRoleSwitch('admin')}
                className={`flex items-center justify-center gap-2 py-4 px-4 text-sm font-semibold transition-colors cursor-pointer ${
                  roleTab === 'admin'
                    ? 'bg-white text-[#0F2942] border-b-2 border-[#0F2942]'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                DEO Admin Login
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {roleTab === 'school' ? 'School Staff TET Entry' : 'DEO Marthandam Admin Portal'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {roleTab === 'school'
                    ? 'Select your school or enter your 11-digit UDISE Code to update teacher TET status.'
                    : 'Sign in as District Educational Officer / Admin to view consolidated reports.'}
                </p>
              </div>

              {roleTab === 'school' && directoryError && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                  School directory unavailable: {directoryError}
                </div>
              )}

              {roleTab === 'school' && schools.length > 0 && (
                <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <label className="block text-xs font-semibold text-slate-700">
                    Quick Find Your School (Optional)
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={schoolSearch}
                      onChange={(e) => setSchoolSearch(e.target.value)}
                      placeholder="Filter by school name, block, or UDISE..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/30"
                    />
                  </div>
                  <select
                    aria-label="Select School"
                    value={schools.some((s) => s.udiseCode === username) ? username : ''}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/30 font-medium text-slate-800"
                  >
                    <option value="">-- Choose a School ({filteredSchools.length} shown) --</option>
                    {filteredSchools.map((s) => (
                      <option key={s.udiseCode} value={s.udiseCode}>
                        [{s.block}] {s.name} ({s.udiseCode})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {roleTab === 'school' ? 'UDISE Code' : 'Admin Username'}
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={roleTab === 'school' ? 'e.g. 33300600708' : 'admin'}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F2942]/30 focus:border-[#0F2942] font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F2942]/30 focus:border-[#0F2942]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {error}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0F2942] hover:bg-[#173b5e] text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  {loading ? 'Signing in...' : roleTab === 'school' ? 'Sign In to School' : 'Sign In as Admin'}
                </button>
                <button
                  type="button"
                  onClick={fillDemoCredentials}
                  className="py-2.5 px-3.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {roleTab === 'school' ? 'Fill Sample School' : 'Fill Admin Demo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

