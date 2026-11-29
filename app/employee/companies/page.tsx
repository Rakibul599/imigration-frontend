'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import Select2Search, { Select2Option } from '@/components/Select2Search';
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Edit2,
  Eye,
  Layers,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { CustomerRecord, fetchCustomers } from '@/lib/customerStorage';
import {
  FutureCustomerRecord,
  getStoredFutureCustomers,
  fetchFutureCustomers,
} from '@/lib/futureCustomerStorage';
import { ProgramRecord, fetchPrograms } from '@/lib/programStorage';
import {
  Company,
  resolveFileUrl,
  getCompanyActiveWorkers,
  getCompanyInactiveWorkers,
  getCompanyIncomeWallet,
  getCompanyCostWallet,
  getCompanyProfitWallet,
  getCompanyWorkerWallet,
  getCompanyPendingWallet,
} from '@/lib/companies';
import {
  fetchCompaniesFromBackend,
  getStoredCompanies,
  subscribeToCompanyChanges,
  updateStoredCompany,
} from '@/lib/companyStorage';
import {
  CompanyStatCard,
  DEFAULT_COMPANY_STAT_CARDS,
  MASTERADMIN_FOREIGN_CUSTOMER_CARDS,
  getStoredCompanyStatCards,
  fetchCompanyStatCards,
  subscribeToCompanyStatCardsChange,
} from '@/lib/companyStatCards';
import { DynamicCardIcon } from '@/components/DynamicCardIcon';
import CompanyOrderStatisticsChart from '@/components/CompanyOrderStatisticsChart';
import {
  getCurrentUser,
  AuthUser,
  canEmployeeViewCompanyStatistics,
  getEmployeeAllowedCompanyCards,
} from '@/lib/auth';
import {
  useDashboardCardDesign,
  useCardAnimationSettings,
  getServiceCardAnimationClass,
  getServiceCardAnimationStyle,
} from '@/lib/themeSettings';

const SECTOR_OPTIONS = [
  'Civil & Building Construction',
  'Agriculture & Plantation',
  'Manufacturing & Healthcare',
  'Hospitality & Services',
  'Agri-Commodity & Processing',
  'Engineering & Development',
  'Logistics & Supply Chain',
  'General Commercial & Services',
];

export default function EmployeeCompaniesPage() {
  const cardDesign = useDashboardCardDesign();
  const isGlass = cardDesign === 'glassmorphism';
  const {
    animation: cardAnimation,
    duration: cardDuration,
    stagger: cardStagger,
    animTriggerKey,
  } = useCardAnimationSettings();
  const [mounted, setMounted] = useState(false);
  const [allCompanies, setAllCompanies] = useState<Company[]>([]);
  const [statCards, setStatCards] = useState<CompanyStatCard[]>(DEFAULT_COMPANY_STAT_CARDS);
  const [selectedCardKey, setSelectedCardKey] = useState<string>('deposit_wallet');
  const [selectedCompanyCardId, setSelectedCompanyCardId] = useState<string>('ALL');
  const [selectedProgramCardId, setSelectedProgramCardId] = useState<string>('ALL');
  const [selectedYearCardId, setSelectedYearCardId] = useState<string>('ALL');
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [allCustomers, setAllCustomers] = useState<CustomerRecord[]>([]);
  const [futureCustomers, setFutureCustomers] = useState<FutureCustomerRecord[]>(() => getStoredFutureCustomers());

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'info'; message: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Edit form states
  const [formName, setFormName] = useState('');
  const [formRoc, setFormRoc] = useState('');
  const [formSector, setFormSector] = useState(SECTOR_OPTIONS[0]);
  const [formTag, setFormTag] = useState('');
  const [formWorkers, setFormWorkers] = useState<number>(100);
  const [formDescription, setFormDescription] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formBankName, setFormBankName] = useState('');
  const [formBankAccountNo, setFormBankAccountNo] = useState('');

  // Current logged in Employee user
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const assignedList = useMemo(() => {
    return currentUser && Array.isArray(currentUser.assigned_companies)
      ? currentUser.assigned_companies
      : [];
  }, [currentUser]);

  // Load companies & stat cards safely on mount to eliminate hydration mismatches
  useEffect(() => {
    setMounted(true);
    const user = getCurrentUser();
    setCurrentUser(user);
    setAllCompanies(getStoredCompanies());
    setStatCards(MASTERADMIN_FOREIGN_CUSTOMER_CARDS as any);

    fetchCompaniesFromBackend()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setAllCompanies(list);
        }
      })
      .catch(() => {});

    fetchPrograms()
      .then((progs) => {
        if (Array.isArray(progs) && progs.length > 0) {
          setPrograms(progs);
        }
      })
      .catch(() => {});

    fetchCustomers()
      .then((custs) => {
        if (Array.isArray(custs) && custs.length > 0) {
          setAllCustomers(custs);
        }
      })
      .catch(() => {});

    fetchFutureCustomers()
      .then((fcs) => {
        if (Array.isArray(fcs)) {
          setFutureCustomers(fcs);
        }
      })
      .catch(() => {});

    const unsubCompanies = subscribeToCompanyChanges(() => {
      setAllCompanies(getStoredCompanies());
    });

    const unsubCards = subscribeToCompanyStatCardsChange(() => {
      setStatCards(getStoredCompanyStatCards());
    });

    return () => {
      unsubCompanies();
      unsubCards();
    };
  }, []);

  const showToast = (type: 'success' | 'info', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 3500);
  };

  // Filter companies strictly by Employee assigned permission
  const permittedCompanies = useMemo(() => {
    if (assignedList.length === 0) return [];
    if (assignedList.includes('*')) return allCompanies;
    return allCompanies.filter((c) => {
      const cleanCompId = (c.id || '').trim().toLowerCase();
      const cleanCompName = (c.name || '').trim().toLowerCase();
      const cleanCompRoc = (c.roc || '').trim().toLowerCase();
      const cleanDbId = String(c.db_id || '');
      const cleanCompNormalized = cleanCompName.replace(/[^a-z0-9]/g, '');

      return assignedList.some((raw) => {
        const id = (raw || '').trim().toLowerCase();
        if (!id) return false;
        const idNormalized = id.replace(/[^a-z0-9]/g, '');
        return (
          id === cleanCompId ||
          id === cleanCompName ||
          (cleanCompRoc && id === cleanCompRoc) ||
          (cleanDbId && id === cleanDbId) ||
          (idNormalized && cleanCompNormalized && idNormalized === cleanCompNormalized)
        );
      });
    });
  }, [allCompanies, assignedList]);

  // Granular card access clearances for employee
  const allowedCardIds = useMemo(() => {
    return getEmployeeAllowedCompanyCards(currentUser);
  }, [currentUser]);

  // Filtered stat cards that this employee has permission to view
  const visibleStatCards = useMemo(() => {
    if (allowedCardIds.includes('*')) return statCards;
    if (allowedCardIds.length === 0) return [];
    return statCards.filter((card) =>
      allowedCardIds.includes(String(card.id)) || allowedCardIds.includes(card.card_key)
    );
  }, [statCards, allowedCardIds]);

  // Granular statistics graph access clearance for employee
  const showStatisticsChart = useMemo(() => {
    return canEmployeeViewCompanyStatistics(currentUser);
  }, [currentUser]);

  // Operational permissions
  const perms = useMemo(() => {
    return (
      currentUser?.module_permissions || {
        companies: { view: true, edit: false, delete: false },
      }
    );
  }, [currentUser]);

  const canEdit = Boolean(perms?.companies?.edit);

  // Selected company object for cards filter (or null if ALL)
  const selectedSingleCompany = useMemo(() => {
    if (permittedCompanies.length === 1) return permittedCompanies[0];
    if (selectedCompanyCardId === 'ALL') return null;
    return permittedCompanies.find((c) => String(c.id) === selectedCompanyCardId) || null;
  }, [permittedCompanies, selectedCompanyCardId]);

  // Companies scoped for Treasury Cards & Statistics Graph calculation
  const selectedCardCompanies = useMemo(() => {
    if (selectedSingleCompany) {
      return [selectedSingleCompany];
    }
    return permittedCompanies;
  }, [selectedSingleCompany, permittedCompanies]);

  // Options for Select2Search Company Card Filter
  const companyCardFilterOptions = useMemo<Select2Option[]>(() => {
    const list: Select2Option[] = [
      {
        value: 'ALL',
        label: `All Permitted Companies (${permittedCompanies.length})`,
        subLabel: 'Aggregate financial & worker treasury metrics',
      },
    ];

    permittedCompanies.forEach((c) => {
      list.push({
        value: String(c.id),
        label: c.name,
        subLabel: `${c.roc || 'ROC'} • ${c.sector || 'Sector'}`,
        badge: `${(c.totalWorkers || 0).toLocaleString()} Workers`,
      });
    });

    return list;
  }, [permittedCompanies]);

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    const currentYear = new Date().getFullYear();
    for (let y = currentYear + 1; y >= currentYear - 5; y--) {
      years.add(String(y));
    }
    allCustomers.forEach((cust) => {
      if (cust.created_at) {
        const y = cust.created_at.slice(0, 4);
        if (/^\d{4}$/.test(y)) years.add(y);
      }
      if (cust.passport_issue_date) {
        const py = cust.passport_issue_date.slice(0, 4);
        if (/^\d{4}$/.test(py)) years.add(py);
      }
    });
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [allCustomers]);

  const programCardFilterOptions: Select2Option[] = useMemo(() => [
    {
      value: 'ALL',
      label: `All Programs (${programs.length})`,
      subLabel: 'All government employment clearance schemes',
      badge: `${programs.length} Progs`,
    },
    ...programs.map((p) => ({
      value: String(p.id),
      label: p.name,
      subLabel: p.description || p.code,
      badge: p.code || undefined,
    })),
  ], [programs]);

  const yearCardFilterOptions: Select2Option[] = useMemo(() => [
    {
      value: 'ALL',
      label: `All Years (${availableYears.length})`,
      subLabel: 'All historical & current clearance years',
      badge: `${availableYears.length} Yrs`,
    },
    ...availableYears.map((yr) => ({
      value: yr,
      label: `Year ${yr}`,
      subLabel: `Clearances & quotas for ${yr}`,
    })),
  ], [availableYears]);

  const scopedCustomers = useMemo(() => {
    return allCustomers.filter((c) => {
      const compMatch = permittedCompanies.some(
        (pc) =>
          c.company_id &&
          (c.company_id.toLowerCase() === pc.id.toLowerCase() ||
           c.company_id.toLowerCase() === pc.name.toLowerCase())
      );
      if (!compMatch) return false;

      if (selectedCompanyCardId !== 'ALL') {
        const matchesComp =
          c.company_id &&
          (c.company_id.toLowerCase() === selectedCompanyCardId.toLowerCase() ||
           (selectedSingleCompany && c.company_id.toLowerCase() === selectedSingleCompany.name.toLowerCase()));
        if (!matchesComp) return false;
      }
      if (selectedProgramCardId !== 'ALL') {
        if (String(c.program_id) !== String(selectedProgramCardId)) return false;
      }
      if (selectedYearCardId !== 'ALL') {
        const y = (c.created_at || '').slice(0, 4);
        const py = (c.passport_issue_date || '').slice(0, 4);
        if (y !== selectedYearCardId && py !== selectedYearCardId) return false;
      }
      return true;
    });
  }, [allCustomers, permittedCompanies, selectedCompanyCardId, selectedSingleCompany, selectedProgramCardId, selectedYearCardId]);

  // Filter table rows with search & sector
  const filteredCompanies = useMemo(() => {
    return permittedCompanies.filter((c) => {
      const matchSearch =
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.roc && c.roc.toLowerCase().includes(searchTerm.toLowerCase())) ||
        c.sector.toLowerCase().includes(searchTerm.toLowerCase());

      const matchSector = selectedSector === 'ALL' || c.sector === selectedSector;
      const matchCardCompany = !selectedSingleCompany || String(c.id) === String(selectedSingleCompany.id);

      const matchesProgram =
        selectedProgramCardId === 'ALL' ||
        scopedCustomers.some(
          (cust) =>
            cust.company_id &&
            (cust.company_id.toLowerCase() === c.id.toLowerCase() ||
             cust.company_id.toLowerCase() === c.name.toLowerCase())
        );

      const matchesYear =
        selectedYearCardId === 'ALL' ||
        scopedCustomers.some(
          (cust) =>
            cust.company_id &&
            (cust.company_id.toLowerCase() === c.id.toLowerCase() ||
             cust.company_id.toLowerCase() === c.name.toLowerCase())
        );

      return matchSearch && matchSector && matchCardCompany && matchesProgram && matchesYear;
    });
  }, [permittedCompanies, searchTerm, selectedSector, selectedSingleCompany, selectedProgramCardId, selectedYearCardId, scopedCustomers]);

  // Aggregate metrics for cards based on selected scope
  const totalActiveWorkers = useMemo(() => {
    if (selectedProgramCardId !== 'ALL' || selectedYearCardId !== 'ALL') {
      return scopedCustomers.filter((c) => c.status !== 'inactive').length;
    }
    return selectedCardCompanies.reduce((acc, c) => acc + getCompanyActiveWorkers(c), 0);
  }, [selectedCardCompanies, selectedProgramCardId, selectedYearCardId, scopedCustomers]);

  const totalInactiveWorkers = useMemo(() => {
    if (selectedProgramCardId !== 'ALL' || selectedYearCardId !== 'ALL') {
      return scopedCustomers.filter((c) => c.status === 'inactive').length;
    }
    return selectedCardCompanies.reduce((acc, c) => acc + getCompanyInactiveWorkers(c), 0);
  }, [selectedCardCompanies, selectedProgramCardId, selectedYearCardId, scopedCustomers]);

  const totalIncomeWallet = useMemo(() => {
    return selectedCardCompanies.reduce((acc, c) => acc + getCompanyIncomeWallet(c), 0);
  }, [selectedCardCompanies]);

  const totalCostWallet = useMemo(() => {
    return selectedCardCompanies.reduce((acc, c) => acc + getCompanyCostWallet(c), 0);
  }, [selectedCardCompanies]);

  const totalWorkerWallet = useMemo(() => {
    return selectedCardCompanies.reduce((acc, c) => acc + getCompanyWorkerWallet(c), 0);
  }, [selectedCardCompanies]);

  const totalProfitWallet = useMemo(() => {
    return selectedCardCompanies.reduce((acc, c) => acc + getCompanyProfitWallet(c), 0);
  }, [selectedCardCompanies]);

  const totalPendingWallet = useMemo(() => {
    return selectedCardCompanies.reduce((acc, c) => acc + getCompanyPendingWallet(c), 0);
  }, [selectedCardCompanies]);

  // Compute card metrics strictly for permitted / selected scope
  const getCardMetrics = (card: CompanyStatCard) => {
    const cardKey = card.card_key || String(card.id);
    switch (cardKey) {
      case 'total_customers':
        return {
          value: scopedCustomers.length.toLocaleString(),
          sub: selectedSingleCompany ? `${selectedSingleCompany.name} Customers` : 'Across assigned companies',
          isCompanyEntity: false,
          theme: { bg: 'bg-blue-50', text: 'text-[#0b4da2]', border: 'border-blue-100', valColor: 'text-slate-900' },
        };
      case 'active_customers':
      case 'active_workers':
        return {
          value: scopedCustomers.filter((w) => w.status === 'active').length.toLocaleString(),
          sub: selectedSingleCompany ? 'Active for this Company' : (card.subtitle || 'Authorized worker permits'),
          isCompanyEntity: false,
          theme: { bg: 'bg-emerald-50', text: 'text-emerald-600', border: 'border-emerald-100', valColor: 'text-emerald-600' },
        };
      case 'inactive_customers':
      case 'inactive_workers':
        return {
          value: scopedCustomers.filter((w) => w.status === 'inactive').length.toLocaleString(),
          sub: selectedSingleCompany ? 'Inactive for this Company' : (card.subtitle || 'Suspended worker accounts'),
          isCompanyEntity: false,
          theme: { bg: 'bg-rose-50', text: 'text-rose-600', border: 'border-rose-100', valColor: 'text-rose-600' },
        };
      case 'runaway_customers':
        return {
          value: scopedCustomers.filter((w) => w.status === 'runaway').length.toLocaleString(),
          sub: 'Absentee & runaway alerts',
          isCompanyEntity: false,
          theme: { bg: 'bg-orange-50', text: 'text-orange-600', border: 'border-orange-100', valColor: 'text-orange-600' },
        };
      case 'blacklist_customers':
        return {
          value: scopedCustomers.filter((w) => w.status === 'blacklist').length.toLocaleString(),
          sub: 'Flagged immigration records',
          isCompanyEntity: false,
          theme: { bg: 'bg-slate-900', text: 'text-white', border: 'border-slate-800', valColor: 'text-slate-900' },
        };
      case 'future_customers':
        return {
          value: futureCustomers.length.toLocaleString(),
          sub: 'Upcoming candidate leads',
          isCompanyEntity: false,
          theme: { bg: 'bg-purple-50', text: 'text-purple-600', border: 'border-purple-100', valColor: 'text-purple-600' },
        };
      case 'target_amount':
      case 'target_wallet':
        return {
          value: `RM ${totalWorkerWallet.toLocaleString()}`,
          sub: selectedSingleCompany ? 'Worker Target for this Company' : (card.subtitle || 'Total Worker Target Pool'),
          isCompanyEntity: false,
          theme: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-100', valColor: 'text-purple-700' },
        };
      case 'deposit_amount':
      case 'deposit_wallet':
        return {
          value: `RM ${totalIncomeWallet.toLocaleString()}`,
          sub: selectedSingleCompany ? 'Deposit Inflow for this Company' : (card.subtitle || 'Total Received Inflow'),
          isCompanyEntity: false,
          theme: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-100', valColor: 'text-blue-700' },
        };
      case 'refund_amount':
      case 'refund_wallet':
        return {
          value: 'RM 0.00',
          sub: card.subtitle || 'Total Refunded to Customers',
          isCompanyEntity: false,
          theme: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-100', valColor: 'text-rose-700' },
        };
      case 'pending_amount':
      case 'pending_wallet':
        return {
          value: `RM ${totalPendingWallet.toLocaleString()}`,
          sub: selectedSingleCompany ? 'Pending Dues for this Company' : (card.subtitle || 'Outstanding clearance dues'),
          isCompanyEntity: false,
          theme: { bg: 'bg-amber-50', text: 'text-amber-600', border: 'border-amber-100', valColor: 'text-amber-700' },
        };
      case 'cost_amount':
      case 'cost_wallet':
        return {
          value: `RM ${totalCostWallet.toLocaleString()}`,
          sub: selectedSingleCompany ? 'Cost & Levy for this Company' : (card.subtitle || 'Company operational & levy cost'),
          isCompanyEntity: false,
          theme: { bg: 'bg-rose-50', text: 'text-rose-600', border: 'border-rose-100', valColor: 'text-rose-700' },
        };
      case 'registered_companies':
        if (selectedSingleCompany) {
          return {
            value: selectedSingleCompany.name,
            sub: `${selectedSingleCompany.roc || 'Verified Entity'} • Active Employer`,
            isCompanyEntity: true,
            theme: {
              bg: 'bg-blue-50',
              text: 'text-[#0b4da2]',
              border: 'border-blue-100',
              valColor: 'text-slate-900',
            },
          };
        }
        return {
          value: `${permittedCompanies.length}`,
          sub: 'Permitted Employer Entities',
          isCompanyEntity: false,
          theme: {
            bg: 'bg-blue-50',
            text: 'text-[#0b4da2]',
            border: 'border-blue-100',
            valColor: 'text-slate-900',
          },
        };
      case 'active_workers':
        return {
          value: totalActiveWorkers.toLocaleString(),
          sub: selectedSingleCompany ? 'Active for this Company' : (card.subtitle || 'Approved & Active Permits'),
          isCompanyEntity: false,
          theme: {
            bg: 'bg-emerald-50',
            text: 'text-emerald-600',
            border: 'border-emerald-100',
            valColor: 'text-emerald-600',
          },
        };
      case 'inactive_workers':
        return {
          value: totalInactiveWorkers.toLocaleString(),
          sub: selectedSingleCompany ? 'Inactive for this Company' : (card.subtitle || 'Expired / Renewal Pending'),
          isCompanyEntity: false,
          theme: {
            bg: 'bg-amber-50',
            text: 'text-amber-600',
            border: 'border-amber-100',
            valColor: 'text-slate-700',
          },
        };
      case 'target_wallet':
        return {
          value: `RM ${totalWorkerWallet.toLocaleString()}`,
          sub: selectedSingleCompany ? 'Worker Target for this Company' : (card.subtitle || 'Total Worker Target Pool'),
          isCompanyEntity: false,
          theme: {
            bg: 'bg-purple-50',
            text: 'text-purple-700',
            border: 'border-purple-100',
            valColor: 'text-purple-700',
          },
        };
      case 'deposit_wallet':
        return {
          value: `RM ${totalIncomeWallet.toLocaleString()}`,
          sub: selectedSingleCompany ? 'Deposit Inflow for this Company' : (card.subtitle || 'Total Received Inflow'),
          isCompanyEntity: false,
          theme: {
            bg: 'bg-blue-50',
            text: 'text-blue-700',
            border: 'border-blue-100',
            valColor: 'text-blue-700',
          },
        };
      case 'cost_wallet':
        return {
          value: `RM ${totalCostWallet.toLocaleString()}`,
          sub: selectedSingleCompany ? 'Cost & Levy for this Company' : (card.subtitle || 'Operational & Levy Outflow'),
          isCompanyEntity: false,
          theme: {
            bg: 'bg-rose-50',
            text: 'text-rose-600',
            border: 'border-rose-100',
            valColor: 'text-rose-700',
          },
        };
      case 'others_cost':
      case 'others_expense':
        return {
          value: `RM ${(Number(card.custom_value) || 0).toLocaleString()}`,
          sub: card.subtitle || 'Miscellaneous & Other Expenses',
          isCompanyEntity: false,
          theme: {
            bg: 'bg-rose-50',
            text: 'text-rose-600',
            border: 'border-rose-100',
            valColor: 'text-rose-700',
          },
        };
      case 'profit_wallet':
        return {
          value: `RM ${totalProfitWallet.toLocaleString()}`,
          sub: selectedSingleCompany ? 'Net Margin for this Company' : (card.subtitle || 'Net Retained Margin'),
          isCompanyEntity: false,
          theme: {
            bg: 'bg-emerald-50',
            text: 'text-emerald-600',
            border: 'border-emerald-100',
            valColor: 'text-emerald-700',
          },
        };
      case 'others_profit':
        return {
          value: `RM ${(Number(card.custom_value) || 0).toLocaleString()}`,
          sub: card.subtitle || 'Auxiliary & Service Profits',
          isCompanyEntity: false,
          theme: {
            bg: 'bg-teal-50',
            text: 'text-teal-700',
            border: 'border-teal-100',
            valColor: 'text-teal-700',
          },
        };
      case 'pending_wallet':
        return {
          value: `RM ${totalPendingWallet.toLocaleString()}`,
          sub: selectedSingleCompany ? 'Pending Dues for this Company' : (card.subtitle || 'Pending Approvals & Dues'),
          isCompanyEntity: false,
          theme: {
            bg: 'bg-amber-50',
            text: 'text-amber-600',
            border: 'border-amber-100',
            valColor: 'text-amber-700',
          },
        };
      case 'others_pending':
        return {
          value: `RM ${(Number(card.custom_value) || 0).toLocaleString()}`,
          sub: card.subtitle || 'Other Pending Invoices & Dues',
          isCompanyEntity: false,
          theme: {
            bg: 'bg-amber-50',
            text: 'text-amber-600',
            border: 'border-amber-100',
            valColor: 'text-amber-700',
          },
        };
      case 'total_profit':
        return {
          value: `RM ${(totalProfitWallet + (Number(card.custom_value) || 0)).toLocaleString()}`,
          sub: card.subtitle || 'Foreigner Profit + Auxiliary Profit',
          isCompanyEntity: false,
          theme: {
            bg: 'bg-emerald-100',
            text: 'text-emerald-800',
            border: 'border-emerald-200',
            valColor: 'text-emerald-700',
          },
        };
      default:
        return {
          value: typeof card.custom_value === 'number'
            ? (card.custom_value >= 1000 ? `RM ${card.custom_value.toLocaleString()}` : card.custom_value.toLocaleString())
            : '0',
          sub: card.subtitle || 'Custom Treasury Metric',
          isCompanyEntity: false,
          theme: {
            bg: 'bg-slate-100',
            text: 'text-slate-700',
            border: 'border-slate-200',
            valColor: 'text-slate-800',
          },
        };
    }
  };

  // Open Edit Modal
  const openEditModal = (comp: Company) => {
    if (!canEdit) {
      alert('You do not have permission to edit company profiles. Contact your administrator.');
      return;
    }
    setEditingCompany(comp);
    setFormName(comp.name);
    setFormRoc(comp.roc || '');
    setFormSector(comp.sector);
    setFormTag(comp.tag || '');
    setFormWorkers(comp.totalWorkers || 100);
    setFormDescription(comp.description || '');
    setFormAddress(comp.address || '');
    setFormPhone(comp.phone || '');
    setFormEmail(comp.email || '');
    setFormBankName(comp.bankName || '');
    setFormBankAccountNo(comp.bankAccountNo || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCompany) return;

    setIsLoading(true);
    try {
      const updated: Company = {
        ...editingCompany,
        name: formName.trim(),
        roc: formRoc.trim(),
        sector: formSector,
        tag: formTag.trim(),
        totalWorkers: Number(formWorkers) || 0,
        description: formDescription.trim(),
        address: formAddress.trim(),
        phone: formPhone.trim(),
        email: formEmail.trim(),
        bankName: formBankName.trim(),
        bankAccountNo: formBankAccountNo.trim(),
      };

      await updateStoredCompany(updated);
      setEditingCompany(null);
      showToast('success', `Company "${formName}" updated successfully!`);
    } catch {
      showToast('info', 'Failed to save changes.');
    } finally {
      setIsLoading(false);
    }
  };

  // Safe SSR Skeleton to prevent Next.js React hydration mismatch
  if (!mounted) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="bg-gradient-to-r from-[#072a6b] via-[#093a8e] to-[#0c4da2] text-white rounded-2xl p-6 sm:p-7 shadow-sm">
          <div className="h-4 w-40 bg-white/20 rounded mb-2" />
          <div className="h-7 w-72 bg-white/30 rounded mb-2" />
          <div className="h-4 w-96 bg-white/20 rounded" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-5 h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-xl border text-xs font-semibold animate-in fade-in slide-in-from-bottom-5 duration-300 ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
              : 'bg-blue-50 text-blue-800 border-blue-300'
          }`}
        >
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{notification.message}</span>
        </div>
      )}

      {/* Company Select Filter Bar (Matching Super Admin: Select2 Search or Single Scope indicator) */}
      {permittedCompanies.length > 1 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 flex-wrap flex-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 whitespace-nowrap shrink-0">
              <Building2 size={16} className="text-[#0b4da2]" />
              <span>Filter Cards by Company:</span>
            </div>

            {/* 1. Company Filter */}
            <div className="w-52 sm:w-60 md:w-64 shrink-0">
              <Select2Search
                options={companyCardFilterOptions}
                value={selectedCompanyCardId}
                onChange={(val) => setSelectedCompanyCardId(val)}
                placeholder="All Assigned Companies (Aggregated)"
                searchPlaceholder="Search company by name, ROC, sector..."
                icon={<Building2 size={14} className="text-blue-600" />}
                dropdownWidth="w-[calc(100vw-2rem)] sm:w-[320px] max-w-[340px]"
              />
            </div>

            {/* 2. Program Filter */}
            <div className="w-44 sm:w-48 md:w-52 shrink-0">
              <Select2Search
                options={programCardFilterOptions}
                value={selectedProgramCardId}
                onChange={(val) => setSelectedProgramCardId(val)}
                placeholder="All Programs"
                searchPlaceholder="Search program name or code..."
                icon={<Layers size={14} className="text-indigo-600" />}
                dropdownWidth="w-[calc(100vw-2rem)] sm:w-[300px] max-w-[320px]"
              />
            </div>

            {/* 3. Year Filter */}
            <div className="w-32 sm:w-36 md:w-40 shrink-0">
              <Select2Search
                options={yearCardFilterOptions}
                value={selectedYearCardId}
                onChange={(val) => setSelectedYearCardId(val)}
                placeholder="All Years"
                searchPlaceholder="Search year (e.g. 2026)..."
                icon={<Calendar size={14} className="text-amber-600" />}
                dropdownAlign="right"
                dropdownWidth="w-[calc(100vw-2rem)] sm:w-[220px] max-w-[240px]"
              />
            </div>

            {/* Reset All Filters button */}
            {(selectedCompanyCardId !== 'ALL' || selectedProgramCardId !== 'ALL' || selectedYearCardId !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCompanyCardId('ALL');
                  setSelectedProgramCardId('ALL');
                  setSelectedYearCardId('ALL');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0b4da2] hover:text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
                title="Reset card metrics to all defaults"
              >
                <X size={13} />
                <span>Reset to All</span>
              </button>
            )}
          </div>
        </div>
      ) : permittedCompanies.length === 1 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 text-xs text-slate-700 flex-wrap flex-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 whitespace-nowrap shrink-0">
              <Building2 size={16} className="text-[#0b4da2]" />
              <span>Filter Cards by Company:</span>
            </div>
            <span className="font-extrabold text-slate-900 bg-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-200 shrink-0 text-xs">
              {permittedCompanies[0].name}
            </span>

            {/* Program Filter */}
            <div className="w-44 sm:w-48 md:w-52 shrink-0">
              <Select2Search
                options={programCardFilterOptions}
                value={selectedProgramCardId}
                onChange={(val) => setSelectedProgramCardId(val)}
                placeholder="All Programs"
                searchPlaceholder="Search program name or code..."
                icon={<Layers size={14} className="text-indigo-600" />}
                dropdownWidth="w-[calc(100vw-2rem)] sm:w-[300px] max-w-[320px]"
              />
            </div>

            {/* Year Filter */}
            <div className="w-32 sm:w-36 md:w-40 shrink-0">
              <Select2Search
                options={yearCardFilterOptions}
                value={selectedYearCardId}
                onChange={(val) => setSelectedYearCardId(val)}
                placeholder="All Years"
                searchPlaceholder="Search year (e.g. 2026)..."
                icon={<Calendar size={14} className="text-amber-600" />}
                dropdownAlign="right"
                dropdownWidth="w-[calc(100vw-2rem)] sm:w-[220px] max-w-[240px]"
              />
            </div>

            {(selectedProgramCardId !== 'ALL' || selectedYearCardId !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedProgramCardId('ALL');
                  setSelectedYearCardId('ALL');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0b4da2] hover:text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
                title="Reset filters"
              >
                <X size={13} />
                <span>Reset to All</span>
              </button>
            )}
          </div>
        </div>
      ) : null}

      {/* Financial Treasury Cards Section (Only shown if employee has permission to view cards) */}
      {visibleStatCards.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2.5">
              <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700">
                Overview &amp; Financial Treasury Cards
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0b4da2] border border-blue-200 text-[10px] font-bold font-mono">
                {visibleStatCards.length} Cards
              </span>
            </div>

            <div className="text-[11px] font-medium text-slate-500 bg-slate-50 border border-slate-200 px-3 py-1 rounded-lg">
              Scope:{' '}
              <span className="font-bold text-slate-700">
                {selectedSingleCompany ? selectedSingleCompany.name : `${permittedCompanies.length} Assigned Companies`}
              </span>
            </div>
          </div>

          {/* Stat Cards Grid (Clickable to switch chart metric if chart enabled) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleStatCards.map((card, index) => {
              const metrics = getCardMetrics(card);
              const isCurrency = metrics.value.startsWith('RM');
              const isCompanyEntity = metrics.isCompanyEntity && selectedSingleCompany;
              const isSelected = selectedCardKey === card.card_key;
              const animClass = getServiceCardAnimationClass(cardAnimation, index);
              const animStyle = getServiceCardAnimationStyle(index, cardDuration, cardStagger);
              const cardKey = `${card.id || card.card_key}-${cardAnimation}-${animTriggerKey}-${isGlass ? 'glass' : 'default'}`;

              const cardClasses = `${animClass} ${
                isGlass
                  ? `dashboard-card-glass admin-stat-card rounded-2xl p-5 transition-all flex flex-col justify-between group min-h-[130px] no-underline ${
                      showStatisticsChart ? 'cursor-pointer active:scale-[0.99]' : 'cursor-default'
                    } ${
                      isSelected && showStatisticsChart ? 'ring-2 ring-emerald-400/80 shadow-lg' : ''
                    } ${
                      card.card_key === 'total_profit' ? 'ring-1 ring-emerald-300/60' : ''
                    }`
                  : `bg-white admin-stat-card border rounded-xl p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group min-h-[130px] no-underline ${
                      isSelected && showStatisticsChart
                        ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/10'
                        : card.card_key === 'total_profit'
                        ? 'border-emerald-300 ring-1 ring-emerald-200/80 bg-gradient-to-br from-emerald-50/30 via-white to-emerald-50/10 hover:border-emerald-400'
                        : 'border-slate-200 hover:border-blue-400'
                    } ${showStatisticsChart ? 'cursor-pointer' : 'cursor-default'}`
              }`;

              return (
                <div
                  key={cardKey}
                  style={animStyle}
                  onClick={() => {
                    if (showStatisticsChart) {
                      setSelectedCardKey(card.card_key);
                    }
                  }}
                  className={cardClasses}
                  title={showStatisticsChart ? `Click to view ${card.name} in statistics graph` : card.name}
                >
                  {/* Top Row: Title on Left, Icon or Logo on Right */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="text-xs text-slate-600 font-bold tracking-wide group-hover:text-[#0b4da2] transition-colors leading-tight line-clamp-2"
                      title={isCompanyEntity ? selectedSingleCompany.name : card.name}
                    >
                      {isCompanyEntity ? 'REGISTERED COMPANY' : card.name}
                    </span>
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors p-0.5 ${
                        isCompanyEntity && selectedSingleCompany.logo
                          ? 'bg-white border border-slate-200 shadow-2xs'
                          : `${metrics.theme.bg} ${metrics.theme.text}`
                      }`}
                    >
                      {isCompanyEntity && selectedSingleCompany.logo ? (
                        <img
                          src={resolveFileUrl(selectedSingleCompany.logo)}
                          alt={selectedSingleCompany.name}
                          className="w-full h-full object-contain"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <DynamicCardIcon icon={card.icon} size={16} />
                      )}
                    </div>
                  </div>

                  {/* Middle Row: Full Width Value or Company Name */}
                  {isCompanyEntity ? (
                    <div
                      className="font-extrabold tracking-tight text-slate-900 text-sm sm:text-base line-clamp-2 leading-snug my-1 min-h-[44px] flex items-center"
                      title={selectedSingleCompany.name}
                    >
                      {selectedSingleCompany.name}
                    </div>
                  ) : (
                    <div
                      className={`font-bold tracking-tight font-mono my-0.5 ${
                        isCurrency ? 'text-[20px] sm:text-[22px] xl:text-[24px]' : 'text-2xl'
                      } ${metrics.theme.valColor}`}
                    >
                      {metrics.value}
                    </div>
                  )}

                  {/* Bottom Row: Subtitle */}
                  <div className="text-[11px] text-slate-500 mt-1 truncate" title={metrics.sub}>
                    {metrics.sub}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Date-Wise Order & Metric Statistics Chart (Conditional on Statistics Permission) */}
      {showStatisticsChart && (
        <CompanyOrderStatisticsChart
          companies={selectedCardCompanies}
          statCards={visibleStatCards.length > 0 ? visibleStatCards : statCards}
          initialCardKey={selectedCardKey}
        />
      )}

      {/* Main Companies List & Table Card */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {/* Filters */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex-1 relative max-w-md">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search assigned companies by Name, ROC, or Sector..."
              className="w-full bg-white border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-[#0b4da2] focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedSector}
              onChange={(e) => setSelectedSector(e.target.value)}
              className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-700 font-semibold focus:outline-hidden focus:border-[#0b4da2]"
            >
              <option value="ALL">All Sectors ({permittedCompanies.length})</option>
              {SECTOR_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedSector('ALL');
                setSelectedCompanyCardId('ALL');
              }}
              className="p-2 text-slate-500 hover:text-[#0b4da2] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer border-0 bg-transparent"
              title="Reset filters"
            >
              <RotateCcw size={15} />
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 font-bold text-[11px] border-b border-slate-200">
                <th className="py-3 px-4">Employer Company</th>
                <th className="py-3 px-4">ROC / Registration</th>
                <th className="py-3 px-4">Industry Sector</th>
                <th className="py-3 px-4 text-center">Permitted Workers</th>
                <th className="py-3 px-4">Financial Status</th>
                <th className="py-3 px-4">Contact Info</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredCompanies.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <ShieldAlert size={36} className="mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-semibold text-slate-600 m-0">
                      No Companies Found in Assigned Scope
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {searchTerm
                        ? 'Try adjusting your search criteria.'
                        : 'Contact your administrator to grant you access to additional companies.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredCompanies.map((comp) => {
                  const income = getCompanyIncomeWallet(comp);
                  const profit = getCompanyProfitWallet(comp);

                  return (
                    <tr key={comp.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Name & Logo */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 p-1 flex items-center justify-center shrink-0">
                            {comp.logo ? (
                              <img
                                src={resolveFileUrl(comp.logo)}
                                alt={comp.name}
                                className="w-full h-full object-contain"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <Building2 size={18} className="text-slate-400" />
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 text-xs">
                              {comp.name}
                            </div>
                            {comp.tag && (
                              <span className="inline-block mt-0.5 text-[9px] bg-blue-50 text-[#0b4da2] border border-blue-200 px-1.5 py-0.2 rounded font-bold">
                                {comp.tag}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* ROC */}
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700">
                        {comp.roc || 'ROC-PENDING'}
                      </td>

                      {/* Sector */}
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <span className="bg-slate-100 px-2 py-1 rounded-md text-[11px] font-semibold text-slate-700">
                          {comp.sector}
                        </span>
                      </td>

                      {/* Workers */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full text-xs font-bold border border-emerald-200">
                          <Users size={12} />
                          <span>{(comp.totalWorkers || 0).toLocaleString()}</span>
                        </span>
                      </td>

                      {/* Financial Wallets */}
                      <td className="py-3.5 px-4 text-xs font-mono">
                        <div className="text-slate-700">
                          Income: <strong className="text-emerald-700">RM {income.toLocaleString()}</strong>
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Profit: <span className="text-[#0b4da2] font-semibold">RM {profit.toLocaleString()}</span>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <div>{comp.phone || 'Phone: -'}</div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[130px]">
                          {comp.email || 'Email: -'}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {visibleStatCards.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedCompanyCardId(selectedCompanyCardId === String(comp.id) ? 'ALL' : String(comp.id))}
                              className={`px-2.5 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer border ${
                                selectedCompanyCardId === String(comp.id)
                                  ? 'bg-[#0b4da2] text-white border-[#0b4da2] shadow-2xs'
                                  : 'bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-[#0b4da2] border-slate-200'
                              }`}
                              title="Filter cards and metrics to this company"
                            >
                              <Building2 size={12} />
                              <span>{selectedCompanyCardId === String(comp.id) ? 'Active' : 'Filter Cards'}</span>
                            </button>
                          )}

                          <Link
                            href={`/employee/services?company=${encodeURIComponent(comp.id)}`}
                            className="px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-[#0b4da2] text-[11px] font-bold inline-flex items-center gap-1 transition-colors no-underline border border-blue-200"
                            title="Open Service Cards for this Company"
                          >
                            <Sparkles size={12} />
                            <span>Services</span>
                          </Link>

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(comp)}
                              className="p-1.5 text-[#0b4da2] hover:bg-blue-50 rounded-lg transition-colors cursor-pointer border-0 bg-transparent"
                              title="Edit Company Details"
                            >
                              <Edit2 size={14} />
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

      {/* Edit Company Details Modal (guarded by canEdit) */}
      {canEdit && editingCompany && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8">
            <div className="bg-gradient-to-r from-[#072a6b] to-[#0c4da2] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                  <Edit2 size={16} className="text-yellow-400" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold m-0">
                    Edit Company Details
                  </h3>
                  <p className="text-xs text-blue-100 m-0">
                    {editingCompany.name} ({editingCompany.roc})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingCompany(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors border-0"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ROC Registration Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={formRoc}
                    onChange={(e) => setFormRoc(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 font-mono focus:outline-hidden focus:border-[#0b4da2]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Industry Sector *
                  </label>
                  <select
                    value={formSector}
                    onChange={(e) => setFormSector(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2]"
                  >
                    {SECTOR_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Badge / Tag (e.g. VIP, Tier-1)
                  </label>
                  <input
                    type="text"
                    value={formTag}
                    onChange={(e) => setFormTag(e.target.value)}
                    placeholder="e.g. Tier-1, Priority"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Total Permitted Workers
                  </label>
                  <input
                    type="number"
                    value={formWorkers}
                    onChange={(e) => setFormWorkers(Number(e.target.value))}
                    min={0}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Official Phone
                  </label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+60 3-XXXX XXXX"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Official Email
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="contact@company.com"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Registered Office Address
                  </label>
                  <input
                    type="text"
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                    placeholder="Street, Tower, City, State"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={formBankName}
                    onChange={(e) => setFormBankName(e.target.value)}
                    placeholder="e.g. Maybank, CIMB"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Bank Account Number
                  </label>
                  <input
                    type="text"
                    value={formBankAccountNo}
                    onChange={(e) => setFormBankAccountNo(e.target.value)}
                    placeholder="e.g. 5140-XXXX-XXXX"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 font-mono focus:outline-hidden focus:border-[#0b4da2]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Company Description / Operational Scope
                  </label>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Brief background or notes..."
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingCompany(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer border border-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-[#0b4da2] hover:bg-[#083a7c] text-white transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  {isLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
