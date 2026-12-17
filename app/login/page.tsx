'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Globe2,
  Info,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { companies, Company } from '@/lib/companies';
import { services, Service } from '@/lib/services';
import { authenticateEmployee, setCurrentUser, setMasterAdminUser } from '@/lib/auth';


function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const companyParam = searchParams.get('company');
  const serviceParam = searchParams.get('service');

  const isServiceLogin = Boolean(serviceParam);

  const matchedService =
    services.find(
      (s) =>
        s.id.toLowerCase() === (serviceParam || '').toLowerCase() ||
        s.title.toLowerCase() === (serviceParam || '').toLowerCase()
    ) || services[0];

  const matchedCompany =
    companies.find(
      (c) =>
        c.id.toLowerCase() === (companyParam || '').toLowerCase() ||
        c.name.toLowerCase().includes((companyParam || '').toLowerCase())
    ) || companies[0];

  type LoginRole = 'Employee' | 'Customer';

  const [activePortalTab, setActivePortalTab] = useState<'employee' | 'customer'>('employee');
  const [selectedService, setSelectedService] = useState<Service>(matchedService);
  const [selectedCompany, setSelectedCompany] = useState<Company>(matchedCompany);
  const [role, setRole] = useState<LoginRole>('Employee');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'info' | 'error'; message: string } | null>(null);

  const errorParam = searchParams.get('error');

  useEffect(() => {
    if (errorParam === 'auth_required') {
      setFeedback({
        type: 'error',
        message: 'Security Clearance Required: Please log in with your employee credentials to access Employer Services.',
      });
    }
  }, [errorParam]);

  useEffect(() => {
    if (serviceParam) {
      const found = services.find(
        (s) =>
          s.id.toLowerCase() === serviceParam.toLowerCase() ||
          s.title.toLowerCase() === serviceParam.toLowerCase()
      );
      if (found) {
        setSelectedService(found);
      }
    }
  }, [serviceParam]);

  useEffect(() => {
    if (companyParam) {
      const found = companies.find(
        (c) =>
          c.id.toLowerCase() === companyParam.toLowerCase() ||
          c.name.toLowerCase().includes(companyParam.toLowerCase())
      );
      if (found) {
        setSelectedCompany(found);
      }
    }
  }, [companyParam]);

  const switchPortalTab = (tab: 'employee' | 'customer') => {
    if (tab === activePortalTab) return;
    setActivePortalTab(tab);
    setFeedback(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setFeedback(null);

    const targetPortal = activePortalTab === 'customer' ? 'Customer' : 'Employee';
    const authRes = await authenticateEmployee(userId, password, targetPortal);

    if (!authRes.success || !authRes.user) {
      setIsLoading(false);
      setFeedback({
        type: 'error',
        message: authRes.message || 'Authentication failed. Please verify your credentials.',
      });
      return;
    }

    if (activePortalTab === 'employee' && authRes.user.role === 'Customer') {
      setIsLoading(false);
      setFeedback({
        type: 'error',
        message: 'This account is a Foreign Worker profile. Please switch to the "Foreign Worker Portal" tab to log in.',
      });
      return;
    }

    if (activePortalTab === 'customer' && authRes.user.role !== 'Customer') {
      setIsLoading(false);
      setFeedback({
        type: 'error',
        message: 'This account is a Staff/Employee profile. Please switch to the "Local Employee" tab to log in.',
      });
      return;
    }

    const authenticatedUser = authRes.user;

    // 1. MASTER ADMIN LOGIN: Strictly restricted to assigned_companies only!
    if (authenticatedUser.role === 'MasterAdmin') {
      try {
        localStorage.removeItem('isSuperAdminLoggedIn');
        localStorage.removeItem('superAdminUser');
        setMasterAdminUser(authenticatedUser, authRes.token);
        localStorage.setItem('isMasterAdminLoggedIn', 'true');
        localStorage.setItem('isLoggedIn', 'true');
        if (selectedCompany) {
          localStorage.setItem('activeCompany', JSON.stringify(selectedCompany));
        }
        if (isServiceLogin && selectedService) {
          localStorage.setItem('activeService', JSON.stringify(selectedService));
        }
      } catch {}

      const allowedCompanies = Array.isArray(authenticatedUser.assigned_companies)
        ? authenticatedUser.assigned_companies
        : [];
      const hasWildcard = allowedCompanies.includes('*');

      // If user came via specific company link or service login
      if (!hasWildcard && (companyParam || isServiceLogin)) {
        const targetCompanyId = (selectedCompany.id || '').trim().toLowerCase();
        const targetCompanyName = (selectedCompany.name || '').trim().toLowerCase();
        const targetRoc = (selectedCompany.roc || '').trim().toLowerCase();
        const targetNormalized = targetCompanyName.replace(/[^a-z0-9]/g, '');

        const hasAccess = allowedCompanies.some((raw) => {
          const id = (raw || '').trim().toLowerCase();
          if (!id) return false;
          return (
            id === targetCompanyId ||
            id === targetCompanyName ||
            (targetRoc && id === targetRoc) ||
            (id.replace(/[^a-z0-9]/g, '') === targetNormalized)
          );
        });

        if (!hasAccess) {
          setIsLoading(false);
          setFeedback({
            type: 'error',
            message: `Access Denied: Your profile (${authenticatedUser.name}) does not have permission to access "${selectedCompany.name}". You only have clearance for your assigned companies: ${
              allowedCompanies.length > 0 ? allowedCompanies.join(', ') : 'None'
            }.`,
          });
          return;
        }
      }

      setIsLoading(false);

      if (isServiceLogin) {
        const isLastCard =
          selectedService.id === 'work-information' ||
          selectedService.id === services[services.length - 1].id;

        if (isLastCard) {
          setFeedback({
            type: 'success',
            message: `Authenticated as ${authenticatedUser.name}! Opening MYPASS@JIM Portal...`,
          });
          setTimeout(() => {
            window.location.href = `/mypass?company=${encodeURIComponent(selectedCompany.id)}`;
          }, 400);
          return;
        }

        setFeedback({
          type: 'success',
          message: `Authenticated as ${authenticatedUser.name}! Opening authorized portal...`,
        });
        setTimeout(() => {
          window.location.href = `/services?company=${encodeURIComponent(selectedCompany.id)}&verifiedService=${encodeURIComponent(selectedService.id)}`;
        }, 400);
      } else if (companyParam) {
        setFeedback({
          type: 'success',
          message: `Authenticated as ${authenticatedUser.name}! Loading ${selectedCompany.name}...`,
        });
        setTimeout(() => {
          window.location.href = `/services?company=${encodeURIComponent(selectedCompany.id)}`;
        }, 400);
      } else {
        setFeedback({
          type: 'success',
          message: `Welcome, ${authenticatedUser.name}! Opening employer companies directory...`,
        });
        setTimeout(() => {
          window.location.href = '/companies';
        }, 400);
      }
      return;
    }

    // 2. SUPER ADMIN LOGIN: Strictly only if authenticatedUser.role === 'SUPER_ADMIN'
    if (authenticatedUser.role === 'SUPER_ADMIN') {
      try {
        localStorage.removeItem('isMasterAdminLoggedIn');
        localStorage.removeItem('masterAdminUser');
        localStorage.removeItem('masterAdminToken');
        localStorage.setItem('isSuperAdminLoggedIn', 'true');
        localStorage.setItem('superAdminUser', JSON.stringify(authenticatedUser));
        localStorage.setItem('isLoggedIn', 'true');
        setCurrentUser(authenticatedUser, authRes.token);
      } catch {}

      setIsLoading(false);
      setFeedback({
        type: 'success',
        message: `Welcome, Super Administrator! Opening employer companies directory...`,
      });
      setTimeout(() => {
        window.location.href = '/companies';
      }, 400);
      return;
    }

    // 3. EMPLOYEE LOGIN: Check company-specific access
    // Clear any previous administrative session keys to prevent any privilege leakage!
    try {
      localStorage.removeItem('isSuperAdminLoggedIn');
      localStorage.removeItem('superAdminUser');
      localStorage.removeItem('superAdminToken');
      localStorage.removeItem('isMasterAdminLoggedIn');
      localStorage.removeItem('masterAdminUser');
      localStorage.removeItem('masterAdminToken');
    } catch {}

    // 2.5 FOREIGN WORKER / CUSTOMER LOGIN: Strictly limited to authorized company and assigned service cards!
    if (authenticatedUser.role === 'Customer') {
      const allowedCompanies = authenticatedUser.assigned_companies || [];
      let targetCompany = selectedCompany;
      if (allowedCompanies.length > 0) {
        const found = companies.find((c) => c.id.toLowerCase() === allowedCompanies[0].toLowerCase());
        if (found) targetCompany = found;
      }

      try {
        setCurrentUser(authenticatedUser, authRes.token);
        localStorage.setItem('activeCompany', JSON.stringify(targetCompany));
        if (isServiceLogin) {
          localStorage.setItem('activeService', JSON.stringify(selectedService));
        }
        localStorage.setItem('isLoggedIn', 'true');
      } catch {}

      setIsLoading(false);
      if (isServiceLogin) {
        setFeedback({
          type: 'success',
          message: `Authenticated as ${authenticatedUser.name}! Opening authorized service...`,
        });
        setTimeout(() => {
          router.push(
            `/services?company=${encodeURIComponent(targetCompany.id)}&verifiedService=${encodeURIComponent(selectedService.id)}`
          );
        }, 400);
      } else {
        setFeedback({
          type: 'success',
          message: `Welcome, ${authenticatedUser.name}! Opening employer company selection...`,
        });
        setTimeout(() => {
          window.location.href = '/companies';
        }, 400);
      }
      return;
    }

    if (authenticatedUser.role === 'Employee' || !authenticatedUser.role) {
      const allowedCompanies = authenticatedUser.assigned_companies || [];
      const hasWildcard = allowedCompanies.includes('*');

      // If user came via specific company link or service login
      if (!hasWildcard && (companyParam || isServiceLogin)) {
        const targetCompanyId = selectedCompany.id.toLowerCase();
        const hasAccess = allowedCompanies.some(
          (id) =>
            id.toLowerCase() === targetCompanyId ||
            id.toLowerCase() === selectedCompany.name.toLowerCase() ||
            (selectedCompany.roc && id.toLowerCase() === selectedCompany.roc.toLowerCase()) ||
            selectedCompany.name.toLowerCase().includes(id.toLowerCase())
        );

        if (!hasAccess) {
          setIsLoading(false);
          setFeedback({
            type: 'error',
            message: `Access Denied: Your employee profile (${authenticatedUser.name}) does not have permission to access "${selectedCompany.name}". You only have access to: ${
              allowedCompanies.length > 0 ? allowedCompanies.join(', ') : 'No companies assigned'
            }.`,
          });
          return;
        }
      }
    }

    // Store active session in localStorage
    try {
      setCurrentUser(authenticatedUser, authRes.token);
      localStorage.setItem('activeCompany', JSON.stringify(selectedCompany));
      if (isServiceLogin) {
        localStorage.setItem('activeService', JSON.stringify(selectedService));
      }
      localStorage.setItem('isLoggedIn', 'true');
    } catch {}

    setIsLoading(false);

    if (isServiceLogin) {
      // If last card (work-information), redirect to the MYPASS@JIM demo page!
      const isLastCard =
        selectedService.id === 'work-information' ||
        selectedService.id === services[services.length - 1].id;

      if (isLastCard) {
        setFeedback({
          type: 'success',
          message: `Authenticated as ${authenticatedUser.name}! Opening MYPASS@JIM Portal...`,
        });
        setTimeout(() => {
          router.push(`/mypass?company=${encodeURIComponent(selectedCompany.id)}`);
        }, 500);
        return;
      }

      setFeedback({
        type: 'success',
        message: `Authenticated as ${authenticatedUser.name}! Opening authorized portal...`,
      });
      setTimeout(() => {
        router.push(
          `/services?company=${encodeURIComponent(selectedCompany.id)}&verifiedService=${encodeURIComponent(selectedService.id)}`
        );
      }, 500);
    } else if (companyParam) {
      setFeedback({
        type: 'success',
        message: `Authenticated as ${authenticatedUser.name}! Loading ${selectedCompany.name}...`,
      });
      setTimeout(() => {
        router.push(`/services?company=${encodeURIComponent(selectedCompany.id)}`);
      }, 500);
    } else {
      setFeedback({
        type: 'success',
        message: `Welcome, ${authenticatedUser.name}! Opening employer companies directory...`,
      });
      setTimeout(() => {
        window.location.href = '/companies';
      }, 400);
    }
  };

  const handleForgotPassword = () => {
    setFeedback({
      type: 'info',
      message: 'Forgot your password? Please contact your company administrator to have it reset.',
    });
  };

  return (
    <div className="w-full max-w-4xl mx-auto relative z-10 font-sans">
      {/* Breadcrumb */}
      <div className="w-full mx-auto mb-4 flex items-center gap-2 text-xs text-slate-500 font-medium">
        <Link href="/" className="hover:text-blue-600 transition-colors">
          Home
        </Link>
        <ChevronRight size={13} />
        <Link href="/companies" className="hover:text-blue-600 transition-colors">
          Employers
        </Link>
        <ChevronRight size={13} />
        {isServiceLogin ? (
          <>
            <Link
              href={`/services?company=${encodeURIComponent(selectedCompany.id)}`}
              className="hover:text-blue-600 transition-colors truncate max-w-[130px]"
            >
              {selectedCompany.name}
            </Link>
            <ChevronRight size={13} />
            <span className="text-slate-800 font-semibold">{selectedService.title} Login</span>
          </>
        ) : (
          <span className="text-slate-800 font-semibold">Authentication Portal</span>
        )}
      </div>

      {/* Main Login Card */}
      <div className="grid md:grid-cols-[1fr_1.05fr] bg-white rounded-[28px] shadow-[0_30px_80px_-25px_rgba(7,42,107,0.35)] border border-white overflow-hidden">
        {/* Brand panel */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-[#061f52] via-[#0a3a8a] to-[#1160c4] text-white p-7 md:p-9 relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full border border-white/10" aria-hidden="true" />
          <div className="absolute -bottom-20 -left-10 w-64 h-64 rounded-full bg-white/5" aria-hidden="true" />

          <div className="relative">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center backdrop-blur-sm">
                <ShieldCheck size={22} className="text-white" />
              </div>
              <div>
                <p className="text-lg font-extrabold tracking-wide m-0 leading-none">ACCO</p>
                <p className="text-[11px] text-blue-100/80 m-0 mt-1">Employee &amp; Worker Portal</p>
              </div>
            </div>

            <h2 className="text-2xl md:text-[26px] font-extrabold leading-tight mt-8 md:mt-10 mb-3 text-white">
              Welcome back.
              <br />
              Please sign in to continue.
            </h2>
            <p className="text-sm text-blue-100/85 leading-relaxed m-0">
              Malaysian Immigration Department &bull; Foreign Workers Division
            </p>
          </div>

          {/* Company / service selector */}
          <div className="relative mt-8 md:mt-10 rounded-2xl bg-white/[0.07] border border-white/10 p-4">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-blue-100/70 m-0 mb-2.5">
              {isServiceLogin ? 'Signing in for service' : 'Signing in for employer'}
            </p>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={isServiceLogin ? selectedService.image : selectedCompany.logo}
                  alt=""
                  className="w-8 h-8 object-contain"
                />
              </div>
              <div className="relative flex-1 min-w-0">
                {isServiceLogin ? (
                  <select
                    value={selectedService.id}
                    onChange={(e) => {
                      const s = services.find((srv) => srv.id === e.target.value);
                      if (s) setSelectedService(s);
                    }}
                    className="w-full appearance-none text-sm font-bold bg-white/10 hover:bg-white/15 text-white border border-white/20 rounded-xl pl-3 pr-8 py-2.5 outline-none cursor-pointer truncate"
                    aria-label="Change target service"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id} className="text-slate-800 bg-white">
                        {s.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={selectedCompany.id}
                    onChange={(e) => {
                      const c = companies.find((comp) => comp.id === e.target.value);
                      if (c) setSelectedCompany(c);
                    }}
                    className="w-full appearance-none text-sm font-bold bg-white/10 hover:bg-white/15 text-white border border-white/20 rounded-xl pl-3 pr-8 py-2.5 outline-none cursor-pointer truncate"
                    aria-label="Change target company"
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id} className="text-slate-800 bg-white">
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
                <ChevronDown size={15} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/70 pointer-events-none" />
              </div>
            </div>
            {isServiceLogin && (
              <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-white/10 text-[11.5px] text-blue-100/85">
                <span className="flex items-center gap-1.5 min-w-0">
                  <Building2 size={13} className="text-amber-300 shrink-0" />
                  <span className="truncate">{selectedCompany.name}</span>
                </span>
                <span className="font-mono text-[10px] bg-white/10 px-2 py-0.5 rounded shrink-0">{selectedCompany.roc}</span>
              </div>
            )}
          </div>

          <div className="relative mt-5 flex items-start gap-2.5 text-[11.5px] text-blue-100/80 leading-relaxed">
            <Info size={15} className="shrink-0 mt-0.5 text-blue-200" />
            <p className="m-0">
              Didn&apos;t receive your User ID? Please contact the Foreign Workers Division counter for your work location.
            </p>
          </div>
        </div>

        {/* Form panel */}
        <div className="p-7 sm:p-10 flex flex-col justify-center">
          <form onSubmit={handleLogin} className="flex flex-col gap-5">
              {/* Status Message */}
              {feedback && (
                <div
                  className={`p-3.5 rounded-xl flex items-start gap-2.5 text-xs font-semibold animate-in fade-in duration-200 ${
                    feedback.type === 'success'
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : feedback.type === 'error'
                      ? 'bg-rose-50 border border-rose-200 text-rose-800'
                      : 'bg-blue-50 border border-blue-200 text-blue-900'
                  }`}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 size={17} className="text-emerald-600 shrink-0 mt-0.5" />
                  ) : feedback.type === 'error' ? (
                    <AlertCircle size={17} className="text-rose-600 shrink-0 mt-0.5" />
                  ) : (
                    <Info size={17} className="text-blue-600 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-relaxed">{feedback.message}</span>
                </div>
              )}

              {/* Dual Portal Switcher: Local Employee vs Foreign Worker Portal */}
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => switchPortalTab('employee')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer border-0 ${
                    activePortalTab === 'employee'
                      ? 'bg-white text-[#0b4da2] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 bg-transparent'
                  }`}
                >
                  <Briefcase size={14} />
                  <span>Local Employee</span>
                </button>

                <button
                  type="button"
                  onClick={() => switchPortalTab('customer')}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer border-0 ${
                    activePortalTab === 'customer'
                      ? 'bg-[#0b4da2] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 bg-transparent'
                  }`}
                >
                  <Globe2 size={14} />
                  <span>Foreign Worker Portal</span>
                </button>
              </div>

              {/* Portal heading */}
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 m-0">
                  {activePortalTab === 'employee' ? 'Employee sign in' : 'Foreign worker sign in'}
                </h2>
                <p className="text-[13px] text-slate-500 mt-1 mb-0">
                  {activePortalTab === 'employee'
                    ? 'Use the User ID and password given by your employer.'
                    : 'Use your assigned User ID or passport number and password.'}
                </p>
              </div>

              {/* User ID Field */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-slate-700" htmlFor="user-id">
                  {activePortalTab === 'employee' ? 'User ID' : 'User ID / Passport No.'}
                </label>
                <div className="relative flex items-center">
                  <User size={17} className="absolute left-3.5 text-slate-400 pointer-events-none" />
                  <input
                    id="user-id"
                    type="text"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder={activePortalTab === 'employee' ? 'Enter your User ID' : 'Enter your User ID or passport number'}
                    required
                    autoFocus
                    autoComplete="username"
                    className="w-full h-12 pl-11 pr-4 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0b4da2] focus:ring-4 focus:ring-[#0b4da2]/10 transition-all"
                  />
                </div>
              </div>

              {/* Password Field */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[13px] font-semibold text-slate-700" htmlFor="password">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-xs font-semibold text-[#0b4da2] hover:text-[#072a6b] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative flex items-center">
                  <Lock size={17} className="absolute left-3.5 text-slate-400 pointer-events-none" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    autoComplete="current-password"
                    className="w-full h-12 pl-11 pr-11 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0b4da2] focus:ring-4 focus:ring-[#0b4da2]/10 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 text-slate-400 hover:text-[#0b4da2] p-1 rounded-md transition-colors border-0 bg-transparent cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {/* Sign in */}
              <button
                type="submit"
                disabled={isLoading}
                className="mt-1 w-full h-12 bg-gradient-to-r from-[#0a3a8a] to-[#1160c4] hover:from-[#082f70] hover:to-[#0b4da2] text-white font-bold text-sm rounded-xl transition-all shadow-lg shadow-blue-900/20 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 border-0"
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

          <div className="mt-8 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            {isServiceLogin ? (
              <Link
                href={`/services?company=${encodeURIComponent(selectedCompany.id)}`}
                className="inline-flex items-center gap-1.5 text-slate-500 hover:text-[#0b4da2] font-semibold transition-colors no-underline min-w-0"
              >
                <ArrowLeft size={14} className="shrink-0" />
                <span className="truncate max-w-[200px]">Back to {selectedCompany.name}</span>
              </Link>
            ) : (
              <Link
                href="/companies"
                className="inline-flex items-center gap-1.5 text-slate-500 hover:text-[#0b4da2] font-semibold transition-colors no-underline"
              >
                <ArrowLeft size={14} />
                <span>Back to companies</span>
              </Link>
            )}
            <span className="flex items-center gap-1.5 text-slate-400">
              <ShieldCheck size={14} className="text-emerald-500" />
              <span>Secure sign-in</span>
            </span>
          </div>
        </div>
      </div>

      {/* Administrator entry */}
      <div className="mt-5 text-center">
        <Link
          href="/superadmin/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0b4da2] transition-colors no-underline"
        >
          <ShieldCheck size={14} />
          <span>Administrator sign in</span>
          <ArrowRight size={13} />
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-[#eef2f8] flex flex-col justify-between text-slate-900">
      <Navbar />

      {/* Main Authentication Area */}
      <div className="flex-1 py-10 sm:py-14 px-4 relative overflow-hidden flex flex-col items-center justify-center">
        {/* Decorative background grid and glow */}
        <div
          className="absolute inset-0 pointer-events-none opacity-50 bg-[radial-gradient(#0b4da21a_1px,transparent_1px)] bg-[size:22px_22px]"
          aria-hidden="true"
        />
        <div
          className="absolute -top-24 -left-24 w-[28rem] h-[28rem] bg-blue-300/30 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-24 -right-24 w-[28rem] h-[28rem] bg-indigo-300/30 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <Suspense
          fallback={
            <div className="w-full max-w-4xl mx-auto bg-white rounded-[28px] p-10 text-center text-slate-500 shadow-md">
              Loading authentication form...
            </div>
          }
        >
          <LoginForm />
        </Suspense>
      </div>

      <Footer />
    </main>
  );
}
