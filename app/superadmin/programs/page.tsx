'use client';

import { Suspense, useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  DollarSign,
  Edit2,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Layers,
  Plus,
  PlusCircle,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import CardPriorityModal from '@/components/CardPriorityModal';
import { DynamicCardIcon } from '@/components/DynamicCardIcon';
import {
  PageStatCardConfig,
  getStoredPageCards,
  saveStoredPageCards,
  resetStoredPageCards,
} from '@/lib/pageCardStorage';
import {
  ProgramRecord,
  fetchPrograms,
  deleteProgram,
} from '@/lib/programStorage';
import { CustomerRecord, fetchCustomers } from '@/lib/customerStorage';
import { Company } from '@/lib/companies';
import { getStoredCompanies, fetchCompaniesFromBackend } from '@/lib/companyStorage';
import { getCurrentUser, getMasterAdminUser } from '@/lib/auth';
import { useEmployeePanelAccess } from '@/lib/employeePanelAccess';
import ProgramCustomersContent from '@/components/ProgramCustomersContent';

export type ProgramsTabId = 'programs' | 'customers';

export interface ProgramsTabItem {
  id: ProgramsTabId;
  label: string;
  icon: any;
  badge?: string | number;
  description?: string;
}

const DEFAULT_PROGRAM_CARDS: PageStatCardConfig[] = [
  { id: 'total_programs', title: 'Total Program', icon: 'BookOpen', order_num: 1 },
  { id: 'active_programs', title: 'Total Active Program', icon: 'CheckCircle2', order_num: 2 },
  { id: 'inactive_programs', title: 'Total Inactive Program', icon: 'Clock', order_num: 3 },
  { id: 'active_program_customers', title: 'Total Active Customer', icon: 'Users', order_num: 4 },
  { id: 'inactive_program_customers', title: 'Total Inactive Customer', icon: 'UserX', order_num: 5 },
];

function ProgramsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const rootPath = pathname.startsWith('/masteradmin') ? '/masteradmin' : pathname.startsWith('/superadmin') ? '/superadmin' : pathname.startsWith('/employee') ? '/employee' : '';
  const access = useEmployeePanelAccess('programs', rootPath === '/employee');
  const tabParam = searchParams.get('tab');
  const statusParam = searchParams.get('status');
  const isOnlyListView = searchParams.get('view') === 'only_list';

  const [activeTab, setActiveTab] = useState<ProgramsTabId>(
    tabParam === 'customers' ? 'customers' : 'programs'
  );
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(statusParam || 'all');
  const [notification, setNotification] = useState<{ type: 'success' | 'info' | 'error'; message: string } | null>(null);

  // Sync tab and status with URL parameter
  useEffect(() => {
    if (tabParam === 'customers') {
      setActiveTab('customers');
    } else if (tabParam === 'programs') {
      setActiveTab('programs');
    }
    if (statusParam) {
      setStatusFilter(statusParam);
    }
  }, [tabParam, statusParam]);

  const handleTabChange = (tabId: ProgramsTabId) => {
    setActiveTab(tabId);
    if (isOnlyListView) {
      router.replace(`${rootPath}/programs?view=only_list&tab=${tabId}`, { scroll: false });
    } else if (tabId === 'customers') {
      router.replace(`${rootPath}/programs?tab=customers`, { scroll: false });
    } else {
      router.replace(`${rootPath}/programs`, { scroll: false });
    }
  };

  // Manage Cards Modal State
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [cards, setCards] = useState<PageStatCardConfig[]>(DEFAULT_PROGRAM_CARDS);

  // Delete modal state
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Load cards layout & migrate
  useEffect(() => {
    const stored = getStoredPageCards('programs_schemes_v4', DEFAULT_PROGRAM_CARDS);
    setCards(stored);

    const handleCardsUpdate = (e: any) => {
      setCards(e.detail || getStoredPageCards('programs_schemes_v4', DEFAULT_PROGRAM_CARDS));
    };
    window.addEventListener('superadmin_cards_update_programs_schemes_v4', handleCardsUpdate);
    return () => window.removeEventListener('superadmin_cards_update_programs_schemes_v4', handleCardsUpdate);
  }, []);

  const handleSaveCards = (updated: PageStatCardConfig[]) => {
    const saved = saveStoredPageCards('programs_schemes_v4', updated);
    setCards(saved);
    showToast('success', 'Cards priority and labels updated successfully.');
  };

  const handleResetCards = () => {
    const reset = resetStoredPageCards('programs_schemes_v4', DEFAULT_PROGRAM_CARDS);
    setCards(reset);
    showToast('info', 'Cards reset to default layout.');
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [progData, custData, compData] = await Promise.all([
        fetchPrograms(),
        fetchCustomers(),
        fetchCompaniesFromBackend().catch(() => getStoredCompanies()),
      ]);

      let finalCusts = custData || [];
      if (rootPath === '/masteradmin' || rootPath === '/employee') {
        const user = rootPath === '/employee' ? getCurrentUser() : getMasterAdminUser();
        const scope = Array.isArray(user?.assigned_companies) ? user!.assigned_companies : [];
        if (scope.length > 0 && !scope.includes('*')) {
          finalCusts = finalCusts.filter((c) =>
            Boolean(c.company_id && scope.some((sId) => sId.toLowerCase() === c.company_id?.toLowerCase()))
          );
        }
      }

      setPrograms(progData || []);
      setCustomers(finalCusts);
      setCompanies(compData || []);
    } catch (err) {
      console.error('Failed to load programs data:', err);
      showToast('error', 'Failed to load programs list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const showToast = (type: 'success' | 'info' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  // Customers enrolled in programs
  const programCustomers = useMemo(() => {
    const programIdsSet = new Set(programs.map((p) => String(p.id)));
    const companyProgramMap = new Map(companies.map((c) => [c.id, c.program_id ? String(c.program_id) : '']));

    return customers.filter((c) => {
      if (c.program_id && programIdsSet.has(String(c.program_id))) return true;
      if (c.company_id) {
        const pId = companyProgramMap.get(c.company_id);
        if (pId && programIdsSet.has(pId)) return true;
      }
      return false;
    });
  }, [programs, customers, companies]);

  // Metrics
  const metrics = useMemo(() => {
    const totalPrograms = programs.length;
    const activePrograms = programs.filter((p) => (p.status || 'active') === 'active').length;
    const inactivePrograms = programs.filter(
      (p) => p.status === 'inactive' || p.status === 'closed' || p.status === 'upcoming'
    ).length;

    const activeCustomers = programCustomers.filter((c) => c.status === 'active').length;
    const inactiveCustomers = programCustomers.filter((c) => c.status !== 'active').length;

    return {
      totalPrograms,
      activePrograms,
      inactivePrograms,
      activeCustomers,
      inactiveCustomers,
      enrolledWorkers: programCustomers.length,
    };
  }, [programs, programCustomers]);

  // Filtered Programs
  const filteredPrograms = useMemo(() => {
    return programs.filter((p) => {
      const matchesSearch =
        searchTerm === '' ||
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.year && String(p.year).toLowerCase().includes(searchTerm.toLowerCase()));

      const status = (p.status || 'active').toLowerCase();
      let matchesStatus = true;
      if (statusFilter === 'active') {
        matchesStatus = status === 'active';
      } else if (statusFilter === 'inactive') {
        matchesStatus = status === 'inactive' || status === 'closed' || status === 'upcoming';
      }

      return matchesSearch && matchesStatus;
    });
  }, [programs, searchTerm, statusFilter]);

  const programTabs: ProgramsTabItem[] = useMemo(() => [
    {
      id: 'programs',
      label: 'Programs List',
      icon: BookOpen,
      badge: programs.length > 0 ? `${programs.length}` : undefined,
      description: 'Recruitment & Deployment Schemes',
    },
    {
      id: 'customers',
      label: 'Program Customer',
      icon: Users,
      badge: metrics.enrolledWorkers > 0 ? `${metrics.enrolledWorkers}` : undefined,
      description: 'Foreign Worker Enrollments & Schemes',
    },
  ], [programs.length, metrics.enrolledWorkers]);

  const handleDelete = async (id: number) => {
    setIsDeleting(true);
    try {
      const ok = await deleteProgram(id);
      if (ok) {
        setPrograms((prev) => prev.filter((p) => p.id !== id));
        setDeleteConfirmId(null);
        showToast('success', 'Program deleted successfully.');
        window.dispatchEvent(new CustomEvent('superadmin_programs_updated'));
      } else {
        showToast('error', 'Failed to delete program.');
      }
    } catch {
      showToast('error', 'Error occurred while deleting program.');
    } finally {
      setIsDeleting(false);
    }
  };

  const getMetricValue = (cardId: string) => {
    switch (cardId) {
      case 'total_programs':
        return metrics.totalPrograms;
      case 'active_programs':
        return metrics.activePrograms;
      case 'inactive_programs':
        return metrics.inactivePrograms;
      case 'active_program_customers':
        return metrics.activeCustomers;
      case 'inactive_program_customers':
        return metrics.inactiveCustomers;
      case 'total_program_customers':
        return metrics.enrolledWorkers;
      default:
        return 0;
    }
  };

  // Card Single Click: filters the view right on this page
  const handleCardClick = (cardId: string) => {
    switch (cardId) {
      case 'total_programs':
        setActiveTab('programs');
        setStatusFilter('all');
        break;
      case 'active_programs':
        setActiveTab('programs');
        setStatusFilter('active');
        break;
      case 'inactive_programs':
        setActiveTab('programs');
        setStatusFilter('inactive');
        break;
      case 'active_program_customers':
        setActiveTab('customers');
        setStatusFilter('active');
        break;
      case 'inactive_program_customers':
        setActiveTab('customers');
        setStatusFilter('inactive');
        break;
      case 'total_program_customers':
        setActiveTab('customers');
        setStatusFilter('all');
        break;
    }
  };

  // Card Double Click: opens dedicated list view page where only that card's data is displayed (no cards)
  const handleCardDoubleClick = (cardId: string) => {
    switch (cardId) {
      case 'total_programs':
        router.push(`${rootPath}/programs?view=only_list&tab=programs&status=all`);
        break;
      case 'active_programs':
        router.push(`${rootPath}/programs?view=only_list&tab=programs&status=active`);
        break;
      case 'inactive_programs':
        router.push(`${rootPath}/programs?view=only_list&tab=programs&status=inactive`);
        break;
      case 'active_program_customers':
        router.push(`${rootPath}/programs?view=only_list&tab=customers&status=active`);
        break;
      case 'inactive_program_customers':
        router.push(`${rootPath}/programs?view=only_list&tab=customers&status=inactive`);
        break;
      case 'total_program_customers':
        router.push(`${rootPath}/programs?view=only_list&tab=customers&status=all`);
        break;
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Active
          </span>
        );
      case 'upcoming':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
            Upcoming
          </span>
        );
      case 'closed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Closed
          </span>
        );
      case 'inactive':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            Inactive
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : notification.type === 'error'
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-blue-50 text-blue-800 border-blue-200'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 size={16} className="text-emerald-600" />
          ) : (
            <AlertCircle size={16} />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TOP HEADER */}
      {/* ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            Program Management
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap sm:flex-nowrap">
          {isOnlyListView && (
            <button
              type="button"
              onClick={() => router.push(`${rootPath}/programs`)}
              className="inline-flex items-center justify-center gap-2 h-10 px-3.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-all shadow-2xs whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft size={14} className="shrink-0" />
              <span>Back to Programs Overview</span>
            </button>
          )}

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 h-10 px-3.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-all shadow-2xs whitespace-nowrap cursor-pointer"
          >
            <RefreshCw size={14} className={`text-slate-500 shrink-0 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCardModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 h-10 px-3.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-all shadow-2xs whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal size={14} className="text-slate-500 shrink-0" />
            <span>Manage Cards</span>
          </button>

          {access.create && (
          <Link
            href={`${rootPath}/programs/create`}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-xl transition-all shadow-sm hover:shadow whitespace-nowrap cursor-pointer"
          >
            <Plus size={15} className="shrink-0" />
            <span>Create Program</span>
          </Link>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4 CARDS PER ROW (SHOWN ON MAIN OVERVIEW, HIDDEN ON DEDICATED ONLY-LIST VIEW) */}
      {/* ========================================================================= */}
      {!isOnlyListView && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-in fade-in duration-200">
          {cards.map((card) => {
            const isFilterActive =
              (card.id === 'total_programs' && activeTab === 'programs' && statusFilter === 'all') ||
              (card.id === 'active_programs' && activeTab === 'programs' && statusFilter === 'active') ||
              (card.id === 'inactive_programs' && activeTab === 'programs' && statusFilter === 'inactive') ||
              (card.id === 'active_program_customers' && activeTab === 'customers' && statusFilter === 'active') ||
              (card.id === 'inactive_program_customers' && activeTab === 'customers' && statusFilter === 'inactive') ||
              (card.id === 'total_program_customers' && activeTab === 'customers');

            return (
              <div
                key={card.id}
                onClick={() => handleCardClick(card.id)}
                onDoubleClick={() => handleCardDoubleClick(card.id)}
                title="Single click to filter • Double click to view full list page"
                className={`admin-stat-card rounded-2xl border p-4 shadow-xs transition-all duration-200 flex flex-col justify-between cursor-pointer select-none group ${
                  isFilterActive
                    ? 'bg-blue-50/40 border-indigo-400 ring-2 ring-indigo-500/20 shadow-sm'
                    : 'bg-white border-slate-200/90 hover:border-indigo-400 hover:shadow-md'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider truncate pr-1">
                    {card.title}
                  </span>
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      card.id === 'active_programs'
                        ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                        : card.id === 'inactive_programs'
                        ? 'bg-rose-50 text-rose-600 border border-rose-100'
                        : card.id === 'inactive_program_customers'
                        ? 'bg-amber-50 text-amber-600 border border-amber-100'
                        : card.id === 'active_program_customers' || card.id === 'total_program_customers'
                        ? 'bg-blue-50 text-blue-600 border border-blue-100'
                        : 'bg-indigo-50 text-indigo-600 border border-indigo-100'
                    }`}
                  >
                    <DynamicCardIcon icon={card.icon} size={16} />
                  </div>
                </div>

                <div className="mt-3">
                  <div className="text-2xl font-black text-slate-900 tracking-tight">
                    {getMetricValue(card.id)}
                  </div>
                  <div className="flex items-center justify-end mt-1 text-[10px]">
                    <span className="text-indigo-600 font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                      Double click ↗
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TOP TAB SYSTEM: Programs List vs Program Customer */}
      {/* ========================================================================= */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-2 sm:p-2.5 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none py-0.5">
          {programTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                id={`program-tab-${tab.id}`}
                onClick={() => handleTabChange(tab.id)}
                className={`group inline-flex items-center gap-2 sm:gap-2.5 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-gradient-to-r from-[#072a6b] via-[#093a8e] to-[#0c4da2] text-white border-transparent shadow-sm shadow-blue-900/15'
                    : 'bg-slate-50/80 hover:bg-slate-100 text-slate-600 hover:text-slate-900 border-slate-200/90 hover:border-slate-300'
                }`}
              >
                <Icon
                  size={16}
                  className={`shrink-0 transition-colors ${
                    isActive ? 'text-white' : 'text-slate-500 group-hover:text-slate-700'
                  }`}
                />
                <span className="whitespace-nowrap">{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full transition-colors ${
                      isActive
                        ? 'bg-white/20 text-white border border-white/20'
                        : 'bg-blue-50 text-[#0b4da2] border border-blue-200/70'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: PROGRAMS LIST VIEW */}
      {/* ========================================================================= */}
      {activeTab === 'programs' && (
        <div className="space-y-6 animate-in fade-in duration-200">

          {/* Filter Tabs Above Table */}
          <div className="flex items-center gap-2 flex-wrap bg-white p-2.5 rounded-2xl border border-slate-200/90 shadow-2xs">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                statusFilter === 'all'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              All Programs ({metrics.totalPrograms})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                statusFilter === 'active'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              Active Programs ({metrics.activePrograms})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('inactive')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                statusFilter === 'inactive'
                  ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              Inactive Programs ({metrics.inactivePrograms})
            </button>
          </div>

          {/* Search Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by program name or year..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-10 pl-10 pr-9 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-400 font-medium"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <button
              onClick={loadData}
              title="Refresh List"
              className="h-10 w-10 flex items-center justify-center text-slate-600 hover:text-indigo-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-all cursor-pointer shrink-0"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          {/* Program Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center">
                <RefreshCw size={28} className="animate-spin text-indigo-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-700">Loading programs directory...</p>
                <p className="text-xs text-slate-400 mt-1">Fetching programs and customer statistics</p>
              </div>
            ) : filteredPrograms.length === 0 ? (
              <div className="p-16 text-center max-w-md mx-auto">
                <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-indigo-100">
                  <BookOpen size={26} />
                </div>
                <h3 className="text-base font-bold text-slate-800">No Programs Found</h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  {searchTerm || statusFilter !== 'all'
                    ? 'No programs match the specified filter criteria. Try adjusting search or status filter.'
                    : 'Get started by creating your first workforce recruitment and deployment program.'}
                </p>
                {access.create && (
                <div className="mt-5">
                  <Link
                    href={`${rootPath}/programs/create`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-all shadow-sm"
                  >
                    <Plus size={14} />
                    Create New Program
                  </Link>
                </div>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      <th className="py-3.5 px-4">Program Name</th>
                      <th className="py-3.5 px-4">Year</th>
                      <th className="py-3.5 px-4">Enrolled Workers</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredPrograms.map((program) => {
                      const count = programCustomers.filter((c) => String(c.program_id) === String(program.id)).length;
                      return (
                        <tr
                          key={program.id}
                          className="hover:bg-slate-50/70 transition-colors group"
                        >
                          {/* Program Name */}
                          <td className="py-4 px-4 align-middle">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                                {program.name}
                              </span>
                            </div>
                          </td>

                          {/* Year */}
                          <td className="py-4 px-4 align-middle">
                            {program.year ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                {program.year}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-normal">-</span>
                            )}
                          </td>

                          {/* Enrolled Workers */}
                          <td className="py-4 px-4 align-middle whitespace-nowrap">
                            <Link
                              href={`${rootPath}/programs/customers?program_id=${program.id}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/60 transition-colors"
                              title="View workers assigned to this program"
                            >
                              <Users size={12} className="shrink-0" />
                              <span>{count > 0 ? count : (program.customers_count ?? 0)} Workers</span>
                              <ExternalLink size={10} className="opacity-60 shrink-0" />
                            </Link>
                          </td>

                          {/* Status */}
                          <td className="py-4 px-4 align-middle whitespace-nowrap">
                            {statusBadge(program.status)}
                          </td>

                          {/* Actions */}
                          <td className="py-4 px-4 align-middle text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              <Link
                                href={`${rootPath}/programs/customers?program_id=${program.id}`}
                                title="View Program Customers"
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                              >
                                <Eye size={15} />
                              </Link>

                              {access.edit && (
                              <Link
                                href={`${rootPath}/programs/edit?id=${program.id}`}
                                title="Edit Program"
                                className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              >
                                <Edit2 size={15} />
                              </Link>
                              )}

                              {access.delete && (
                              <button
                                onClick={() => setDeleteConfirmId(program.id)}
                                title="Delete Program"
                                className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer border-0 bg-transparent"
                              >
                                <Trash2 size={15} />
                              </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Delete Confirmation Modal */}
          {deleteConfirmId !== null && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
                <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
                  <Trash2 size={24} />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Delete Program?</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Are you sure you want to delete this recruitment program? Assigned customers will not be deleted, but their program association will be cleared.
                </p>

                <div className="mt-6 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmId(null)}
                    disabled={isDeleting}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(deleteConfirmId)}
                    disabled={isDeleting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-all shadow-sm"
                  >
                    {isDeleting ? <RefreshCw size={13} className="animate-spin" /> : <Trash2 size={13} />}
                    Confirm Delete
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: PROGRAM CUSTOMERS VIEW */}
      {/* ========================================================================= */}
      {activeTab === 'customers' && (
        <div className="animate-in fade-in duration-200">
          <Suspense
            fallback={
              <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 max-w-7xl mx-auto">
                <RefreshCw size={24} className="animate-spin text-indigo-600 mx-auto mb-3" />
                <p className="text-xs font-semibold text-slate-600">Loading program customers...</p>
              </div>
            }
          >
            <ProgramCustomersContent onSwitchToProgramsTab={() => handleTabChange('programs')} />
          </Suspense>
        </div>
      )}

      {/* Card Priority Customization Modal */}
      <CardPriorityModal
        isOpen={isCardModalOpen}
        onClose={() => setIsCardModalOpen(false)}
        cards={cards}
        onSave={handleSaveCards}
        onReset={handleResetCards}
        pageTitle="Program Schemes Cards"
      />
    </div>
  );
}

export default function SuperAdminProgramsListPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 max-w-7xl mx-auto">
          <RefreshCw size={24} className="animate-spin text-indigo-600 mx-auto mb-3" />
          <p className="text-xs font-semibold text-slate-600">Loading programs...</p>
        </div>
      }
    >
      <ProgramsPageContent />
    </Suspense>
  );
}
