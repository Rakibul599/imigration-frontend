'use client';

import { Suspense, useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Edit2,
  Eye,
  FileText,
  Layers,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  WorkingSector,
  fetchAllWorkingSectors,
  createWorkingSector,
  updateWorkingSector,
  deleteWorkingSector,
  fetchCustomers,
  CustomerRecord,
} from '@/lib/customerStorage';
import { fetchCompaniesFromBackend, getStoredCompanies } from '@/lib/companyStorage';
import { getCurrentUser, getMasterAdminUser } from '@/lib/auth';
import { useEmployeePanelAccess } from '@/lib/employeePanelAccess';
import CardPriorityModal from '@/components/CardPriorityModal';
import { DynamicCardIcon } from '@/components/DynamicCardIcon';
import {
  PageStatCardConfig,
  getStoredPageCards,
  saveStoredPageCards,
  resetStoredPageCards,
} from '@/lib/pageCardStorage';

const DEFAULT_SECTOR_CARDS: PageStatCardConfig[] = [
  { id: 'total_sectors', title: 'Total Sector', icon: 'Layers', order_num: 1 },
  { id: 'active_sectors', title: 'Total Active Sector', icon: 'CheckCircle2', order_num: 2 },
  { id: 'inactive_sectors', title: 'Total Inactive Sector', icon: 'Clock', order_num: 3 },
  { id: 'active_sector_customers', title: 'Total Active Customer', icon: 'Users', order_num: 4 },
  { id: 'inactive_sector_customers', title: 'Total Inactive Customer', icon: 'UserX', order_num: 5 },
];

function CompanySectorsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname() || '';
  const rootPath = pathname.startsWith('/masteradmin') ? '/masteradmin' : pathname.startsWith('/superadmin') ? '/superadmin' : pathname.startsWith('/employee') ? '/employee' : '';
  const access = useEmployeePanelAccess('sectors', rootPath === '/employee');

  const statusParam = searchParams.get('status');
  const tabParam = searchParams.get('tab');
  const isOnlyListView = searchParams.get('view') === 'only_list';

  const [activeTab, setActiveTab] = useState<'sectors' | 'customers'>(
    tabParam === 'customers' ? 'customers' : 'sectors'
  );

  const [sectors, setSectors] = useState<WorkingSector[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Sector filtering
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>((statusParam as any) || 'all');

  // Customer filtering
  const [customerSearchTerm, setCustomerSearchTerm] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Cards layout configuration
  const [cards, setCards] = useState<PageStatCardConfig[]>(DEFAULT_SECTOR_CARDS);
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);

  // Modal States
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingSector, setEditingSector] = useState<WorkingSector | null>(null);

  // Form State (Note: Description field is completely removed as requested)
  const [formName, setFormName] = useState('');
  const [formStatus, setFormStatus] = useState<'active' | 'inactive'>('active');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Notification
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  // Sync with URL parameters
  useEffect(() => {
    if (tabParam === 'customers') {
      setActiveTab('customers');
    } else if (tabParam === 'sectors') {
      setActiveTab('sectors');
    }
    if (statusParam && (statusParam === 'all' || statusParam === 'active' || statusParam === 'inactive')) {
      setStatusFilter(statusParam as any);
    }
  }, [tabParam, statusParam]);

  // Load cards layout
  useEffect(() => {
    const stored = getStoredPageCards('sectors_cards_v4', DEFAULT_SECTOR_CARDS);
    setCards(stored);

    const handleCardsUpdate = (e: any) => {
      setCards(e.detail || getStoredPageCards('sectors_cards_v4', DEFAULT_SECTOR_CARDS));
    };
    window.addEventListener('superadmin_cards_update_sectors_cards_v4', handleCardsUpdate);
    return () => window.removeEventListener('superadmin_cards_update_sectors_cards_v4', handleCardsUpdate);
  }, []);

  const handleSaveCards = (updated: PageStatCardConfig[]) => {
    const saved = saveStoredPageCards('sectors_cards_v4', updated);
    setCards(saved);
    setNotification({
      type: 'success',
      message: 'Card priorities and labels updated successfully.',
    });
  };

  const handleResetCards = () => {
    const reset = resetStoredPageCards('sectors_cards_v4', DEFAULT_SECTOR_CARDS);
    setCards(reset);
    setNotification({
      type: 'info',
      message: 'Cards reset to default layout.',
    });
  };

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [sectorsData, comps, custs] = await Promise.all([
        fetchAllWorkingSectors(),
        fetchCompaniesFromBackend().catch(() => getStoredCompanies()),
        fetchCustomers().catch(() => []),
      ]);

      let finalCusts = custs || [];
      if (rootPath === '/masteradmin' || rootPath === '/employee') {
        const user = rootPath === '/employee' ? getCurrentUser() : getMasterAdminUser();
        const scope = Array.isArray(user?.assigned_companies) ? user!.assigned_companies : [];
        if (scope.length > 0 && !scope.includes('*')) {
          finalCusts = finalCusts.filter((c) =>
            Boolean(c.company_id && scope.some((sId) => sId.toLowerCase() === c.company_id?.toLowerCase()))
          );
        }
      }

      setSectors(sectorsData);
      setCompanies(comps || []);
      setCustomers(finalCusts);
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to load company sectors',
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const handleUpdate = () => {
      loadData();
    };
    window.addEventListener('working_sectors_updated', handleUpdate);
    return () => {
      window.removeEventListener('working_sectors_updated', handleUpdate);
    };
  }, []);

  // Filtered Sectors
  const filteredSectors = useMemo(() => {
    return sectors.filter((s) => {
      const status = s.status || 'active';
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesName = s.name.toLowerCase().includes(q);
        if (!matchesName) return false;
      }
      return true;
    });
  }, [sectors, statusFilter, searchTerm]);

  // Sector company counts
  const sectorCompanyCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    companies.forEach((comp) => {
      const secStr = comp.sector || '';
      const secArr = comp.sectors && Array.isArray(comp.sectors) ? comp.sectors : [];
      const allSecs = new Set([secStr, ...secArr].filter(Boolean));
      allSecs.forEach((secName) => {
        counts[secName] = (counts[secName] || 0) + 1;
      });
    });
    return counts;
  }, [companies]);

  // Sector Customers: customers belonging to these sectors
  const sectorCustomers = useMemo(() => {
    const sectorNamesLower = new Set(sectors.map((s) => s.name.toLowerCase()));
    const companySectorsMap = new Map<string, string[]>();
    companies.forEach((comp) => {
      const secStr = comp.sector || '';
      const secArr = comp.sectors && Array.isArray(comp.sectors) ? comp.sectors : [];
      const allSecs = [secStr, ...secArr].filter(Boolean).map((s: string) => s.toLowerCase());
      companySectorsMap.set(String(comp.id), allSecs);
    });

    return customers.filter((c) => {
      const custSec = (c.working_sector || (c as any).sector || '').toLowerCase();
      if (custSec && sectorNamesLower.has(custSec)) return true;
      if (c.company_id) {
        const compSecs = companySectorsMap.get(String(c.company_id));
        if (compSecs && compSecs.some((cs) => sectorNamesLower.has(cs))) {
          return true;
        }
      }
      return false;
    });
  }, [sectors, companies, customers]);

  // Filtered Sector Customers for Customer Tab
  const filteredSectorCustomers = useMemo(() => {
    return sectorCustomers.filter((cust) => {
      const status = (cust.status || 'active').toLowerCase();
      if (customerStatusFilter !== 'all' && status !== customerStatusFilter) return false;
      if (customerSearchTerm.trim()) {
        const q = customerSearchTerm.toLowerCase();
        const matchName = (cust.full_name || (cust as any).name || '').toLowerCase().includes(q);
        const matchPassport = (cust.passport_no || (cust as any).passport || '').toLowerCase().includes(q);
        const matchCode = ((cust as any).customer_code || '').toLowerCase().includes(q);
        const matchComp = ((cust as any).company_name || cust.company_id || '').toLowerCase().includes(q);
        const matchPhone = (cust.phone || '').toLowerCase().includes(q);
        const matchSec = (cust.working_sector || (cust as any).sector || '').toLowerCase().includes(q);
        if (!matchName && !matchPassport && !matchCode && !matchComp && !matchPhone && !matchSec) return false;
      }
      return true;
    });
  }, [sectorCustomers, customerStatusFilter, customerSearchTerm]);

  // Counts
  const totalSectorsCount = sectors.length;
  const activeSectorsCount = sectors.filter((s) => (s.status || 'active') === 'active').length;
  const inactiveSectorsCount = sectors.filter((s) => s.status === 'inactive').length;
  const totalCustomersCount = sectorCustomers.length;
  const activeCustomersCount = sectorCustomers.filter((c) => (c.status || '').toLowerCase() === 'active').length;
  const inactiveCustomersCount = sectorCustomers.filter((c) => (c.status || '').toLowerCase() !== 'active').length;

  const getMetricValue = (cardId: string) => {
    switch (cardId) {
      case 'total_sectors':
        return totalSectorsCount;
      case 'active_sectors':
        return activeSectorsCount;
      case 'inactive_sectors':
        return inactiveSectorsCount;
      case 'active_sector_customers':
        return activeCustomersCount;
      case 'inactive_sector_customers':
        return inactiveCustomersCount;
      case 'total_sector_customers':
        return totalCustomersCount;
      default:
        return 0;
    }
  };

  // Card Click: filters the view right on this page
  const handleCardClick = (cardId: string) => {
    switch (cardId) {
      case 'total_sectors':
        setActiveTab('sectors');
        setStatusFilter('all');
        break;
      case 'active_sectors':
        setActiveTab('sectors');
        setStatusFilter('active');
        break;
      case 'inactive_sectors':
        setActiveTab('sectors');
        setStatusFilter('inactive');
        break;
      case 'active_sector_customers':
        setActiveTab('customers');
        setCustomerStatusFilter('active');
        break;
      case 'inactive_sector_customers':
        setActiveTab('customers');
        setCustomerStatusFilter('inactive');
        break;
      case 'total_sector_customers':
        setActiveTab('customers');
        setCustomerStatusFilter('all');
        break;
    }
  };

  // Card Double Click: opens dedicated list view page where only that card's data is displayed (no cards)
  const handleCardDoubleClick = (cardId: string) => {
    switch (cardId) {
      case 'total_sectors':
        router.push(`${rootPath}/companies/sectors?view=only_list&tab=sectors&status=all`);
        break;
      case 'active_sectors':
        router.push(`${rootPath}/companies/sectors?view=only_list&tab=sectors&status=active`);
        break;
      case 'inactive_sectors':
        router.push(`${rootPath}/companies/sectors?view=only_list&tab=sectors&status=inactive`);
        break;
      case 'active_sector_customers':
        router.push(`${rootPath}/companies/sectors?view=only_list&tab=customers&status=active`);
        break;
      case 'inactive_sector_customers':
        router.push(`${rootPath}/companies/sectors?view=only_list&tab=customers&status=inactive`);
        break;
      case 'total_sector_customers':
        router.push(`${rootPath}/companies/sectors?view=only_list&tab=customers&status=all`);
        break;
    }
  };

  const handleOpenCreate = () => {
    setFormName('');
    setFormStatus('active');
    setFormError(null);
    setIsCreateOpen(true);
  };

  const handleOpenEdit = (sector: WorkingSector) => {
    setEditingSector(sector);
    setFormName(sector.name);
    setFormStatus((sector.status as any) || 'active');
    setFormError(null);
  };

  const handleSaveSector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError('Sector name is required.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      if (editingSector) {
        await updateWorkingSector(editingSector.id, {
          name: formName.trim(),
          status: formStatus,
        });
        setNotification({
          type: 'success',
          message: `Sector "${formName.trim()}" updated successfully!`,
        });
        setEditingSector(null);
      } else {
        await createWorkingSector(
          formName.trim(),
          undefined,
          formStatus
        );
        setNotification({
          type: 'success',
          message: `Sector "${formName.trim()}" created successfully!`,
        });
        setIsCreateOpen(false);
      }
      loadData();
    } catch (err: any) {
      setFormError(err.message || 'Operation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (sector: WorkingSector) => {
    const currentStatus = sector.status || 'active';
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
    try {
      await updateWorkingSector(sector.id, {
        name: sector.name,
        status: newStatus,
      });
      setNotification({
        type: 'info',
        message: `Sector "${sector.name}" marked as ${newStatus}.`,
      });
      loadData();
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to update status',
      });
    }
  };

  const handleDeleteSector = async (sector: WorkingSector) => {
    const count = sectorCompanyCounts[sector.name] || 0;
    const confirmMsg =
      count > 0
        ? `Warning: "${sector.name}" is assigned to ${count} company/companies. Are you sure you want to delete it?`
        : `Are you sure you want to delete sector "${sector.name}"?`;

    if (!confirm(confirmMsg)) return;

    try {
      await deleteWorkingSector(sector.id);
      setNotification({
        type: 'info',
        message: `Sector "${sector.name}" deleted successfully.`,
      });
      loadData();
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Failed to delete sector',
      });
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1600px] mx-auto min-h-screen">
      {/* Top Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Link href={`${rootPath}/companies`} className="hover:text-[#0b4da2] no-underline">
              Company Management
            </Link>
            <span>/</span>
            <span className="text-slate-800 font-semibold">Company Sectors</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Layers className="text-[#0b4da2]" size={24} />
            <span>Company Sectors Management</span>
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap sm:flex-nowrap">
          {isOnlyListView && (
            <button
              type="button"
              onClick={() => router.push(`${rootPath}/companies/sectors`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#0b4da2] text-xs font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Back to Sectors Overview</span>
            </button>
          )}

          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCardModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <SlidersHorizontal size={14} />
            <span>Manage Cards</span>
          </button>
          {access.create && (
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0b4da2] hover:bg-[#083877] text-white text-xs font-bold shadow-sm hover:shadow transition-all cursor-pointer border-0"
          >
            <Plus size={15} />
            <span>Add New Sector</span>
          </button>
          )}
        </div>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div
          className={`p-4 rounded-xl text-xs font-medium flex items-center justify-between border ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : notification.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-blue-50 border-blue-200 text-blue-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.type === 'success' ? (
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={16} className="shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-slate-400 hover:text-slate-600 bg-transparent border-0 cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4 CARDS PER ROW (SHOWN ON MAIN OVERVIEW, HIDDEN ON DEDICATED ONLY-LIST VIEW) */}
      {/* ========================================================================= */}
      {!isOnlyListView && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-in fade-in duration-200">
          {cards.map((card) => {
            const isFilterActive =
              (card.id === 'total_sectors' && activeTab === 'sectors' && statusFilter === 'all') ||
              (card.id === 'active_sectors' && activeTab === 'sectors' && statusFilter === 'active') ||
              (card.id === 'inactive_sectors' && activeTab === 'sectors' && statusFilter === 'inactive') ||
              (card.id === 'active_sector_customers' && activeTab === 'customers' && customerStatusFilter === 'active') ||
              (card.id === 'inactive_sector_customers' && activeTab === 'customers' && customerStatusFilter === 'inactive') ||
              (card.id === 'total_sector_customers' && activeTab === 'customers');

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
                      card.id === 'active_sectors'
                        ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                        : card.id === 'inactive_sectors'
                        ? 'bg-rose-50 text-rose-600 border border-rose-100'
                        : card.id === 'inactive_sector_customers'
                        ? 'bg-amber-50 text-amber-600 border border-amber-100'
                        : card.id === 'active_sector_customers' || card.id === 'total_sector_customers'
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
      {/* TABS & TABLE (ALWAYS VISIBLE BELOW CARDS) */}
      {/* ========================================================================= */}
      <div className="space-y-6">
        {/* Top Switcher: Sectors List vs Sector Customer */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-2.5 sm:p-3 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none py-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('sectors');
                if (isOnlyListView) {
                  router.replace(`${rootPath}/companies/sectors?view=only_list&tab=sectors`, { scroll: false });
                } else {
                  router.replace(`${rootPath}/companies/sectors`, { scroll: false });
                }
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                activeTab === 'sectors'
                  ? 'bg-gradient-to-r from-[#072a6b] via-[#093a8e] to-[#0c4da2] text-white border-transparent shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
              }`}
            >
              <Layers size={14} />
              <span>Sectors List</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  activeTab === 'sectors' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {totalSectorsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('customers');
                if (isOnlyListView) {
                  router.replace(`${rootPath}/companies/sectors?view=only_list&tab=customers`, { scroll: false });
                } else {
                  router.replace(`${rootPath}/companies/sectors?tab=customers`, { scroll: false });
                }
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                activeTab === 'customers'
                  ? 'bg-gradient-to-r from-[#072a6b] via-[#093a8e] to-[#0c4da2] text-white border-transparent shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
              }`}
            >
              <Users size={14} />
              <span>Sector Customers</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  activeTab === 'customers' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {totalCustomersCount}
              </span>
            </button>
          </div>
        </div>

          {/* TAB 1: SECTORS TABLE VIEW */}
          {activeTab === 'sectors' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Filter Tabs & Search Bar */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4 shadow-2xs space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  {/* Status Tabs */}
                  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
                    <button
                      type="button"
                      onClick={() => setStatusFilter('all')}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        statusFilter === 'all'
                          ? 'bg-[#0b4da2] text-white border-[#0b4da2] shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
                      }`}
                    >
                      <Layers size={14} />
                      <span>All Sectors</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                          statusFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {totalSectorsCount}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStatusFilter('active')}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        statusFilter === 'active'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
                      }`}
                    >
                      <CheckCircle2 size={14} className={statusFilter === 'active' ? 'text-white' : 'text-emerald-600'} />
                      <span>Active Sectors</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                          statusFilter === 'active' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {activeSectorsCount}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStatusFilter('inactive')}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        statusFilter === 'inactive'
                          ? 'bg-slate-700 text-white border-slate-700 shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
                      }`}
                    >
                      <Clock size={14} className={statusFilter === 'inactive' ? 'text-white' : 'text-slate-500'} />
                      <span>Inactive Sectors</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                          statusFilter === 'inactive' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {inactiveSectorsCount}
                      </span>
                    </button>
                  </div>

                  {/* Search Box */}
                  <div className="relative w-full sm:w-72">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search sectors..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#0b4da2] text-xs bg-slate-50/50"
                    />
                    {searchTerm && (
                      <button
                        type="button"
                        onClick={() => setSearchTerm('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 bg-transparent border-0 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Main Sectors Table */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs min-w-[750px]">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                        <th className="py-3.5 px-4 w-16 text-center">#</th>
                        <th className="py-3.5 px-4">Sector Name</th>
                        <th className="py-3.5 px-4 w-44 text-center">Assigned Companies</th>
                        <th className="py-3.5 px-4 w-36 text-center">Status</th>
                        <th className="py-3.5 px-4 w-44 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80">
                      {isLoading ? (
                        <tr>
                          <td colSpan={5} className="py-16 text-center text-slate-500">
                            <div className="flex flex-col items-center justify-center gap-2.5">
                              <div className="w-7 h-7 border-2 border-[#0b4da2] border-t-transparent rounded-full animate-spin" />
                              <span className="font-medium text-slate-600">Loading company sectors...</span>
                            </div>
                          </td>
                        </tr>
                      ) : filteredSectors.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-16 text-center text-slate-500">
                            <Layers size={38} className="mx-auto text-slate-300 mb-2" />
                            <div className="font-bold text-slate-700 text-sm">No sectors found</div>
                            <p className="text-xs text-slate-400 mt-1">
                              {searchTerm || statusFilter !== 'all'
                                ? 'Try clearing search terms or status filters.'
                                : 'Click "Add New Sector" above to create your first company sector.'}
                            </p>
                          </td>
                        </tr>
                      ) : (
                        filteredSectors.map((sector) => {
                          const isActive = (sector.status || 'active') === 'active';
                          const companyCount = sectorCompanyCounts[sector.name] || 0;

                          return (
                            <tr key={sector.id} className="hover:bg-blue-50/35 transition-colors">
                              {/* ID */}
                              <td className="py-3.5 px-4 text-center align-middle font-mono font-bold text-slate-400">
                                #{sector.id}
                              </td>

                              {/* Sector Name */}
                              <td className="py-3.5 px-4 align-middle">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#0b4da2] border border-blue-100 flex items-center justify-center shrink-0">
                                    <Building2 size={15} />
                                  </div>
                                  <div>
                                    <div className="font-bold text-slate-900 text-xs">{sector.name}</div>
                                  </div>
                                </div>
                              </td>

                              {/* Assigned Companies */}
                              <td className="py-3.5 px-4 text-center align-middle">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                  <Building2 size={12} className="text-slate-400" />
                                  <span>{companyCount} {companyCount === 1 ? 'Company' : 'Companies'}</span>
                                </span>
                              </td>

                              {/* Status */}
                              <td className="py-3.5 px-4 text-center align-middle">
                                {isActive ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    Active
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                    Inactive
                                  </span>
                                )}
                              </td>

                              {/* Actions */}
                              <td className="py-3.5 px-4 align-middle text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {access.edit && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStatus(sector)}
                                    className={`px-2 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                      isActive
                                        ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                    }`}
                                    title={isActive ? 'Deactivate sector' : 'Activate sector'}
                                  >
                                    {isActive ? 'Deactivate' : 'Activate'}
                                  </button>
                                  )}

                                  {access.edit && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEdit(sector)}
                                    className="p-1.5 rounded-lg text-slate-600 hover:text-[#0b4da2] hover:bg-blue-50 transition-colors border border-slate-200 bg-white cursor-pointer"
                                    title="Edit Sector"
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                  )}

                                  {access.delete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSector(sector)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors border border-transparent bg-transparent cursor-pointer"
                                    title="Delete Sector"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SECTOR CUSTOMERS TABLE VIEW (Customer Tab) */}
          {activeTab === 'customers' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Filter Tabs & Search Bar */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4 shadow-2xs space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  {/* Status Tabs */}
                  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
                    <button
                      type="button"
                      onClick={() => setCustomerStatusFilter('all')}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        customerStatusFilter === 'all'
                          ? 'bg-[#0b4da2] text-white border-[#0b4da2] shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
                      }`}
                    >
                      <Users size={14} />
                      <span>All Customers</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                          customerStatusFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {totalCustomersCount}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCustomerStatusFilter('active')}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        customerStatusFilter === 'active'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
                      }`}
                    >
                      <CheckCircle2 size={14} className={customerStatusFilter === 'active' ? 'text-white' : 'text-emerald-600'} />
                      <span>Active Customers</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                          customerStatusFilter === 'active' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {activeCustomersCount}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCustomerStatusFilter('inactive')}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        customerStatusFilter === 'inactive'
                          ? 'bg-slate-700 text-white border-slate-700 shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
                      }`}
                    >
                      <Clock size={14} className={customerStatusFilter === 'inactive' ? 'text-white' : 'text-slate-500'} />
                      <span>Inactive Customers</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                          customerStatusFilter === 'inactive' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {inactiveCustomersCount}
                      </span>
                    </button>
                  </div>

                  {/* Customer Search Box */}
                  <div className="relative w-full sm:w-72">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search customers by name, passport..."
                      value={customerSearchTerm}
                      onChange={(e) => setCustomerSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#0b4da2] text-xs bg-slate-50/50"
                    />
                    {customerSearchTerm && (
                      <button
                        type="button"
                        onClick={() => setCustomerSearchTerm('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 bg-transparent border-0 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Sector Customers Table */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs min-w-[850px]">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                        <th className="py-3.5 px-4 w-16 text-center">#</th>
                        <th className="py-3.5 px-4">Worker Name &amp; Code</th>
                        <th className="py-3.5 px-4">Company</th>
                        <th className="py-3.5 px-4">Sector</th>
                        <th className="py-3.5 px-4">Passport</th>
                        <th className="py-3.5 px-4 text-center">Status</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80">
                      {isLoading ? (
                        <tr>
                          <td colSpan={7} className="py-16 text-center text-slate-500">
                            <div className="flex flex-col items-center justify-center gap-2.5">
                              <div className="w-7 h-7 border-2 border-[#0b4da2] border-t-transparent rounded-full animate-spin" />
                              <span className="font-medium text-slate-600">Loading sector customers...</span>
                            </div>
                          </td>
                        </tr>
                      ) : filteredSectorCustomers.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-16 text-center text-slate-500">
                            <Users size={38} className="mx-auto text-slate-300 mb-2" />
                            <div className="font-bold text-slate-700 text-sm">No customers found</div>
                            <p className="text-xs text-slate-400 mt-1">
                              No foreign workers match your sector search or status criteria.
                            </p>
                          </td>
                        </tr>
                      ) : (
                        filteredSectorCustomers.map((cust) => {
                          const isActive = (cust.status || 'active').toLowerCase() === 'active';
                          const displaySector = cust.working_sector || (cust as any).sector || 'General';

                          return (
                            <tr key={cust.id} className="hover:bg-blue-50/35 transition-colors">
                              <td className="py-3.5 px-4 text-center align-middle font-mono font-bold text-slate-400">
                                #{cust.id}
                              </td>

                              <td className="py-3.5 px-4 align-middle">
                                <div className="flex items-center gap-2.5">
                                  <Link
                                    href={`${rootPath}/customers/statement?id=${cust.id}`}
                                    className="w-8 h-8 rounded-lg bg-blue-50 text-[#0b4da2] border border-blue-100 flex items-center justify-center shrink-0 font-bold"
                                  >
                                    <User size={15} />
                                  </Link>
                                  <div>
                                    <Link
                                      href={`${rootPath}/customers/statement?id=${cust.id}`}
                                      className="font-bold text-slate-900 hover:text-[#0b4da2] transition-colors"
                                    >
                                      {cust.full_name || (cust as any).name || 'Worker'}
                                    </Link>
                                    {(cust as any).customer_code && (
                                      <div className="text-[10px] text-slate-400 font-mono">
                                        {(cust as any).customer_code}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="py-3.5 px-4 align-middle font-medium text-slate-700">
                                {(cust as any).company_name || cust.company_id || 'N/A'}
                              </td>

                              <td className="py-3.5 px-4 align-middle">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#0b4da2] border border-blue-100">
                                  <Layers size={11} />
                                  <span>{displaySector}</span>
                                </span>
                              </td>

                              <td className="py-3.5 px-4 align-middle font-mono text-slate-600">
                                {cust.passport_no || (cust as any).passport || '-'}
                              </td>

                              <td className="py-3.5 px-4 text-center align-middle">
                                {isActive ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    Active
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                    Inactive
                                  </span>
                                )}
                              </td>

                              <td className="py-3.5 px-4 align-middle text-right">
                                <Link
                                  href={`${rootPath}/customers/statement?id=${cust.id}`}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-blue-50 hover:text-[#0b4da2] border border-slate-200 transition-colors"
                                  title="View Financial Statement"
                                >
                                  <Wallet size={13} className="text-[#0b4da2]" />
                                  <span>View</span>
                                </Link>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

      {/* Create / Edit Sector Modal (Description completely removed as requested) */}
      {(isCreateOpen || editingSector) && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-[#0b4da2] font-bold text-base">
                <Layers size={20} />
                <span>{editingSector ? 'Edit Company Sector' : 'Add New Company Sector'}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCreateOpen(false);
                  setEditingSector(null);
                }}
                className="text-slate-400 hover:text-slate-600 bg-transparent border-0 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveSector} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Sector Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Information Technology, Construction & Engineering..."
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#0b4da2] text-xs font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#0b4da2] text-xs bg-white text-slate-800"
                >
                  <option value="active">Active (Available for company creation)</option>
                  <option value="inactive">Inactive (Hidden from creation dropdown)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateOpen(false);
                    setEditingSector(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0b4da2] hover:bg-[#083877] text-white text-xs font-bold shadow-xs cursor-pointer border-0 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check size={14} />
                      <span>{editingSector ? 'Update Sector' : 'Save Sector'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Card Priority / Visibility Modal */}
      <CardPriorityModal
        isOpen={isCardModalOpen}
        onClose={() => setIsCardModalOpen(false)}
        cards={cards}
        onSave={handleSaveCards}
        onReset={handleResetCards}
        pageTitle="Company Sectors Cards"
      />
    </div>
  );
}

export default function CompanySectorsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 max-w-7xl mx-auto">
          <RefreshCw size={24} className="animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-xs font-semibold text-slate-600">Loading sectors...</p>
        </div>
      }
    >
      <CompanySectorsPageContent />
    </Suspense>
  );
}
