import React, { useState } from 'react';
import { Building2, GraduationCap, Lock, ShieldCheck, LogIn, Eye, EyeOff } from 'lucide-react';
import { api } from '../api';
import type { AuthUser, Role } from '../types';

interface LoginPageProps {
  onLoginSuccess: (user: AuthUser) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [roleTab, setRoleTab] = useState<Role>('school');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRoleSwitch = (nextRole: Role) => {
    setRoleTab(nextRole);
    setError('');
    setUsername('');
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(username.trim(), roleTab === 'school' ? '' : password, roleTab);
      onLoginSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-gradient-to-br from-slate-900 via-[#0F2942] to-slate-900 flex flex-col justify-center py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left Branding Panel */}
        <div className="lg:col-span-6 text-white space-y-4 sm:space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-amber-300 text-[11px] sm:text-xs font-semibold tracking-wider uppercase">
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span>Government Schools Portal • EBS 2026–2027</span>
          </div>

          <div className="space-y-1.5 sm:space-y-2">
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
              TET Information System
            </h1>
            <p className="text-sm sm:text-lg text-sky-200 font-medium">
              District Educational Office, Marthandam (Secondary)
            </p>
          </div>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Centralized portal pre-loaded from the Government Consolidation Workbook for collecting
            teacher-wise <span className="text-white font-medium">TET Passed Status</span> and{' '}
            <span className="text-white font-medium">TET Applied Status</span> across all 63
            Government High &amp; Higher Secondary Schools in Marthandam Educational District.
          </p>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1 sm:pt-2">
            <div className="rounded-xl bg-white/10 border border-white/10 p-2.5 sm:p-3.5">
              <div className="text-xl sm:text-2xl font-bold text-white">63</div>
              <div className="text-[11px] sm:text-xs text-sky-200 mt-0.5 leading-tight">Govt Schools</div>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/10 p-2.5 sm:p-3.5">
              <div className="text-xl sm:text-2xl font-bold text-white">5</div>
              <div className="text-[11px] sm:text-xs text-sky-200 mt-0.5 leading-tight">Education Blocks</div>
            </div>
            <div className="rounded-xl bg-white/10 border border-white/10 p-2.5 sm:p-3.5">
              <div className="text-xl sm:text-2xl font-bold text-white">817</div>
              <div className="text-[11px] sm:text-xs text-sky-200 mt-0.5 leading-tight">Teaching Staff</div>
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
                className={`flex items-center justify-center gap-1.5 sm:gap-2 py-3.5 sm:py-4 px-2 sm:px-4 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${roleTab === 'school'
                  ? 'bg-white text-[#0F2942] border-b-2 border-[#0F2942]'
                  : 'text-slate-500 hover:text-slate-800'
                  }`}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                School Login
              </button>
              <button
                type="button"
                onClick={() => handleRoleSwitch('admin')}
                className={`flex items-center justify-center gap-1.5 sm:gap-2 py-3.5 sm:py-4 px-2 sm:px-4 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${roleTab === 'admin'
                  ? 'bg-white text-[#0F2942] border-b-2 border-[#0F2942]'
                  : 'text-slate-500 hover:text-slate-800'
                  }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                DEO Admin Login
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-4 sm:space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {roleTab === 'school' ? 'School Staff TET Entry' : 'DEO Marthandam Admin Portal'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {roleTab === 'school'
                    ? 'Enter your 11-digit UDISE code to update teacher TET status.'
                    : 'Sign in as District Educational Officer / Admin to view consolidated reports.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {roleTab === 'school' ? 'UDISE Code' : 'Admin Username'}
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  inputMode={roleTab === 'school' ? 'numeric' : undefined}
                  pattern={roleTab === 'school' ? '[0-9]{11}' : undefined}
                  placeholder={roleTab === 'school' ? 'Enter 11-digit UDISE code' : 'Enter admin username'}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F2942]/30 focus:border-[#0F2942] font-mono"
                />
              </div>

              {roleTab === 'admin' && (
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
              )}

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {error}
                </div>
              )}

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0F2942] hover:bg-[#173b5e] text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  {loading ? 'Signing in...' : roleTab === 'school' ? 'Sign In to School' : 'Sign In as Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

