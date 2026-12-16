'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Briefcase,
  BookOpen,
  Building2,
  Calendar,
  Camera,
  ChevronDown,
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
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  PlusCircle,
  Receipt,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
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
  fetchCompaniesFromBackend,
  getStoredCompanies,
  subscribeToCompanyChanges,
} from '@/lib/companyStorage';
import { getCurrentUser, getSuperAdminUser } from '@/lib/auth';
import {
  getStoredSettings,
  fetchSiteSettings,
  subscribeToSettingsChanges,
  applySidebarStyling,
  DEFAULT_SIDEBAR_STYLING,
  SiteSettings,
  isColorDark,
} from '@/lib/settingsStorage';

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const isLoginPage = pathname === '/superadmin/login';

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [companyMenuOpen, setCompanyMenuOpen] = useState(true);
  const [accountsMenuOpen, setAccountsMenuOpen] = useState(true);
  const [employeeMenuOpen, setEmployeeMenuOpen] = useState(true);
  const [customerMenuOpen, setCustomerMenuOpen] = useState(true);
  const [attendanceMenuOpen, setAttendanceMenuOpen] = useState(true);
  const [programMenuOpen, setProgramMenuOpen] = useState(true);
  const [agentMenuOpen, setAgentMenuOpen] = useState(true);
  const [masterAdminMenuOpen, setMasterAdminMenuOpen] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [companyCount, setCompanyCount] = useState<number>(0);
  const [pendingTrialCount, setPendingTrialCount] = useState<number>(0);
  const [pendingWalletCount, setPendingWalletCount] = useState<number>(0);
  const [employeeCount, setEmployeeCount] = useState<number>(0);
  const [masterAdminCount, setMasterAdminCount] = useState<number>(0);
  const [customerCount, setCustomerCount] = useState<number>(0);
  const [passwordCount, setPasswordCount] = useState<number>(0);
  const [serviceCount, setServiceCount] = useState<number>(0);
  const [agentCount, setAgentCount] = useState<number>(0);
  const [programCount, setProgramCount] = useState<number>(0);
  const [officeCount, setOfficeCount] = useState<number>(0);
  const [pendingLeaveCount, setPendingLeaveCount] = useState<number>(0);
  const [pendingResignationCount, setPendingResignationCount] = useState<number>(0);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SIDEBAR_STYLING as any);

  // Subscribe to site and sidebar styling settings
  useEffect(() => {
    if (isLoginPage) return;
    const current = getStoredSettings();
    setSiteSettings(current);
    applySidebarStyling(current);

    fetchSiteSettings()
      .then((data) => {
        setSiteSettings(data);
        applySidebarStyling(data);
      })
      .catch(() => { });

    const unsub = subscribeToSettingsChanges((newSettings) => {
      setSiteSettings(newSettings);
      applySidebarStyling(newSettings);
    });
    return unsub;
  }, [isLoginPage]);

  // Check superadmin authentication strictly
  useEffect(() => {
    if (isLoginPage) {
      setIsAuthenticated(true);
      return;
    }

    try {
      const currentUser = getCurrentUser();
      const superUser = getSuperAdminUser();
      const isSuperAdminLoggedIn = localStorage.getItem('isSuperAdminLoggedIn') === 'true';

      // 1. HARD BLOCK: Employees & MasterAdmins CANNOT access Super Admin!
      if (
        currentUser?.role === 'Employee' ||
        currentUser?.role === 'MasterAdmin' ||
        (currentUser?.role && currentUser.role !== 'SUPER_ADMIN')
      ) {
        setIsAuthenticated(false);
        if (currentUser?.role === 'MasterAdmin') {
          router.replace('/masteradmin');
        } else {
          router.replace('/companies?error=superadmin_access_denied');
        }
        return;
      }

      // 2. Only confirmed real Super Admin is granted access
      const isRealSuperAdmin =
        isSuperAdminLoggedIn &&
        (currentUser?.role === 'SUPER_ADMIN' || superUser?.role === 'SUPER_ADMIN');

      if (isRealSuperAdmin) {
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
        router.replace('/superadmin/login?error=superadmin_required');
      }
    } catch {
      setIsAuthenticated(false);
      router.replace('/superadmin/login');
    }
  }, [pathname, isLoginPage, router]);

  // Load companies & backend data
  useEffect(() => {
    const updateCount = () => {
      const list = getStoredCompanies();
      setCompanyCount(list.length);
    };
    updateCount();
    fetchCompaniesFromBackend().then((list) => {
      setCompanyCount(list.length);
    }).catch(() => { });

    const unsub = subscribeToCompanyChanges(updateCount);
    return unsub;
  }, []);

  // Fetch counts from backend
  useEffect(() => {
    if (isLoginPage) return;
    const apiBase = process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api';

    // Fetch employees count
    fetch(`${apiBase}/employees`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setEmployeeCount(data.length);
        }
      })
      .catch(() => { });

    // Fetch master admins count
    fetch(`${apiBase}/master-admins`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setMasterAdminCount(data.length);
        }
      })
      .catch(() => { });

    // Fetch customers count
    fetch(`${apiBase}/customers`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setCustomerCount(data.length);
        }
      })
      .catch(() => { });

    // Fetch passwords count
    fetch(`${apiBase}/passwords`)
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data.total === 'number') {
          setPasswordCount(data.total);
        }
      })
      .catch(() => { });

    // Fetch service cards count
    fetch(`${apiBase}/service-cards`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setServiceCount(data.length);
        }
      })
      .catch(() => { });

    // Fetch agents count
    fetch(`${apiBase}/agents`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setAgentCount(data.length);
        }
      })
      .catch(() => { });

    // Fetch programs count
    fetch(`${apiBase}/programs`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setProgramCount(data.length);
        }
      })
      .catch(() => { });

    // Fetch office locations count
    fetch(`${apiBase}/office-locations`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setOfficeCount(data.length);
        }
      })
      .catch(() => { });

    // Fetch leaves & resignations count
    const fetchRequestsCounts = () => {
      fetch(`${apiBase}/employee-leaves`)
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data)) {
            const pending = data.filter((item) => item.status === 'Pending').length;
            setPendingLeaveCount(pending);
          }
        })
        .catch(() => { });

      fetch(`${apiBase}/employee-resignations`)
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data)) {
            const pending = data.filter((item) => item.status === 'Pending').length;
            setPendingResignationCount(pending);
          }
        })
        .catch(() => { });
    };

    fetchRequestsCounts();

    // Fetch trial applications count
    const fetchTrialCount = () => {
      fetch(`${apiBase}/company-trial-applications?status=pending`)
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data)) setPendingTrialCount(data.length);
        })
        .catch(() => { });
    };
    fetchTrialCount();

    // Fetch pending Acco Wallet top-up requests count
    const fetchWalletCount = () => {
      fetch(`${apiBase}/wallet-requests?status=pending`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((data) => {
          if (data && data.summary && typeof data.summary.cash_deposit_count === 'number') {
            setPendingWalletCount(data.summary.cash_deposit_count);
          } else if (data && Array.isArray(data.transactions)) {
            setPendingWalletCount(data.transactions.length);
          }
        })
        .catch(() => { });
    };
    fetchWalletCount();
    const walletPollInterval = setInterval(fetchWalletCount, 20000);

    const handleAgentsUpdate = (e: any) => {
      if (Array.isArray(e.detail)) {
        setAgentCount(e.detail.length);
      }
    };
    const handleProgramsUpdate = (e: any) => {
      if (Array.isArray(e.detail)) {
        setProgramCount(e.detail.length);
      }
    };
    const handleOfficeUpdate = (e: any) => {
      if (Array.isArray(e.detail)) {
        setOfficeCount(e.detail.length);
      }
    };

    window.addEventListener('company_trials_updated', fetchTrialCount);
    window.addEventListener('acco_wallet_updated', fetchWalletCount);
    window.addEventListener('superadmin_agents_updated', handleAgentsUpdate);
    window.addEventListener('superadmin_programs_updated', handleProgramsUpdate);
    window.addEventListener('agency_office_locations_updated', handleOfficeUpdate);
    window.addEventListener('employee_requests_updated', fetchRequestsCounts);
    return () => {
      clearInterval(walletPollInterval);
      window.removeEventListener('company_trials_updated', fetchTrialCount);
      window.removeEventListener('acco_wallet_updated', fetchWalletCount);
      window.removeEventListener('superadmin_agents_updated', handleAgentsUpdate);
      window.removeEventListener('superadmin_programs_updated', handleProgramsUpdate);
      window.removeEventListener('agency_office_locations_updated', handleOfficeUpdate);
      window.removeEventListener('employee_requests_updated', fetchRequestsCounts);
    };
  }, [isLoginPage]);

  // Auto-expand menus when navigating
  useEffect(() => {
    if (
      pathname.startsWith('/superadmin/companies/quotations') ||
      pathname.startsWith('/companies/quotations') ||
      pathname.startsWith('/superadmin/companies/invoices') ||
      pathname.startsWith('/companies/invoices')
    ) {
      setAccountsMenuOpen(true);
    } else if (
      pathname === '/superadmin' ||
      pathname.startsWith('/superadmin/companies') ||
      pathname.startsWith('/companies') ||
      pathname.startsWith('/superadmin/programs') ||
      pathname.startsWith('/programs')
    ) {
      setCompanyMenuOpen(true);
    }
    if (pathname.startsWith('/superadmin/employees')) {
      setEmployeeMenuOpen(true);
    }
    if (pathname.startsWith('/superadmin/attendance')) {
      setAttendanceMenuOpen(true);
    }
    if (pathname.startsWith('/superadmin/customers')) {
      setCustomerMenuOpen(true);
    }
    if (pathname.startsWith('/superadmin/programs')) {
      setProgramMenuOpen(true);
    }
    if (pathname.startsWith('/superadmin/agents')) {
      setAgentMenuOpen(true);
    }
    if (pathname.startsWith('/superadmin/master-admins') || pathname.startsWith('/master-admins')) {
      setMasterAdminMenuOpen(true);
    }
  }, [pathname]);

  // If this is the login page, render children directly without admin sidebar
  if (isLoginPage) {
    return <>{children}</>;
  }

  // Loading state while checking auth
  if (isAuthenticated === false) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center text-slate-600 font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-[#0b4da2] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-semibold text-slate-700">
            Verifying Super Admin Authorization...
          </span>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    try {
      localStorage.removeItem('isSuperAdminLoggedIn');
      localStorage.removeItem('superAdminUser');
    } catch { }
    router.push('/superadmin/login');
  };

  const navSections: Array<{
    title: string;
    items: Array<{
      name: string;
      href?: string;
      icon: any;
      badge?: string;
      isGroup?: boolean;
      children?: Array<{
        name: string;
        href: string;
        icon: any;
        badge?: string;
      }>;
    }>;
  }> = [
      {
        title: 'Company  employe and worker management',
        items: [
          {
            name: 'Companies Dashboard',
            icon: LayoutDashboard,
            badge:
              pendingWalletCount + pendingTrialCount > 0
                ? `${pendingWalletCount + pendingTrialCount} New`
                : companyCount > 0
                ? `${companyCount}`
                : undefined,
            isGroup: true,
            children: [
              {
                name: 'Acco Companies',
                href: '/superadmin/companies',
                icon: Building2,
                badge: companyCount > 0 ? `${companyCount}` : undefined,
              },
              {
                name: 'Acco Wallet',
                href: '/superadmin/companies/wallet',
                icon: Wallet,
                badge: pendingWalletCount > 0 ? `${pendingWalletCount} New` : undefined,
              },
              {
                name: 'Company Sector',
                href: '/superadmin/companies/sectors',
                icon: Briefcase,
              },
              {
                name: 'Programs',
                href: '/superadmin/programs',
                icon: BookOpen,
                badge: programCount > 0 ? `${programCount}` : undefined,
              },
              {
                name: 'Trial Application',
                href: '/superadmin/companies/trial-applications',
                icon: Sparkles,
                badge: pendingTrialCount > 0 ? `${pendingTrialCount} New` : undefined,
              },
              {
                name: 'Subscription Plan',
                href: '/superadmin/companies/plans',
                icon: Layers,
              },
            ],
          },
          {
            name: 'Master Admin Management',
            icon: ShieldAlert,
            badge: masterAdminCount > 0 ? `${masterAdminCount}` : undefined,
            isGroup: true,
            children: [
              {
                name: 'Master Admin',
                href: '/superadmin/master-admins',
                icon: ShieldAlert,
                badge: masterAdminCount > 0 ? `${masterAdminCount}` : undefined,
              },
              {
                name: 'Employee Admin',
                href: '/superadmin/employees',
                icon: UserCheck,
                badge: employeeCount > 0 ? `${employeeCount}` : undefined,
              },
              {
                name: 'Worker Admin',
                href: '/superadmin/customers',
                icon: Users,
                badge: customerCount > 0 ? `${customerCount}` : undefined,
              },
            ],
          },
          {
            name: 'Agent Management',
            icon: Briefcase,
            isGroup: true,
            badge: agentCount > 0 ? `${agentCount}` : undefined,
            children: [
              {
                name: 'Agent Dashboard',
                href: '/superadmin/agents',
                icon: LayoutDashboard,
              },
              {
                name: 'Agent Wise Customer',
                href: '/superadmin/agents/customers',
                icon: Users,
              },
            ],
          },
          {
            name: 'Foreign Customer Management',
            icon: Users,
            badge: customerCount > 0 ? `${customerCount}` : undefined,
            isGroup: true,
            children: [
              {
                name: 'Foreign Customer Dashboard',
                href: '/superadmin/customers/dashboard',
                icon: LayoutDashboard,
              },
              {
                name: 'Foreign Customer Wallet',
                href: '/superadmin/customers/wallet',
                icon: Wallet,
              },
              {
                name: 'Customer Deposit Amount',
                href: '/superadmin/customers/deposit-amount',
                icon: DollarSign,
              },
              {
                name: 'Customer Cost Amount',
                href: '/superadmin/customers/company-cost',
                icon: FileSpreadsheet,
              },
              {
                name: 'Customer Refund Amount',
                href: '/superadmin/customers/refund-amount',
                icon: RotateCcw,
              },
              {
                name: 'Documents Upload',
                href: '/superadmin/customers/documents',
                icon: Upload,
              },
            ],
          },
          {
            name: 'Employee Management',
            icon: Users,
            badge: employeeCount > 0 ? `${employeeCount}` : undefined,
            isGroup: true,
            children: [
              {
                name: 'Employees & Permissions',
                href: '/superadmin/employees',
                icon: UserCheck,
                badge: employeeCount > 0 ? `${employeeCount}` : undefined,
              },
              {
                name: 'Employee Wallet',
                href: '/superadmin/employees/wallet',
                icon: Wallet,
              },
              {
                name: 'Joining Letter',
                href: '/superadmin/employees/joining-letter',
                icon: FileCheck,
              },
              {
                name: 'Employee Agreement',
                href: '/superadmin/employees/working-agreement',
                icon: FileSignature,
              },
              {
                name: 'Resignation Letter',
                href: '/superadmin/employees/resignations',
                icon: FileText,
                badge: pendingResignationCount > 0 ? `${pendingResignationCount} New` : undefined,
              },
            ],
          },
          {
            name: 'Account Management',
            icon: Receipt,
            isGroup: true,
            children: [
              {
                name: 'Company Quotation',
                href: '/superadmin/companies/quotations',
                icon: FileSpreadsheet,
              },
              {
                name: 'Company Invoice',
                href: '/superadmin/companies/invoices',
                icon: DollarSign,
              },
            ],
          },
          {
            name: 'Service Cards',
            href: '/superadmin/services',
            icon: Sparkles,
            badge: serviceCount > 0 ? `${serviceCount}` : undefined,
          },
          {
            name: 'Services Portal',
            href: '/companies',
            icon: ExternalLink,
            badge: 'Preview',
          },
        ],
      },
      {
        title: 'Attendance Management',
        items: [
          {
            name: 'Attendance Management',
            icon: Clock,
            isGroup: true,
            children: [
              {
                name: 'Employees & Permissions',
                href: '/superadmin/employees',
                icon: UserCheck,
                badge: employeeCount > 0 ? `${employeeCount}` : undefined,
              },
              {
                name: 'Face & Attendance',
                href: '/superadmin/attendance',
                icon: Camera,
                badge: 'AI Bio',
              },
              {
                name: 'Leaves & Holiday Requests',
                href: '/superadmin/attendance/leaves',
                icon: Calendar,
                badge: pendingLeaveCount > 0 ? `${pendingLeaveCount} New` : undefined,
              },
              {
                name: 'EPF',
                href: '/superadmin/attendance/epf',
                icon: ShieldCheck,
              },
              {
                name: 'SOCSO',
                href: '/superadmin/attendance/socso',
                icon: Shield,
              },
              {
                name: 'Employee Salary',
                href: '/superadmin/attendance/salary',
                icon: Receipt,
              },
              {
                name: 'Reports',
                href: '/superadmin/attendance/reports',
                icon: FileSpreadsheet,
              },
              {
                name: 'Settings',
                href: '/superadmin/attendance/settings',
                icon: Settings,
              },
            ],
          },
        ],
      },
      {
        title: 'Settings',
        items: [
          {
            name: 'Password Management',
            href: '/superadmin/passwords',
            icon: KeyRound,
            badge: passwordCount > 0 ? `${passwordCount}` : undefined,
          },
          {
            name: 'Theme Settings',
            href: '/superadmin/theme',
            icon: Palette,
            badge: 'Home',
          },
          {
            name: 'General Settings',
            href: '/superadmin/settings',
            icon: Settings,
            badge: 'Portal',
          },
        ],
      },
    ];

  const sidebarBg = siteSettings.sidebar_bg_color || DEFAULT_SIDEBAR_STYLING.sidebar_bg_color;
  const sidebarText = siteSettings.sidebar_text_color || DEFAULT_SIDEBAR_STYLING.sidebar_text_color;
  const sidebarActiveBg = siteSettings.sidebar_active_bg_color || DEFAULT_SIDEBAR_STYLING.sidebar_active_bg_color;
  const sidebarActiveText = siteSettings.sidebar_active_text_color || DEFAULT_SIDEBAR_STYLING.sidebar_active_text_color;
  const sidebarBorder = siteSettings.sidebar_border_color || DEFAULT_SIDEBAR_STYLING.sidebar_border_color;
  const isDarkSidebar = isColorDark(sidebarBg);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col font-sans overflow-x-hidden print:bg-white print:overflow-visible">
      {/* Top Strip matching official frontend */}
      <div className="top-strip z-50 print:hidden">
        <span>Official Super Administrator Portal</span>
        <div className="flex items-center gap-4">
          <span className="hidden sm:inline">Server: Laravel 11 API (MySQL Connected)</span>
          <Link
            href="/companies"
            className="inline-flex items-center gap-1 text-amber-300 hover:text-white font-bold transition-colors no-underline text-xs"
          >
            <Sparkles size={12} />
            <span>Employer Services</span>
          </Link>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1 text-yellow-300 hover:text-white font-semibold transition-colors cursor-pointer border-0 bg-transparent text-xs"
          >
            <LogOut size={12} />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex relative min-w-0 max-w-full">
        {/* Mobile Backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden print:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Dynamic Styled Sidebar */}
        <aside
          style={{
            backgroundColor: sidebarBg,
            borderColor: sidebarBorder,
          }}
          className={`fixed top-[32px] bottom-0 left-0 z-50 flex flex-col border-r transition-all duration-300 shadow-sm print:hidden ${sidebarOpen ? 'w-64' : 'w-20'
            } ${mobileMenuOpen
              ? 'translate-x-0 w-64'
              : '-translate-x-full lg:translate-x-0'
            }`}
        >
          {/* Sidebar Top Header */}
          <div
            style={{
              backgroundColor: sidebarBg,
              borderBottomColor: sidebarBorder,
            }}
            className="h-16 border-b flex items-center justify-between px-4"
          >
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-10 h-10 rounded-xl bg-[#0b4da2] text-white flex items-center justify-center shrink-0 shadow-sm">
                <ShieldCheck size={22} className="text-yellow-400" />
              </div>
              {sidebarOpen && (
                <div className="truncate">
                  <h2
                    style={{ color: isDarkSidebar ? '#f8fafc' : '#0f172a' }}
                    className="text-xs font-bold uppercase tracking-tight m-0 leading-tight"
                  >
                    Super Admin
                  </h2>
                  <p
                    style={{ color: isDarkSidebar ? '#93c5fd' : '#0b4da2' }}
                    className="text-[11px] font-semibold m-0 leading-tight"
                  >
                    Control Console
                  </p>
                </div>
              )}
            </div>

            <button
              onClick={() => setMobileMenuOpen(false)}
              style={{ color: sidebarText }}
              className="lg:hidden p-1 cursor-pointer bg-transparent border-0 opacity-70 hover:opacity-100"
            >
              <X size={18} />
            </button>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={{ color: sidebarText }}
              className="hidden lg:flex p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer bg-transparent border-0 transition-colors opacity-70 hover:opacity-100"
              title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            >
              {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </button>
          </div>

          {/* Navigation Items */}
          <div
            style={{ backgroundColor: sidebarBg }}
            className="flex-1 overflow-y-auto py-5 px-3 space-y-6"
          >
            {navSections.map((section) => (
              <div key={section.title}>
                {sidebarOpen && (
                  <p
                    style={{
                      color: isDarkSidebar ? 'rgba(255,255,255,0.45)' : sidebarText,
                      opacity: isDarkSidebar ? 1 : 0.7,
                    }}
                    className="text-[10px] font-bold uppercase tracking-wider px-3 mb-2"
                  >
                    {section.title}
                  </p>
                )}
                <nav className="space-y-1">
                  {section.items.map((link) => {
                    const Icon = link.icon;

                    if (link.isGroup) {
                      const isChildActive = link.children?.some(
                        (child) =>
                          pathname === child.href ||
                          (child.href === '/superadmin/companies' && (pathname === '/superadmin' || pathname === '/companies')) ||
                          (child.href === '/superadmin/programs' && pathname.startsWith('/superadmin/programs')) ||
                          (child.href === '/superadmin/master-admins' && (pathname.startsWith('/superadmin/master-admins') || pathname.startsWith('/master-admins'))) ||
                          (child.href.includes('/customers/') && pathname.includes('/customers/')) ||
                          pathname.startsWith(child.href)
                      );
                      const isGroupOpen =
                        link.name === 'Companies Dashboard' || link.name === 'Company Management'
                          ? companyMenuOpen
                          : link.name === 'Master Admin Management'
                            ? masterAdminMenuOpen
                            : link.name === 'Account Management'
                              ? accountsMenuOpen
                              : link.name === 'Customer Management' || link.name === 'Forgein Customer Management'
                                ? customerMenuOpen
                                : link.name === 'Attendance Management'
                                  ? attendanceMenuOpen
                                  : link.name === 'Program Management'
                                    ? programMenuOpen
                                    : link.name === 'Agent Management'
                                      ? agentMenuOpen
                                      : employeeMenuOpen;
                      const toggleGroup = () => {
                        if (!sidebarOpen) setSidebarOpen(true);
                        if (link.name === 'Companies Dashboard' || link.name === 'Company Management') {
                          setCompanyMenuOpen(!companyMenuOpen);
                        } else if (link.name === 'Master Admin Management') {
                          setMasterAdminMenuOpen(!masterAdminMenuOpen);
                        } else if (link.name === 'Account Management') {
                          setAccountsMenuOpen(!accountsMenuOpen);
                        } else if (link.name === 'Customer Management' || link.name === 'Forgein Customer Management') {
                          setCustomerMenuOpen(!customerMenuOpen);
                        } else if (link.name === 'Attendance Management') {
                          setAttendanceMenuOpen(!attendanceMenuOpen);
                        } else if (link.name === 'Program Management') {
                          setProgramMenuOpen(!programMenuOpen);
                        } else if (link.name === 'Agent Management') {
                          setAgentMenuOpen(!agentMenuOpen);
                        } else {
                          setEmployeeMenuOpen(!employeeMenuOpen);
                        }
                      };

                      return (
                        <div key={link.name} className="space-y-1">
                          <button
                            type="button"
                            onClick={toggleGroup}
                            title={!sidebarOpen ? link.name : undefined}
                            style={{
                              backgroundColor: isChildActive
                                ? isDarkSidebar
                                  ? 'rgba(255,255,255,0.08)'
                                  : 'rgba(0,0,0,0.05)'
                                : 'transparent',
                              color: isChildActive
                                ? isDarkSidebar
                                  ? '#ffffff'
                                  : sidebarActiveText
                                : sidebarText,
                              borderLeftColor: isChildActive ? sidebarActiveText : 'transparent',
                            }}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border-l-4 shadow-2xs hover:opacity-90 text-left ${isChildActive ? 'font-bold' : 'border-transparent'
                              }`}
                          >
                            <Icon
                              size={18}
                              style={{ color: isChildActive ? sidebarActiveText : sidebarText }}
                              className="shrink-0"
                            />
                            {sidebarOpen && (
                              <div className="flex-1 flex items-center justify-between min-w-0">
                                <span className="truncate">{link.name}</span>
                                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                  {link.badge && (
                                    <span
                                      style={{
                                        backgroundColor: isDarkSidebar
                                          ? 'rgba(255,255,255,0.12)'
                                          : 'rgba(0,0,0,0.06)',
                                        color: isDarkSidebar ? '#ffffff' : sidebarText,
                                      }}
                                      className="text-[10px] px-2 py-0.5 rounded-full font-bold"
                                    >
                                      {link.badge}
                                    </span>
                                  )}
                                  <ChevronDown
                                    size={14}
                                    style={{ color: sidebarText }}
                                    className={`transition-transform duration-200 shrink-0 ${isGroupOpen ? 'rotate-0' : '-rotate-90'
                                      }`}
                                  />
                                </div>
                              </div>
                            )}
                          </button>

                          {/* Collapsible Submenu */}
                          {sidebarOpen && isGroupOpen && (
                            <div className="pl-3 pr-1 py-1 space-y-1 ml-3.5 border-l border-slate-700/30">
                              {link.children?.map((child) => {
                                const ChildIcon = child.icon;
                                const isChildItemActive =
                                  child.href === '/superadmin/master-admins'
                                    ? pathname === '/superadmin/master-admins' || pathname.startsWith('/superadmin/master-admins') || pathname === '/master-admins' || pathname.startsWith('/master-admins')
                                    : child.href === '/superadmin/companies'
                                    ? pathname === '/superadmin/companies' || pathname === '/superadmin' || pathname === '/companies'
                                    : child.href === '/superadmin/companies/create'
                                      ? pathname === '/superadmin/companies/create' || pathname === '/companies/create'
                                      : child.href === '/superadmin/companies/sectors'
                                        ? pathname.startsWith('/superadmin/companies/sectors') || pathname.startsWith('/companies/sectors')
                                        : child.href === '/superadmin/companies/quotations'
                                          ? pathname.startsWith('/superadmin/companies/quotations') || pathname.startsWith('/companies/quotations')
                                          : child.href === '/superadmin/companies/invoices'
                                            ? pathname.startsWith('/superadmin/companies/invoices') || pathname.startsWith('/companies/invoices')
                                            : child.href === '/superadmin/companies/trial-applications'
                                              ? pathname.startsWith('/superadmin/companies/trial-applications') || pathname.startsWith('/companies/trial-applications')
                                              : child.href === '/superadmin/companies/plans'
                                                ? pathname.startsWith('/superadmin/companies/plans') || pathname.startsWith('/companies/plans')
                                                : child.href === '/superadmin/customers/dashboard'
                                                  ? pathname === '/superadmin/customers/dashboard' || pathname === '/superadmin/customers' || pathname.startsWith('/superadmin/customers/edit') || pathname.startsWith('/superadmin/customers/view') || pathname === '/customers/dashboard' || pathname === '/customers' || pathname.startsWith('/superadmin/customers/all') || pathname.startsWith('/customers/all')
                                                  : child.href === '/superadmin/customers/active'
                                                    ? pathname.startsWith('/superadmin/customers/active') || pathname.startsWith('/customers/active')
                                                    : child.href === '/superadmin/customers/inactive'
                                                      ? pathname.startsWith('/superadmin/customers/inactive') || pathname.startsWith('/customers/inactive')
                                                      : child.href === '/superadmin/customers/runaway'
                                                        ? pathname.startsWith('/superadmin/customers/runaway') || pathname.startsWith('/customers/runaway')
                                                        : child.href === '/superadmin/customers/blacklist'
                                                          ? pathname.startsWith('/superadmin/customers/blacklist') || pathname.startsWith('/customers/blacklist')
                                                          : child.href === '/superadmin/customers/future'
                                                            ? pathname.startsWith('/superadmin/customers/future') || pathname.startsWith('/customers/future')
                                                : child.href === '/superadmin/customers'
                                                  ? pathname === '/superadmin/customers' || pathname.startsWith('/superadmin/customers/edit') || pathname.startsWith('/superadmin/customers/view') || pathname === '/customers'
                                                  : child.href === '/superadmin/customers/create'
                                                    ? pathname === '/superadmin/customers/create' || pathname === '/customers/create'
                                                    : child.href === '/superadmin/employees'
                                                      ? pathname === '/superadmin/employees' || (pathname.startsWith('/superadmin/employees/') && !pathname.startsWith('/superadmin/employees/resignations') && !pathname.startsWith('/superadmin/employees/joining-letter') && !pathname.startsWith('/superadmin/employees/working-agreement'))
                                                      : child.href === '/superadmin/attendance'
                                                        ? pathname === '/superadmin/attendance' || pathname.startsWith('/superadmin/attendance/list')
                                                        : child.href === '/superadmin/attendance/settings'
                                                          ? pathname === '/superadmin/attendance/settings' || pathname.startsWith('/superadmin/attendance/settings/')
                                                          : child.href === '/superadmin/programs'
                                                            ? pathname.startsWith('/superadmin/programs') || pathname.startsWith('/programs')
                                                            : child.href === '/superadmin/programs/create'
                                                              ? pathname === '/superadmin/programs/create' || pathname === '/programs/create'
                                                              : pathname === child.href || pathname.startsWith(child.href + '/');

                                return (
                                  <Link
                                    key={child.href}
                                    href={child.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    style={{
                                      backgroundColor: isChildItemActive
                                        ? (isDarkSidebar ? 'rgba(255,255,255,0.1)' : sidebarActiveBg)
                                        : 'transparent',
                                      color: isChildItemActive
                                        ? (isDarkSidebar ? '#ffffff' : sidebarActiveText)
                                        : (isDarkSidebar ? 'rgba(255,255,255,0.7)' : sidebarText),
                                    }}
                                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all no-underline shadow-2xs hover:opacity-90 ${isChildItemActive ? 'font-bold' : ''
                                      }`}
                                  >
                                    <ChildIcon
                                      size={15}
                                      style={{
                                        color: isChildItemActive ? sidebarActiveText : sidebarText,
                                      }}
                                      className="shrink-0"
                                    />
                                    <div className="flex-1 flex items-center justify-between min-w-0">
                                      <span className="truncate">{child.name}</span>
                                      {child.badge && (
                                        <span
                                          style={{
                                            backgroundColor: isChildItemActive
                                              ? sidebarActiveText
                                              : isDarkSidebar
                                                ? 'rgba(255,255,255,0.12)'
                                                : 'rgba(0,0,0,0.06)',
                                            color: isChildItemActive ? '#ffffff' : sidebarText,
                                          }}
                                          className="text-[9px] px-1.5 py-0.5 rounded-full font-bold ml-1.5 shrink-0"
                                        >
                                          {child.badge}
                                        </span>
                                      )}
                                    </div>
                                  </Link>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    }

                    const isActive =
                      pathname === link.href ||
                      (link.href === '/superadmin/companies' &&
                        pathname.startsWith('/superadmin/companies')) ||
                      (link.href !== '/superadmin' &&
                        link.href !== '/superadmin/companies' &&
                        Boolean(link.href && pathname.startsWith(link.href)));

                    return (
                      <Link
                        key={link.href}
                        href={link.href!}
                        onClick={() => setMobileMenuOpen(false)}
                        title={!sidebarOpen ? link.name : undefined}
                        style={{
                          backgroundColor: isActive ? sidebarActiveBg : 'transparent',
                          color: isActive ? sidebarActiveText : sidebarText,
                          borderLeftColor: isActive ? sidebarActiveText : 'transparent',
                        }}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all no-underline border-l-4 shadow-2xs hover:opacity-90`}
                      >
                        <Icon
                          size={18}
                          style={{ color: isActive ? sidebarActiveText : sidebarText }}
                          className="shrink-0"
                        />
                        {sidebarOpen && (
                          <div className="flex-1 flex items-center justify-between truncate">
                            <span className="truncate">{link.name}</span>
                            {link.badge && (
                              <span
                                style={{
                                  backgroundColor: isActive
                                    ? sidebarActiveText
                                    : isDarkSidebar
                                      ? 'rgba(255,255,255,0.12)'
                                      : 'rgba(0,0,0,0.06)',
                                  color: isActive ? '#ffffff' : sidebarText,
                                }}
                                className="text-[10px] px-2 py-0.5 rounded-full font-bold"
                              >
                                {link.badge}
                              </span>
                            )}
                          </div>
                        )}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            ))}

            {/* Public Links */}
            <div>
              {sidebarOpen && (
                <p
                  style={{
                    color: isDarkSidebar ? 'rgba(255,255,255,0.45)' : sidebarText,
                    opacity: isDarkSidebar ? 1 : 0.7,
                  }}
                  className="text-[10px] font-bold uppercase tracking-wider px-3 mb-2"
                >
                  Public Portals
                </p>
              )}
              <nav className="space-y-1">
                <Link
                  href="/customers"
                  target="_blank"
                  title={!sidebarOpen ? 'Customers & Workers Directory' : undefined}
                  style={{ color: sidebarText }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium hover:opacity-80 transition-all no-underline border-l-4 border-transparent"
                >
                  <Users size={18} style={{ color: sidebarText, opacity: 0.8 }} className="shrink-0" />
                  {sidebarOpen && (
                    <div className="flex-1 flex items-center justify-between truncate">
                      <span className="truncate">Customer Directory</span>
                      <ExternalLink size={12} style={{ color: sidebarText, opacity: 0.6 }} />
                    </div>
                  )}
                </Link>

                <Link
                  href="/companies"
                  target="_blank"
                  title={!sidebarOpen ? 'Public Employers Directory' : undefined}
                  style={{ color: sidebarText }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium hover:opacity-80 transition-all no-underline border-l-4 border-transparent"
                >
                  <Globe2 size={18} style={{ color: sidebarText, opacity: 0.8 }} className="shrink-0" />
                  {sidebarOpen && (
                    <div className="flex-1 flex items-center justify-between truncate">
                      <span className="truncate">Public Employers</span>
                      <ExternalLink size={12} style={{ color: sidebarText, opacity: 0.6 }} />
                    </div>
                  )}
                </Link>

                <Link
                  href="/mypass"
                  target="_blank"
                  title={!sidebarOpen ? 'MYPASS Immigration System' : undefined}
                  style={{ color: sidebarText }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium hover:opacity-80 transition-all no-underline border-l-4 border-transparent"
                >
                  <Shield size={18} style={{ color: sidebarText, opacity: 0.8 }} className="shrink-0" />
                  {sidebarOpen && (
                    <div className="flex-1 flex items-center justify-between truncate">
                      <span className="truncate">MYPASS Portal</span>
                      <ExternalLink size={12} style={{ color: sidebarText, opacity: 0.6 }} />
                    </div>
                  )}
                </Link>
              </nav>
            </div>
          </div>

          {/* User Profile & Sign Out at Bottom */}
          <div
            style={{
              backgroundColor: sidebarBg,
              borderTopColor: sidebarBorder,
            }}
            className="p-3 border-t"
          >
            <div
              style={{
                backgroundColor: isDarkSidebar ? 'rgba(255,255,255,0.06)' : '#ffffff',
                borderColor: sidebarBorder,
              }}
              className={`flex items-center gap-3 p-2 rounded-xl border shadow-xs ${!sidebarOpen ? 'justify-center' : ''
                }`}
            >
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-[#0b4da2] flex items-center justify-center font-bold text-xs shrink-0">
                SA
              </div>
              {sidebarOpen && (
                <div className="flex-1 truncate">
                  <div className="flex items-center gap-1.5">
                    <p
                      style={{ color: isDarkSidebar ? '#f8fafc' : '#0f172a' }}
                      className="text-xs font-bold m-0 truncate"
                    >
                      Super Admin
                    </p>
                    <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1 py-0.2 rounded">
                      ROOT
                    </span>
                  </div>
                  <p
                    style={{ color: sidebarText, opacity: 0.7 }}
                    className="text-[10px] m-0 truncate"
                  >
                    superadmin@admin.com
                  </p>
                </div>
              )}
            </div>

            <button
              onClick={handleLogout}
              className={`mt-2 w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-red-600 hover:text-red-700 hover:bg-red-50 border border-transparent transition-all cursor-pointer ${!sidebarOpen ? 'justify-center' : ''
                }`}
            >
              <LogOut size={15} className="shrink-0" />
              {sidebarOpen && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div
          className={`flex-1 flex flex-col min-h-[calc(100vh-32px)] min-w-0 max-w-full overflow-x-hidden transition-all duration-300 print:pl-0 print:min-h-0 print:overflow-visible ${sidebarOpen ? 'lg:pl-64' : 'lg:pl-20'
            }`}
        >
          {/* White Header Top Bar */}
          <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between sticky top-[32px] z-30 shadow-xs print:hidden">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden text-slate-600 hover:text-slate-900 p-2 rounded-lg hover:bg-slate-100 cursor-pointer bg-transparent border-0"
              >
                <Menu size={20} />
              </button>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">Super Admin Console</span>
                <ChevronRight size={13} className="text-slate-400" />
                <span className="text-[#0b4da2] font-bold capitalize">
                  {pathname === '/superadmin'
                    ? 'Companies Dashboard'
                    : pathname.replace('/superadmin/', '').replace('-', ' ')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs px-3 py-1.5 rounded-full font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Backend MySQL Active</span>
              </div>

              <Link
                href="/companies"
                target="_blank"
                className="inline-flex items-center gap-1.5 text-xs text-slate-700 hover:text-[#0b4da2] bg-slate-50 hover:bg-slate-100 border border-slate-300 px-3 py-1.5 rounded-lg transition-colors font-semibold no-underline"
              >
                <span>Live Employer Portal</span>
                <ExternalLink size={12} />
              </Link>
            </div>
          </header>

          {/* White/Light Page Body */}
          <main className="flex-1 min-w-0 max-w-full overflow-x-hidden p-4 sm:p-8 bg-[#f8fafc] print:p-0 print:bg-white print:overflow-visible">{children}</main>

          {/* White Footer */}
          <footer className="border-t border-slate-200 bg-white py-4 px-8 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2 print:hidden">
            <span>Super Administrator Management Portal</span>
            <span className="font-mono text-[11px] text-slate-400">Laravel 11 REST API • MySQL Connected</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
