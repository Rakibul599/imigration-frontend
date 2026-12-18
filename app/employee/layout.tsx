'use client';

import LanguageSwitcher from '@/components/LanguageSwitcher';
import { useEffect, useState, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Award,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  ChevronRight,
  Clock,
  DollarSign,
  ExternalLink,
  FileCheck,
  FileSignature,
  FileSpreadsheet,
  FileText,
  Globe2,
  KeyRound,
  Layers,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Receipt,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  UserX,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  getStoredCompanies,
} from '@/lib/companyStorage';
import { getCurrentUser, logoutUser, AuthUser } from '@/lib/auth';
import {
  EmployeePanelSectionKey,
  canOpenPanelPath,
  normalizePanelAccess,
} from '@/lib/employeePanelAccess';
import {
  getStoredSettings,
  fetchSiteSettings,
  subscribeToSettingsChanges,
  applySidebarStyling,
  DEFAULT_SIDEBAR_STYLING,
  SiteSettings,
  isColorDark,
} from '@/lib/settingsStorage';

export default function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAuth, setIsAuth] = useState<boolean | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [permittedCompanyCount, setPermittedCompanyCount] = useState<number>(0);
  const [customerCount, setCustomerCount] = useState<number>(0);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SIDEBAR_STYLING as any);

  // Subscribe to site and sidebar styling settings
  useEffect(() => {
    const current = getStoredSettings();
    setSiteSettings(current);
    applySidebarStyling(current);

    fetchSiteSettings()
      .then((data) => {
        setSiteSettings(data);
        applySidebarStyling(data);
      })
      .catch(() => {});

    const unsub = subscribeToSettingsChanges((newSettings) => {
      setSiteSettings(newSettings);
      applySidebarStyling(newSettings);
    });
    return unsub;
  }, []);

  // Strictly verify employee authorization
  useEffect(() => {
    try {
      const user = getCurrentUser();
      const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';

      if (!isLoggedIn || !user) {
        setIsAuth(false);
        router.replace('/login');
        return;
      }

      // Check role
      if (user.role === 'SUPER_ADMIN') {
        router.replace('/superadmin');
        return;
      }
      if (user.role === 'MasterAdmin') {
        router.replace('/masteradmin');
        return;
      }

      // User is confirmed Employee
      setIsAuth(true);
      setCurrentUser(user);
    } catch {
      setIsAuth(false);
      router.replace('/login');
    }
  }, [pathname, router]);

  // Load companies and calculate permitted count
  useEffect(() => {
    const calculatePermitted = () => {
      const all = getStoredCompanies();
      const user = getCurrentUser();
      if (!user) {
        setPermittedCompanyCount(0);
        return;
      }
      const allowed = Array.isArray(user.assigned_companies) ? user.assigned_companies : [];
      if (allowed.includes('*')) {
        setPermittedCompanyCount(all.length);
        return;
      }
      const permitted = all.filter((c) =>
        allowed.some((id) => id.toLowerCase() === c.id.toLowerCase())
      );
      setPermittedCompanyCount(permitted.length);
    };

    calculatePermitted();
    window.addEventListener('storage', calculatePermitted);
    window.addEventListener('companies_updated', calculatePermitted);
    return () => {
      window.removeEventListener('storage', calculatePermitted);
      window.removeEventListener('companies_updated', calculatePermitted);
    };
  }, []);

  // Fetch scoped customer count
  useEffect(() => {
    const apiBase = process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api';
    fetch(`${apiBase}/customers`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          const user = getCurrentUser();
          const allowed = Array.isArray(user?.assigned_companies) ? user!.assigned_companies : [];
          if (allowed.includes('*')) {
            setCustomerCount(data.length);
          } else {
            const inScope = data.filter((cust) => {
              const cId = cust.company_id;
              return Boolean(cId && allowed.some((sId) => sId.toLowerCase() === cId.toLowerCase()));
            });
            setCustomerCount(inScope.length);
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleLogout = () => {
    logoutUser();
    router.push('/login');
  };

  // Sidebar access for each section (View / Add / Edit / Delete per item)
  const panelAccess = useMemo(
    () => (currentUser ? normalizePanelAccess(currentUser.module_permissions) : null),
    [currentUser]
  );

  // Flat sidebar: no collapsible groups
  const navSections = useMemo(() => {
    interface EmployeeNavItem {
      name: string;
      href: string;
      icon: any;
      badge?: string;
      section?: EmployeePanelSectionKey;
    }

    const canView = (key: EmployeePanelSectionKey) => Boolean(panelAccess?.[key]?.view);

    const sections: Array<{ title: string; items: EmployeeNavItem[] }> = [];

    const customerItems: EmployeeNavItem[] = [
      { name: 'Add Foreign Customer', href: '/employee/customers/create', icon: UserPlus, section: 'add_customer' as const },
      { name: 'Add Program', href: '/employee/programs', icon: Layers, section: 'programs' as const },
      { name: 'Add Sector', href: '/employee/companies/sectors', icon: Briefcase, section: 'sectors' as const },
      { name: 'Customer Deposit', href: '/employee/customers/deposit-amount', icon: DollarSign, section: 'deposit' as const },
      { name: 'Customer Cost Amount', href: '/employee/customers/company-cost', icon: Receipt, section: 'cost' as const },
      { name: 'Customer Refund Amount', href: '/employee/customers/refund-amount', icon: RotateCcw, section: 'refund' as const },
      { name: 'Upload Document', href: '/employee/customers/documents', icon: Upload, section: 'documents' as const },
    ].filter((item) => canView(item.section));

    if (customerItems.length > 0) {
      sections.push({ title: 'Foreign Customers', items: customerItems });
    }

    if (canView('agreement')) {
      sections.push({
        title: 'Employee',
        items: [{ name: 'Employee Agreement', href: '/employee/working-agreement', icon: FileSignature }],
      });
    }

    if (canView('attendance')) {
      sections.push({
        title: 'Attendance Management',
        items: [
          { name: 'Face & Attendance', href: '/employee/attendance', icon: Camera },
          { name: 'Apply Leave', href: '/employee/attendance/apply-leave', icon: Calendar },
          { name: 'Apply Holiday', href: '/employee/attendance/apply-holiday', icon: Award },
          { name: 'Resignation Notice', href: '/employee/attendance/apply-resignation', icon: FileText },
          { name: 'My Documents & Logs', href: '/employee/attendance/details', icon: FileCheck },
          { name: 'My Wallet', href: '/employee/wallet', icon: Wallet },
        ],
      });
    }

    sections.push({
      title: 'Account',
      items: [{ name: 'Change Password', href: '/employee/change-password', icon: KeyRound }],
    });

    return sections;
  }, [panelAccess]);

  // Longest matching link is the active one (so /employee/attendance does not
  // stay active on /employee/attendance/apply-leave).
  const activeHref = useMemo(() => {
    let best = '';
    navSections.forEach((section) =>
      section.items.forEach((item) => {
        if ((pathname === item.href || pathname.startsWith(`${item.href}/`)) && item.href.length > best.length) {
          best = item.href;
        }
      })
    );
    return best;
  }, [navSections, pathname]);

  const isPathBlocked = Boolean(panelAccess && !canOpenPanelPath(panelAccess, pathname));

  // The employee panel has no dashboard: its home is the first page in the sidebar.
  const homeHref = navSections[0]?.items[0]?.href || '/employee/change-password';

  useEffect(() => {
    if (isAuth && pathname === '/employee') {
      router.replace(homeHref);
    }
  }, [isAuth, pathname, homeHref, router]);


  if (isAuth === false) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-slate-600 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-[#0b4da2] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-semibold text-slate-700">
            Verifying Employee Authorization...
          </span>
        </div>
      </div>
    );
  }

  const sidebarBg = siteSettings.sidebar_bg_color || DEFAULT_SIDEBAR_STYLING.sidebar_bg_color;
  const sidebarText = siteSettings.sidebar_text_color || DEFAULT_SIDEBAR_STYLING.sidebar_text_color;
  const sidebarActiveBg = siteSettings.sidebar_active_bg_color || DEFAULT_SIDEBAR_STYLING.sidebar_active_bg_color;
  const sidebarActiveText = siteSettings.sidebar_active_text_color || DEFAULT_SIDEBAR_STYLING.sidebar_active_text_color;
  const sidebarBorder = siteSettings.sidebar_border_color || DEFAULT_SIDEBAR_STYLING.sidebar_border_color;
  const isDarkSidebar = isColorDark(sidebarBg);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col font-sans overflow-x-clip">
      {/* Top Strip matching official frontend */}
      <div className="top-strip z-50 sticky top-0 h-9">
        <span>Employee Operational Portal • Foreign Workers &amp; Employer Desk</span>
        <div className="flex items-center gap-4">
          <span className="hidden sm:inline">Clearance: {currentUser?.employee_code || 'EMP'}</span>
          <LanguageSwitcher variant="strip" />
          <Link
            href="/companies"
            className="inline-flex items-center gap-1 text-amber-300 hover:text-white font-bold transition-colors no-underline text-xs"
          >
            <Sparkles size={12} />
            <span>Employer Services</span>
          </Link>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1 text-red-200 hover:text-white font-semibold transition-colors bg-transparent border-0 cursor-pointer text-xs p-0"
          >
            <LogOut size={12} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="flex flex-1 relative">
        {/* DESKTOP SIDEBAR WITH APPLIED THEME */}
        <aside
          style={{
            backgroundColor: sidebarBg,
            borderRightColor: sidebarBorder,
          }}
          className="hidden md:flex flex-col border-r z-30 shrink-0 sticky top-9 h-[calc(100vh-36px)] w-64"
        >
          {/* Sidebar Header */}
          <div
            style={{
              borderBottomColor: sidebarBorder,
            }}
            className="h-16 border-b flex items-center justify-between px-4"
          >
            <Link
              href={homeHref}
              className="flex items-center gap-3 no-underline text-inherit overflow-hidden"
            >
              <div className="w-10 h-10 rounded-xl bg-[#0b4da2] text-white flex items-center justify-center shrink-0 shadow-sm">
                <Users size={20} className="text-yellow-400" />
              </div>
              <div className="truncate">
                <h2
                  style={{ color: isDarkSidebar ? '#f8fafc' : '#0f172a' }}
                  className="text-xs font-bold uppercase tracking-tight m-0 leading-tight"
                >
                  Staff Portal
                </h2>
                <p
                  style={{ color: isDarkSidebar ? '#93c5fd' : '#0b4da2' }}
                  className="text-[11px] font-semibold m-0 leading-tight"
                >
                  Workforce Desk
                </p>
              </div>
            </Link>
          </div>

          {/* User Profile Card */}
          {currentUser && (
            <div
              style={{
                backgroundColor: isDarkSidebar ? 'rgba(255,255,255,0.06)' : 'rgba(11,77,162,0.06)',
                borderColor: sidebarBorder,
              }}
              className="mx-3 mt-3 p-3 rounded-xl border"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#0b4da2] text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-2xs">
                  {currentUser.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    style={{ color: isDarkSidebar ? '#ffffff' : '#0f172a' }}
                    className="text-xs font-bold truncate"
                  >
                    {currentUser.name}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[10px] font-mono font-bold text-[#0b4da2] bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                      {currentUser.employee_code}
                    </span>
                    <span
                      style={{ color: isDarkSidebar ? '#cbd5e1' : '#64748b' }}
                      className="text-[10px] font-bold uppercase"
                    >
                      Employee
                    </span>
                  </div>
                </div>
              </div>

              {currentUser.master_admin_name && (
                <div
                  style={{ borderColor: sidebarBorder }}
                  className="mt-2 pt-2 border-t flex items-center gap-1 text-[10px] text-purple-600 dark:text-purple-300 font-medium"
                >
                  <ShieldCheck size={11} className="shrink-0" />
                  <span className="truncate">
                    Supervisor: <strong>{currentUser.master_admin_name}</strong>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Navigation Items */}
          <div
            style={{ backgroundColor: sidebarBg }}
            className="flex-1 overflow-y-auto py-5 px-3 space-y-6"
          >
            {navSections.map((section) => (
              <div key={section.title}>
                <p
                  style={{
                    color: isDarkSidebar ? 'rgba(255,255,255,0.45)' : sidebarText,
                    opacity: isDarkSidebar ? 1 : 0.7,
                  }}
                  className="text-[10px] font-bold uppercase tracking-wider px-3 mb-2"
                >
                  {section.title}
                </p>
                <nav className="space-y-1">
                  {section.items.map((link) => {
                    const Icon = link.icon;
                    const isActive = activeHref === link.href;

                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        style={{
                          backgroundColor: isActive ? sidebarActiveBg : 'transparent',
                          color: isActive
                            ? sidebarActiveText
                            : isDarkSidebar
                            ? 'rgba(255,255,255,0.85)'
                            : sidebarText,
                          fontWeight: isActive ? 700 : 500,
                        }}
                        className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs transition-colors no-underline ${
                          !isActive ? 'hover:bg-black/5 dark:hover:bg-white/5' : ''
                        }`}
                      >
                        <Icon size={17} className="shrink-0" />
                        <span className="truncate">{link.name}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>
            ))}
          </div>

          {/* Sidebar Footer */}
          <div
            style={{ borderTopColor: sidebarBorder }}
            className="p-3 border-t"
          >
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors border-0 bg-transparent cursor-pointer"
              title="Sign Out"
            >
              <LogOut size={16} className="shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* MOBILE TOP BAR & DRAWER WITH THEME */}
        <div className="md:hidden w-full flex flex-col">
          <div
            style={{
              backgroundColor: sidebarBg,
              borderColor: sidebarBorder,
            }}
            className="border-b px-4 py-3 flex items-center justify-between"
          >
            <Link href={homeHref} className="flex items-center gap-2.5 no-underline">
              <div className="w-8 h-8 rounded-lg bg-[#0b4da2] text-white flex items-center justify-center font-black">
                <Users size={16} className="text-yellow-400" />
              </div>
              <span
                style={{ color: isDarkSidebar ? '#ffffff' : '#0f172a' }}
                className="font-bold text-xs"
              >
                Staff Portal
              </span>
            </Link>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              style={{
                borderColor: sidebarBorder,
                color: sidebarText,
                backgroundColor: sidebarBg,
              }}
              className="p-1.5 rounded-lg border cursor-pointer"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>

          {mobileMenuOpen && (
            <div
              style={{
                backgroundColor: sidebarBg,
                borderColor: sidebarBorder,
              }}
              className="border-b p-4 space-y-4 shadow-lg animate-in slide-in-from-top duration-150 max-h-[85vh] overflow-y-auto"
            >
              {navSections.map((section) => (
                <div key={section.title} className="space-y-1">
                  <div
                    style={{
                      color: isDarkSidebar ? 'rgba(255,255,255,0.45)' : sidebarText,
                      opacity: isDarkSidebar ? 1 : 0.7,
                    }}
                    className="text-[10px] font-bold uppercase tracking-wider px-2"
                  >
                    {section.title}
                  </div>

                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeHref === item.href;

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        style={{
                          backgroundColor: isActive ? sidebarActiveBg : 'transparent',
                          color: isActive ? sidebarActiveText : sidebarText,
                        }}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold no-underline"
                      >
                        <Icon size={16} />
                        <span>{item.name}</span>
                      </Link>
                    );
                  })}
                </div>
              ))}

              <div
                style={{ borderTopColor: sidebarBorder }}
                className="pt-2 mt-2 border-t"
              >
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-red-600 bg-transparent border-0 cursor-pointer"
                >
                  <LogOut size={16} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* MAIN CONTENT AREA */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#f8fafc]">
          {/* Subheader / Breadcrumbs */}
          <div className="bg-white border-b border-slate-200 px-6 py-3 hidden sm:flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Link href={homeHref} className="hover:text-blue-600 transition-colors no-underline text-slate-500 font-medium">
                Employee Panel
              </Link>
              <ChevronRight size={13} className="text-slate-400" />
              <span className="font-bold text-slate-800 capitalize">
                {pathname.split('/').pop()?.replace(/-/g, ' ')}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] text-slate-400">
                Signed in as: <strong className="text-slate-700">{currentUser?.name}</strong>
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            </div>
          </div>

          <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
            {isPathBlocked ? (
              <div className="max-w-md mx-auto mt-16 bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
                  <ShieldAlert size={24} />
                </div>
                <h2 className="text-base font-extrabold text-slate-900 m-0">Access denied</h2>
                <p className="text-xs text-slate-500 mt-1.5 mb-0">
                  You do not have permission to open this page. Please contact your administrator.
                </p>
              </div>
            ) : (
              children
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
