'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { setSuperAdminUser, AuthUser } from '@/lib/auth';

const SUCCESS_MESSAGE = 'Signed in successfully. Opening your dashboard...';
const REDIRECT_TO = '/companies';

const HIGHLIGHTS = [
  { icon: Building2, title: 'Companies', text: 'Manage employers and their services' },
  { icon: Users, title: 'Customers & Staff', text: 'Workers, agents and employees in one place' },
  { icon: Wallet, title: 'Finance', text: 'Deposits, refunds, costs and profit' },
];

export default function SuperAdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setIsLoading(true);

    const cleanInput = email.trim().toLowerCase();

    // Employees and Master Admins have their own login portals.
    if (cleanInput.startsWith('emp-') || cleanInput.includes('master')) {
      setIsLoading(false);
      setErrorMsg('This account cannot sign in here. Please use your own login portal.');
      return;
    }

    const apiBase = process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api';

    try {
      const res = await fetch(`${apiBase}/superadmin/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.success) {
        const superAdminUser: AuthUser = {
          id: data.user?.id || 1,
          employee_code: 'superadmin',
          username: email.trim(),
          name: data.user?.name || 'Super Administrator',
          email: email.trim(),
          role: 'SUPER_ADMIN',
          assigned_companies: ['*'],
          permissions: {
            can_create: true,
            can_edit: true,
            can_delete: true,
          },
        };
        setSuperAdminUser(superAdminUser, data.token);

        setSuccessMsg(SUCCESS_MESSAGE);
        setTimeout(() => {
          router.push(REDIRECT_TO);
        }, 500);
        return;
      }

      setIsLoading(false);
      setErrorMsg(data?.message || 'Invalid username or password.');
    } catch {
      setIsLoading(false);
      setErrorMsg('Cannot reach the server right now. Please try again in a moment.');
    }
  };

  return (
    <main className="min-h-screen bg-[#eef2f8] flex flex-col justify-between text-slate-900">
      <Navbar />

      <div className="flex-1 py-10 sm:py-14 px-4 relative overflow-hidden flex items-center justify-center">
        <div
          className="absolute inset-0 pointer-events-none opacity-50 bg-[radial-gradient(#0b4da21a_1px,transparent_1px)] bg-[size:22px_22px]"
          aria-hidden="true"
        />
        <div className="absolute -top-24 -left-24 w-[28rem] h-[28rem] bg-blue-300/30 rounded-full blur-3xl pointer-events-none" aria-hidden="true" />
        <div className="absolute -bottom-24 -right-24 w-[28rem] h-[28rem] bg-indigo-300/30 rounded-full blur-3xl pointer-events-none" aria-hidden="true" />

        <div className="w-full max-w-4xl relative z-10 font-sans grid md:grid-cols-[1fr_1.05fr] bg-white rounded-[28px] shadow-[0_30px_80px_-25px_rgba(7,42,107,0.35)] border border-white overflow-hidden">
          {/* Brand panel */}
          <div className="hidden md:flex flex-col justify-between bg-gradient-to-br from-[#061f52] via-[#0a3a8a] to-[#1160c4] text-white p-9 relative overflow-hidden">
            <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full border border-white/10" aria-hidden="true" />
            <div className="absolute -bottom-20 -left-10 w-64 h-64 rounded-full bg-white/5" aria-hidden="true" />

            <div className="relative">
              <div className="inline-flex items-center gap-2.5">
                <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center backdrop-blur-sm">
                  <ShieldCheck size={22} className="text-white" />
                </div>
                <div>
                  <p className="text-lg font-extrabold tracking-wide m-0 leading-none">ACCO</p>
                  <p className="text-[11px] text-blue-100/80 m-0 mt-1">Administration Console</p>
                </div>
              </div>

              <h2 className="text-[26px] font-extrabold leading-tight mt-10 mb-3 text-white">
                Everything you manage,
                <br />
                in one secure place.
              </h2>
              <p className="text-sm text-blue-100/85 leading-relaxed m-0">
                Sign in to oversee companies, customers, staff and finances across the whole system.
              </p>
            </div>

            <ul className="relative mt-10 space-y-3 list-none p-0 m-0">
              {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-center gap-3 rounded-2xl bg-white/[0.07] border border-white/10 px-4 py-3">
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Icon size={17} className="text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold m-0 text-white">{title}</p>
                    <p className="text-[11.5px] text-blue-100/75 m-0 truncate">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Form panel */}
          <div className="p-7 sm:p-10 flex flex-col justify-center">
            <div className="md:hidden flex items-center gap-2.5 mb-6">
              <div className="w-10 h-10 rounded-xl bg-[#0b4da2] flex items-center justify-center">
                <ShieldCheck size={20} className="text-white" />
              </div>
              <p className="text-lg font-extrabold text-[#0b4da2] m-0">ACCO</p>
            </div>

            <span className="inline-flex w-fit items-center gap-1.5 bg-blue-50 text-[#0b4da2] border border-blue-100 text-[10.5px] font-bold tracking-wider px-2.5 py-1 rounded-full uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0b4da2]" />
              Super Admin
            </span>
            <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-slate-900 mt-3 mb-1.5">
              Welcome back
            </h1>
            <p className="text-sm text-slate-500 m-0">Sign in with your administrator account to continue.</p>

            <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-4">
              {errorMsg && (
                <div className="p-3.5 rounded-xl flex items-start gap-2.5 text-[13px] font-medium bg-rose-50 border border-rose-200 text-rose-800">
                  <ShieldAlert size={17} className="text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="p-3.5 rounded-xl flex items-start gap-2.5 text-[13px] font-medium bg-emerald-50 border border-emerald-200 text-emerald-800">
                  <CheckCircle2 size={17} className="text-emerald-600 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div>
                <label htmlFor="admin-username" className="text-[13px] font-semibold text-slate-700 block mb-1.5">
                  Email or username
                </label>
                <div className="relative">
                  <Mail size={17} className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-username"
                    type="text"
                    required
                    autoFocus
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email or username"
                    className="w-full h-12 pl-11 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#0b4da2] focus:ring-4 focus:ring-[#0b4da2]/10 transition-all"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-password" className="text-[13px] font-semibold text-slate-700 block mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <KeyRound size={17} className="text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-12 pl-11 pr-11 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#0b4da2] focus:ring-4 focus:ring-[#0b4da2]/10 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0b4da2] p-1 cursor-pointer bg-transparent border-0"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="mt-2 w-full h-12 bg-gradient-to-r from-[#0a3a8a] to-[#1160c4] hover:from-[#082f70] hover:to-[#0b4da2] text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-blue-900/20 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-2 cursor-pointer border-0 disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {isLoading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign in</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>

            <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-500">
              <Link
                href="/companies"
                className="inline-flex items-center gap-1.5 text-slate-500 hover:text-[#0b4da2] font-semibold transition-colors no-underline"
              >
                <ArrowLeft size={14} />
                <span>Back to website</span>
              </Link>
              <span className="flex items-center gap-1.5 text-slate-400">
                <ShieldCheck size={14} className="text-emerald-500" />
                <span>Secure sign-in</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </main>
  );
}
