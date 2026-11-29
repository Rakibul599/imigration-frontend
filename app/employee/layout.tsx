'use client';

import { useEffect, useState, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Award,
  Building2,
  Calendar,
  Camera,
  ChevronDown,
  ChevronRight,
  Clock,
  DollarSign,
  ExternalLink,
  FileCheck,
  FileSpreadsheet,
  FileText,
  Globe2,
  KeyRound,
  LayoutDashboard,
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
  Wallet,
  X,
} from 'lucide-react';
import {
  getStoredCompanies,
} from '@/lib/companyStorage';
import { getCurrentUser, logoutUser, AuthUser } from '@/lib/auth';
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

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [companyMenuOpen, setCompanyMenuOpen] = useState(true);
  const [customerMenuOpen, setCustomerMenuOpen] = useState(true);
  const [attendanceMenuOpen, setAttendanceMenuOpen] = useState(true);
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

  // Auto-expand menus when navigating
  useEffect(() => {
    if (pathname.startsWith('/employee/companies')) {
      setCompanyMenuOpen(true);
    }
    if (pathname.startsWith('/employee/customers')) {
      setCustomerMenuOpen(true);
    }
    if (pathname.startsWith('/employee/attendance') || pathname === '/employee/wallet') {
      setAttendanceMenuOpen(true);
    }
  }, [pathname]);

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

  // Extract module permissions
  const perms = useMemo(() => {
    if (!currentUser) return null;
    return (
      currentUser.module_permissions || {
        companies: { view: true },
        customers: { view: true },
        services: { view: true },
        passwords: { view: false },
      }
    );
  }, [currentUser]);

  // Build organized sidebar navigation sections matching Master Admin layout
  const navSections = useMemo(() => {
    interface EmployeeNavChild {
      name: string;
      href: string;
      icon: any;
      badge?: string;
    }

    interface EmployeeNavItem {
      name: string;
      href?: string;
      icon: any;
      badge?: string;
      isGroup?: boolean;
      groupKey?: string;
      children?: EmployeeNavChild[];
    }

    const sections: Array<{
      title: string;
      items: EmployeeNavItem[];
    }> = [];

    // Section 1: Company, Employee & Worker Management (matching Master Admin structure)
    const companyItems: EmployeeNavItem[] = [];

    // 1. Companies Dashboard Group
    if (perms?.companies?.view !== false) {
      companyItems.push({
        name: 'Companies Dashboard',
        icon: LayoutDashboard,
        isGroup: true,
        groupKey: 'companies',
        badge: permittedCompanyCount > 0 ? `${permittedCompanyCount}` : undefined,
        children: [
          {
            name: 'Companies',
            href: '/employee/companies',
            icon: Building2,
            badge: permittedCompanyCount > 0 ? `${permittedCompanyCount}` : undefined,
          },
        ],
      });
    }

    // 2. Foreign Customer Management Group
    if (perms?.customers?.view !== false) {
      const customerChildren: EmployeeNavChild[] = [];

      // Foreign Customer Dashboard
      if (perms?.customers?.dashboard !== false) {
        customerChildren.push({
          name: 'Foreign Customer Dashboard',
          href: '/employee/customers/dashboard',
          icon: LayoutDashboard,
        });
      }

      // Create Customer (if create permitted)
      if (perms?.customers?.create !== false) {
        customerChildren.push({
          name: 'Create Customer',
          href: '/employee/customers/create',
          icon: PlusCircle,
        });
      }

      // Customer List
      customerChildren.push({
        name: 'Customer List',
        href: '/employee/customers',
        icon: Users,
        badge: customerCount > 0 ? `${customerCount}` : undefined,
      });

      if (perms?.customers?.target_amount !== false) {
        customerChildren.push({
          name: 'Customer Target Amount',
          href: '/employee/customers/target-amount',
          icon: Target,
        });
      }

      if (perms?.customers?.deposit_amount !== false) {
        customerChildren.push({
          name: 'Customer Deposit Amount',
          href: '/employee/customers/deposit-amount',
          icon: DollarSign,
        });
      }

      if (perms?.customers?.pending_amount !== false) {
        customerChildren.push({
          name: 'Customer Pending Amount',
          href: '/employee/customers/pending-amount',
          icon: Clock,
        });
      }

      if (perms?.customers?.company_cost !== false) {
        customerChildren.push({
          name: 'Customer Cost Amount',
          href: '/employee/customers/company-cost',
          icon: FileSpreadsheet,
        });
      }

      if (perms?.customers?.refund_amount !== false) {
        customerChildren.push({
          name: 'Customer Refund Amount',
          href: '/employee/customers/refund-amount',
          icon: RotateCcw,
        });
      }

      if (perms?.customers?.statement !== false) {
        customerChildren.push({
          name: 'Financial Statement',
          href: '/employee/customers/statement',
          icon: Receipt,
        });
      }

      if (perms?.customers?.active_customers !== false) {
        customerChildren.push({
          name: 'Active Customers',
          href: '/employee/customers/active',
          icon: UserCheck,
        });
      }

      if (perms?.customers?.inactive_customers !== false) {
        customerChildren.push({
          name: 'Inactive Customers',
          href: '/employee/customers/inactive',
          icon: UserMinus,
        });
      }

      if (perms?.customers?.runaway_customers !== false) {
        customerChildren.push({
          name: 'Runaway Customers',
          href: '/employee/customers/runaway',
          icon: UserX,
        });
      }

      if (perms?.customers?.blacklist_customers !== false) {
        customerChildren.push({
          name: 'Blacklist Customers',
          href: '/employee/customers/blacklist',
          icon: ShieldAlert,
        });
      }

      if (perms?.customers?.future_customers !== false) {
        customerChildren.push({
          name: 'Future Customers',
          href: '/employee/customers/future',
          icon: Sparkles,
        });
      }

      if (perms?.customers?.panel !== false) {
        customerChildren.push({
          name: 'Customer Dynamic Panel',
          href: '/employee/customers/panel',
          icon: Globe2,
        });
      }

      companyItems.push({
        name: 'Foreign Customer Management',
        icon: Users,
        isGroup: true,
        groupKey: 'customers',
        badge: customerCount > 0 ? `${customerCount}` : undefined,
        children: customerChildren,
      });
    }

    // 3. Service Cards & Portal
    if (perms?.services?.view !== false) {
      companyItems.push({
        name: 'Service Cards',
        href: '/employee/services',
        icon: Sparkles,
      });
    }

    companyItems.push({
      name: 'Services Portal',
      href: '/companies',
      icon: ExternalLink,
      badge: 'Preview',
    });

    if (companyItems.length > 0) {
      sections.push({
        title: 'Company  employe and worker management',
        items: companyItems,
      });
    }

    // Section 2: Attendance Management (matching Master Admin structure)
    sections.push({
      title: 'Attendance Management',
      items: [
        {
          name: 'Attendance Management',
          icon: Clock,
          isGroup: true,
          groupKey: 'attendance',
          children: [
            {
              name: 'Face & Attendance',
              href: '/employee/attendance',
              icon: Camera,
              badge: 'AI Bio',
            },
            {
              name: 'Apply Leave',
              href: '/employee/attendance/apply-leave',
              icon: Calendar,
            },
            {
              name: 'Apply Holiday',
              href: '/employee/attendance/apply-holiday',
              icon: Award,
            },
            {
              name: 'Resignation Notice',
              href: '/employee/attendance/apply-resignation',
              icon: FileText,
            },
            {
              name: 'My Documents & Logs',
              href: '/employee/attendance/details',
              icon: FileCheck,
            },
            {
              name: 'My Wallet',
              href: '/employee/wallet',
              icon: Wallet,
              badge: 'Pay',
            },
          ],
        },
      ],
    });

    // Section 3: Settings
    sections.push({
      title: 'Settings',
      items: [
        {
          name: 'Change Password',
          href: '/employee/change-password',
          icon: KeyRound,
          badge: 'Account',
        },
      ],
    });

    return sections;
  }, [perms, permittedCompanyCount, customerCount]);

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

  const isGroupOpen = (groupKey?: string) => {
    if (groupKey === 'companies') return companyMenuOpen;
    if (groupKey === 'attendance') return attendanceMenuOpen;
    return customerMenuOpen;
  };

  const toggleGroup = (groupKey?: string) => {
    if (!sidebarOpen) setSidebarOpen(true);
    if (groupKey === 'companies') setCompanyMenuOpen(!companyMenuOpen);
    else if (groupKey === 'attendance') setAttendanceMenuOpen(!attendanceMenuOpen);
    else setCustomerMenuOpen(!customerMenuOpen);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col font-sans overflow-x-hidden">
      {/* Top Strip matching official frontend */}
      <div className="top-strip z-50">
        <span>Employee Operational Portal • Foreign Workers &amp; Employer Desk</span>
        <div className="flex items-center gap-4">
          <span className="hidden sm:inline">Clearance: {currentUser?.employee_code || 'EMP'}</span>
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
          className={`hidden md:flex flex-col border-r transition-all duration-300 z-30 shrink-0 sticky top-0 h-[calc(100vh-36px)] ${
            sidebarOpen ? 'w-64' : 'w-20'
          }`}
        >
          {/* Sidebar Header */}
          <div
            style={{
              borderBottomColor: sidebarBorder,
            }}
            className="h-16 border-b flex items-center justify-between px-4"
          >
            <Link
              href="/employee"
              className="flex items-center gap-3 no-underline text-inherit overflow-hidden"
            >
              <div className="w-10 h-10 rounded-xl bg-[#0b4da2] text-white flex items-center justify-center shrink-0 shadow-sm">
                <Users size={20} className="text-yellow-400" />
              </div>
              {sidebarOpen && (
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
              )}
            </Link>

            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              style={{ color: sidebarText }}
              className="hidden lg:flex p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer bg-transparent border-0 transition-colors opacity-70 hover:opacity-100"
              title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            >
              {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </button>
          </div>

          {/* User Profile Card */}
          {sidebarOpen && currentUser && (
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
                          (child.href === '/employee/companies' && pathname.startsWith('/employee/companies')) ||
                          (child.href.includes('/customers/') && pathname.includes('/customers/')) ||
                          pathname.startsWith(child.href)
                      );
                      const groupOpen = isGroupOpen(link.groupKey);

                      return (
                        <div key={link.name} className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() => toggleGroup(link.groupKey)}
                            style={{
                              color: isChildActive
                                ? sidebarActiveText
                                : isDarkSidebar
                                ? 'rgba(255,255,255,0.85)'
                                : sidebarText,
                              backgroundColor: isChildActive
                                ? isDarkSidebar
                                  ? 'rgba(255,255,255,0.08)'
                                  : sidebarActiveBg
                                : 'transparent',
                            }}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border-0 ${
                              !isChildActive ? 'hover:bg-black/5 dark:hover:bg-white/5' : ''
                            }`}
                            title={!sidebarOpen ? link.name : undefined}
                          >
                            <Icon size={17} className="shrink-0" />
                            {sidebarOpen && (
                              <>
                                <span className="flex-1 text-left truncate">{link.name}</span>
                                <div className="flex items-center gap-1.5 shrink-0 ml-1">
                                  {link.badge && (
                                    <span
                                      style={{
                                        backgroundColor: sidebarActiveBg,
                                        color: sidebarActiveText,
                                      }}
                                      className="text-[10px] font-bold px-1.5 py-0.5 rounded-md"
                                    >
                                      {link.badge}
                                    </span>
                                  )}
                                  <ChevronDown
                                    size={14}
                                    className={`transition-transform duration-200 ${
                                      groupOpen ? 'rotate-0' : '-rotate-90'
                                    }`}
                                  />
                                </div>
                              </>
                            )}
                          </button>

                          {/* Submenu links */}
                          {sidebarOpen && groupOpen && (
                            <div
                              style={{ borderColor: sidebarBorder }}
                              className="pl-4 pr-1 py-1 space-y-0.5 ml-3 border-l"
                            >
                              {link.children?.map((child) => {
                                const ChildIcon = child.icon;
                                const isChildItemActive =
                                  pathname === child.href ||
                                  (child.href === '/employee/customers' &&
                                    (pathname === '/employee/customers' ||
                                      pathname.startsWith('/employee/customers/edit') ||
                                      pathname.startsWith('/employee/customers/view'))) ||
                                  (child.href !== '/employee/customers' &&
                                    child.href !== '/employee/companies' &&
                                    pathname.startsWith(child.href));

                                return (
                                  <Link
                                    key={child.href}
                                    href={child.href}
                                    style={{
                                      backgroundColor: isChildItemActive ? sidebarActiveBg : 'transparent',
                                      color: isChildItemActive
                                        ? sidebarActiveText
                                        : isDarkSidebar
                                        ? 'rgba(255,255,255,0.75)'
                                        : sidebarText,
                                      fontWeight: isChildItemActive ? 700 : 500,
                                    }}
                                    className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs transition-colors no-underline ${
                                      !isChildItemActive ? 'hover:bg-black/5 dark:hover:bg-white/5' : ''
                                    }`}
                                  >
                                    <ChildIcon size={14} className="shrink-0" />
                                    <span className="truncate flex-1">{child.name}</span>
                                    {child.badge && (
                                      <span
                                        style={{
                                          backgroundColor: isChildItemActive
                                            ? 'rgba(255,255,255,0.2)'
                                            : sidebarActiveBg,
                                          color: isChildItemActive ? sidebarActiveText : sidebarActiveText,
                                        }}
                                        className="text-[9px] font-bold px-1.5 py-0.2 rounded"
                                      >
                                        {child.badge}
                                      </span>
                                    )}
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
                      (link.href && link.href !== '/employee' && pathname.startsWith(link.href));

                    return (
                      <Link
                        key={link.name}
                        href={link.href || '#'}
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
                        title={!sidebarOpen ? link.name : undefined}
                      >
                        <Icon size={17} className="shrink-0" />
                        {sidebarOpen && (
                          <div className="flex-1 flex items-center justify-between truncate">
                            <span className="truncate">{link.name}</span>
                            {link.badge && (
                              <span
                                style={{
                                  backgroundColor: isActive ? 'rgba(255,255,255,0.2)' : sidebarActiveBg,
                                  color: isActive ? sidebarActiveText : sidebarActiveText,
                                }}
                                className="text-[10px] font-bold px-1.5 py-0.5 rounded-md"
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
          </div>

          {/* Sidebar Footer */}
          <div
            style={{ borderTopColor: sidebarBorder }}
            className="p-3 border-t"
          >
            <button
              onClick={handleLogout}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors border-0 bg-transparent cursor-pointer ${
                !sidebarOpen && 'justify-center'
              }`}
              title="Sign Out"
            >
              <LogOut size={16} className="shrink-0" />
              {sidebarOpen && <span>Sign Out</span>}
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
            <Link href="/employee" className="flex items-center gap-2.5 no-underline">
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

                    if (item.isGroup) {
                      return (
                        <div key={item.name} className="space-y-1">
                          <button
                            type="button"
                            onClick={() => toggleGroup(item.groupKey)}
                            style={{
                              color: isDarkSidebar ? '#ffffff' : sidebarText,
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold uppercase tracking-wider bg-transparent border-0 cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <Icon size={15} />
                              <span>{item.name}</span>
                            </div>
                            <ChevronDown
                              size={14}
                              className={`transition-transform duration-200 ${
                                isGroupOpen(item.groupKey) ? 'rotate-0' : '-rotate-90'
                              }`}
                            />
                          </button>

                          {isGroupOpen(item.groupKey) && (
                            <div
                              style={{ borderColor: sidebarBorder }}
                              className="pl-3 space-y-1 border-l ml-3"
                            >
                              {item.children?.map((child) => {
                                const ChildIcon = child.icon;
                                const isChildItemActive = pathname === child.href;

                                return (
                                  <Link
                                    key={child.href}
                                    href={child.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    style={{
                                      backgroundColor: isChildItemActive ? sidebarActiveBg : 'transparent',
                                      color: isChildItemActive ? sidebarActiveText : sidebarText,
                                    }}
                                    className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-bold no-underline"
                                  >
                                    <div className="flex items-center gap-2">
                                      <ChildIcon size={14} />
                                      <span>{child.name}</span>
                                    </div>
                                    {child.badge && (
                                      <span
                                        style={{
                                          backgroundColor: sidebarActiveBg,
                                          color: sidebarActiveText,
                                        }}
                                        className="text-[9px] font-bold px-1.5 py-0.2 rounded"
                                      >
                                        {child.badge}
                                      </span>
                                    )}
                                  </Link>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    }

                    const isActive = pathname === item.href;

                    return (
                      <Link
                        key={item.name}
                        href={item.href || '#'}
                        onClick={() => setMobileMenuOpen(false)}
                        style={{
                          backgroundColor: isActive ? sidebarActiveBg : 'transparent',
                          color: isActive ? sidebarActiveText : sidebarText,
                        }}
                        className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold no-underline"
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon size={16} />
                          <span>{item.name}</span>
                        </div>
                        {item.badge && (
                          <span
                            style={{
                              backgroundColor: sidebarActiveBg,
                              color: sidebarActiveText,
                            }}
                            className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                          >
                            {item.badge}
                          </span>
                        )}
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
              <Link href="/employee" className="hover:text-blue-600 transition-colors no-underline text-slate-500 font-medium">
                Employee Panel
              </Link>
              <ChevronRight size={13} className="text-slate-400" />
              <span className="font-bold text-slate-800 capitalize">
                {pathname === '/employee'
                  ? 'Dashboard Overview'
                  : pathname.split('/').pop()?.replace(/-/g, ' ')}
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
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
