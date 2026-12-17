'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Wallet,
  Target,
  DollarSign,
  Clock,
  RotateCcw,
  FileSpreadsheet,
  Building2,
  Users,
  Search,
  Plus,
  RefreshCw,
  Printer,
  FileText,
  CreditCard,
  Calendar,
  CheckCircle2,
  AlertCircle,
  X,
  Coins,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  TrendingUp,
  Receipt,
  Download,
  Eye,
  Filter,
  Trash2,
  Edit2,
  Check,
  FileCheck,
  Maximize2,
  ShieldAlert,
} from 'lucide-react';
import * as XLSX from 'xlsx-js-style';
import { getCurrentUser, getMasterAdminUser, AuthUser } from '@/lib/auth';
import { Company } from '@/lib/companies';
import {
  getStoredCompanies,
  fetchCompaniesFromBackend,
  subscribeToCompanyChanges,
} from '@/lib/companyStorage';
import {
  CustomerRecord,
  getStoredCustomers,
  fetchCustomersFromBackend,
  getFileUrl,
} from '@/lib/customerStorage';
import {
  CustomerTargetAmountRecord,
  CustomerDepositAmountRecord,
  CustomerPendingAmountRecord,
  CustomerRefundAmountRecord,
  CustomerCompanyCostRecord,
  getStoredCustomerTargets,
  getStoredCustomerDeposits,
  fetchCustomerDeposits,
  fetchCustomerTargets,
  fetchCustomerPendings,
  fetchCustomerRefunds,
  fetchCustomerCompanyCosts,
  getStoredCustomerPendings,
  getStoredCustomerRefunds,
  getStoredCompanyCosts,
  deleteCustomerDeposit,
} from '@/lib/customerFinanceStorage';
import { ProgramRecord, fetchPrograms, getStoredPrograms } from '@/lib/programStorage';

export type WalletCardKey = 'target' | 'deposit' | 'pending' | 'refund' | 'cost' | 'profit';

interface ForeignCustomerWalletViewProps {
  portalType: 'masteradmin' | 'employee' | 'superadmin';
  baseRoute: string; // e.g. /customers, /masteradmin/customers, or /employee/customers
}

export default function ForeignCustomerWalletView({
  portalType,
  baseRoute,
}: ForeignCustomerWalletViewProps) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);

  // Financial datasets
  const [targets, setTargets] = useState<CustomerTargetAmountRecord[]>([]);
  const [deposits, setDeposits] = useState<CustomerDepositAmountRecord[]>([]);
  const [pendings, setPendings] = useState<CustomerPendingAmountRecord[]>([]);
  const [refunds, setRefunds] = useState<CustomerRefundAmountRecord[]>([]);
  const [costs, setCosts] = useState<CustomerCompanyCostRecord[]>([]);

  // View Mode: 'overview' (Cards + Table below) | 'detail' (Entered by double click: Filter & Table only)
  const [viewMode, setViewMode] = useState<'overview' | 'detail'>('overview');

  // Active Selected Card: Default is 'deposit'
  const [selectedCard, setSelectedCard] = useState<WalletCardKey>('deposit');

  // Filters State: Search, Program, Sector, Year, Date
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState('ALL');
  const [selectedProgramFilter, setSelectedProgramFilter] = useState('ALL');
  const [selectedSectorFilter, setSelectedSectorFilter] = useState('ALL');
  const [selectedYearFilter, setSelectedYearFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Toast notification
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Voucher / Receipt Preview Modal
  const [previewReceipt, setPreviewReceipt] = useState<
    CustomerDepositAmountRecord | CustomerRefundAmountRecord | null
  >(null);
  const [downloadingSlipId, setDownloadingSlipId] = useState<string | number | null>(null);

  type SlipRecord = CustomerDepositAmountRecord | CustomerRefundAmountRecord;

  const isRefundSlip = (rec: SlipRecord): rec is CustomerRefundAmountRecord =>
    (rec as CustomerRefundAmountRecord).refund_amount !== undefined &&
    (rec as CustomerDepositAmountRecord).deposit_amount === undefined;

  const getSlipAmount = (rec: SlipRecord) =>
    Number(isRefundSlip(rec) ? rec.refund_amount : rec.deposit_amount) || 0;

  const getSlipDate = (rec: SlipRecord) => (isRefundSlip(rec) ? rec.refund_date : rec.deposit_date) || '';

  const isPdfSlip = (rec: SlipRecord) => {
    const url = (rec.receipt_url || '').toLowerCase();
    const name = (rec.receipt_filename || '').toLowerCase();
    return url.startsWith('data:application/pdf') || url.split('?')[0].endsWith('.pdf') || name.endsWith('.pdf');
  };

  // Stored slips are served through this app's own /storage proxy, so downloads stay same-origin.
  const getSlipHref = (rec: SlipRecord) => {
    const url = rec.receipt_url || '';
    if (url.startsWith('/storage/')) return url;
    if (url.startsWith('storage/')) return `/${url}`;
    return getFileUrl(url);
  };

  const getSlipFileName = (rec: SlipRecord, mimeType?: string) => {
    if (rec.receipt_filename && /\.[a-z0-9]{2,5}$/i.test(rec.receipt_filename)) return rec.receipt_filename;
    const urlExt = (rec.receipt_url || '').split('?')[0].match(/\.([a-z0-9]{2,5})$/i)?.[1];
    const mimeExt = (mimeType || '').split('/')[1]?.replace('jpeg', 'jpg').replace(/\+.*$/, '');
    const dataExt = (rec.receipt_url || '').match(/^data:[a-z]+\/([a-z0-9.+-]+);/i)?.[1]?.replace('jpeg', 'jpg');
    const ext = urlExt || dataExt || mimeExt || 'jpg';
    const who = String(rec.customer_name || 'customer').trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
    const kind = isRefundSlip(rec) ? 'refund' : 'deposit';
    return `${kind}-slip-${who || 'customer'}-${rec.receipt_no || rec.id}.${ext}`;
  };

  const handleDownloadSlip = async (rec: SlipRecord) => {
    if (!rec.receipt_url) return;
    const href = getSlipHref(rec);
    setDownloadingSlipId(rec.id);
    try {
      const res = await fetch(href);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = getSlipFileName(rec, blob.type);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      // Fall back to opening the file so the user can still save it manually.
      window.open(href, '_blank', 'noopener,noreferrer');
    } finally {
      setDownloadingSlipId(null);
    }
  };

  const renderSlipButtons = (rec: SlipRecord) =>
    rec.receipt_url ? (
      <div className="inline-flex items-center justify-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => setPreviewReceipt(rec)}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded-md border border-blue-200 cursor-pointer whitespace-nowrap"
          title="View slip"
        >
          <Eye size={12} />
          <span>View</span>
        </button>
        <button
          type="button"
          onClick={() => handleDownloadSlip(rec)}
          disabled={downloadingSlipId === rec.id}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-200 cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-wait"
          title="Download slip"
        >
          <Download size={12} />
          <span>{downloadingSlipId === rec.id ? '...' : 'Download'}</span>
        </button>
      </div>
    ) : (
      <span className="text-[11px] text-slate-400">No Slip</span>
    );

  // Double click timer ref
  const clickTimeoutRef = useRef<{ [key: string]: NodeJS.Timeout }>({});

  const showNotification = (type: 'success' | 'error' | 'info', text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Load datasets
  const refreshData = () => {
    setCompanies(getStoredCompanies());
    setCustomers(getStoredCustomers());
    setTargets(getStoredCustomerTargets());
    setDeposits(getStoredCustomerDeposits());
    setPendings(getStoredCustomerPendings());
    setRefunds(getStoredCustomerRefunds());
    setCosts(getStoredCompanyCosts());
    setPrograms(getStoredPrograms());
  };

  useEffect(() => {
    const user =
      portalType === 'masteradmin'
        ? getMasterAdminUser() || getCurrentUser()
        : getCurrentUser();
    setCurrentUser(user);

    refreshData();

    fetchCompaniesFromBackend()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setCompanies(list);
      })
      .catch(() => {});

    fetchCustomersFromBackend()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setCustomers(list);
      })
      .catch(() => {});

    // Load every finance dataset from the database (not just the browser cache), so the
    // wallet cards never show stale or zero totals. Each fetch refreshes the local cache.
    fetchCustomerDeposits()
      .then((list) => {
        if (Array.isArray(list)) setDeposits(list);
      })
      .catch(() => {});
    fetchCustomerTargets()
      .then((list) => {
        if (Array.isArray(list)) setTargets(list);
      })
      .catch(() => {});
    fetchCustomerPendings()
      .then((list) => {
        if (Array.isArray(list)) setPendings(list);
      })
      .catch(() => {});
    fetchCustomerRefunds()
      .then((list) => {
        if (Array.isArray(list)) setRefunds(list);
      })
      .catch(() => {});
    fetchCustomerCompanyCosts()
      .then((list) => {
        if (Array.isArray(list)) setCosts(list);
      })
      .catch(() => {});

    fetchPrograms()
      .then((progList) => {
        if (Array.isArray(progList) && progList.length > 0) setPrograms(progList);
      })
      .catch(() => {});

    const unsubscribe = subscribeToCompanyChanges(refreshData);
    const handleSync = () => refreshData();

    window.addEventListener('customerDepositsUpdated', handleSync);
    window.addEventListener('customerTargetsUpdated', handleSync);
    window.addEventListener('customerPendingsUpdated', handleSync);
    window.addEventListener('customerRefundsUpdated', handleSync);
    window.addEventListener('companyCostsUpdated', handleSync);

    return () => {
      unsubscribe();
      window.removeEventListener('customerDepositsUpdated', handleSync);
      window.removeEventListener('customerTargetsUpdated', handleSync);
      window.removeEventListener('customerPendingsUpdated', handleSync);
      window.removeEventListener('customerRefundsUpdated', handleSync);
      window.removeEventListener('companyCostsUpdated', handleSync);
    };
  }, [portalType]);

  // Company Name helper
  const getCompanyName = (compIdentifier?: string | null) => {
    if (!compIdentifier) return '';
    const match = companies.find(
      (c) =>
        String(c.id).toLowerCase() === String(compIdentifier).toLowerCase() ||
        String(c.name).toLowerCase() === String(compIdentifier).toLowerCase()
    );
    return match ? match.name : compIdentifier;
  };

  // Scope permissions
  const assignedCompanies = useMemo(() => {
    if (!currentUser || !currentUser.assigned_companies) return [];
    return currentUser.assigned_companies;
  }, [currentUser]);

  const scopedCustomers = useMemo(() => {
    if (portalType === 'superadmin') return customers;
    // No assigned companies means no access, never "everything".
    if (assignedCompanies.length === 0) return [];
    if (assignedCompanies.includes('*')) return customers;

    return customers.filter((c) => {
      const cCompId = String(c.company_id || '').toLowerCase().trim();
      return assignedCompanies.some((assigned) => {
        const clean = String(assigned).toLowerCase().trim();
        return clean === cCompId;
      });
    });
  }, [customers, assignedCompanies, portalType]);

  const customerIdSet = useMemo(() => {
    return new Set(scopedCustomers.map((c) => String(c.id)));
  }, [scopedCustomers]);

  // Scoped financial records
  const filteredTargets = useMemo(() => {
    return targets.filter((r) => customerIdSet.has(String(r.customer_id)));
  }, [targets, customerIdSet]);

  const filteredDeposits = useMemo(() => {
    return deposits.filter((r) => customerIdSet.has(String(r.customer_id)));
  }, [deposits, customerIdSet]);

  const filteredPendings = useMemo(() => {
    return pendings.filter((r) => customerIdSet.has(String(r.customer_id)));
  }, [pendings, customerIdSet]);

  const filteredRefunds = useMemo(() => {
    return refunds.filter((r) => customerIdSet.has(String(r.customer_id)));
  }, [refunds, customerIdSet]);

  const filteredCosts = useMemo(() => {
    return costs.filter((r) => customerIdSet.has(String(r.customer_id)));
  }, [costs, customerIdSet]);

  // Per-customer profit rows: Deposit − Refund − Cost
  const profitRows = useMemo(() => {
    const rows = new Map<string, any>();
    const ensureRow = (rec: any) => {
      const key = String(rec.customer_id);
      if (!rows.has(key)) {
        const cust = scopedCustomers.find((c) => String(c.id) === key);
        rows.set(key, {
          id: `profit_${key}`,
          customer_id: rec.customer_id,
          customer_name: cust?.full_name || rec.customer_name || `Customer #${key}`,
          passport_no: cust?.passport_no || rec.passport_no,
          nid_no: cust?.nid_no || rec.nid_no,
          company_id: cust?.company_id || rec.company_id,
          company_name: rec.company_name,
          program_name: cust?.program_name || rec.program_name,
          sector: cust?.working_sector || rec.working_sector || rec.sector,
          deposit_total: 0,
          refund_total: 0,
          cost_total: 0,
          profit_amount: 0,
        });
      }
      return rows.get(key);
    };
    filteredDeposits.forEach((d) => {
      ensureRow(d).deposit_total += Number(d.deposit_amount) || 0;
    });
    filteredRefunds.forEach((r) => {
      ensureRow(r).refund_total += Number(r.refund_amount) || 0;
    });
    filteredCosts.forEach((c) => {
      ensureRow(c).cost_total += Number(c.total_cost_amount) || 0;
    });
    return Array.from(rows.values())
      .map((row) => ({ ...row, profit_amount: row.deposit_total - row.refund_total - row.cost_total }))
      .sort((a, b) => b.profit_amount - a.profit_amount);
  }, [filteredDeposits, filteredRefunds, filteredCosts, scopedCustomers]);

  // Per-customer lookups used by the wallet tables (phone, status, target / deposit / unpaid)
  const customerById = useMemo(() => {
    const map = new Map<string, CustomerRecord>();
    customers.forEach((c) => map.set(String(c.id), c));
    return map;
  }, [customers]);

  const customerBalances = useMemo(() => {
    const map = new Map<string, { target: number; deposit: number; unpaid: number }>();
    const ensure = (id: string | number) => {
      const key = String(id);
      if (!map.has(key)) map.set(key, { target: 0, deposit: 0, unpaid: 0 });
      return map.get(key)!;
    };
    filteredTargets.forEach((t) => {
      ensure(t.customer_id).target += Number(t.target_amount) || 0;
    });
    filteredDeposits.forEach((d) => {
      ensure(d.customer_id).deposit += Number(d.deposit_amount) || 0;
    });
    map.forEach((b) => {
      b.unpaid = Math.max(0, b.target - b.deposit);
    });
    return map;
  }, [filteredTargets, filteredDeposits]);

  const getCustomerBalance = (customerId: string | number) =>
    customerBalances.get(String(customerId)) || { target: 0, deposit: 0, unpaid: 0 };

  const getCustomerPhone = (record: any) =>
    customerById.get(String(record.customer_id))?.phone || record.phone || '—';

  const formatRM = (value: number) =>
    `RM ${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

  const renderCustomerStatus = (customerId: string | number) => {
    const isActive = String(customerById.get(String(customerId))?.status || '').toLowerCase() === 'active';
    return (
      <span
        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
          isActive
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-slate-100 text-slate-600 border-slate-300'
        }`}
      >
        {isActive ? 'Active' : 'Inactive'}
      </span>
    );
  };

  // Totals for top virtual pass cards
  const totals = useMemo(() => {
    const targetAmt = filteredTargets.reduce((sum, t) => sum + (Number(t.target_amount) || 0), 0);
    const depositAmt = filteredDeposits.reduce((sum, d) => sum + (Number(d.deposit_amount) || 0), 0);
    const pendingAmt = filteredPendings.reduce((sum, p) => sum + (Number(p.pending_amount) || 0), 0);
    const refundAmt = filteredRefunds.reduce((sum, r) => sum + (Number(r.refund_amount) || 0), 0);
    const costAmt = filteredCosts.reduce((sum, c) => sum + (Number(c.total_cost_amount) || 0), 0);

    return {
      target: targetAmt,
      deposit: depositAmt,
      pending: pendingAmt,
      refund: refundAmt,
      cost: costAmt,
      // Profit = money kept (deposits − refunds) minus operational / company costs
      profit: depositAmt - refundAmt - costAmt,
    };
  }, [filteredTargets, filteredDeposits, filteredPendings, filteredRefunds, filteredCosts]);

  // Card Configurations
  const cardConfigs: {
    key: WalletCardKey;
    title: string;
    value: number;
    subText: string;
    icon: any;
    colorGrad: string;
    borderRing: string;
    targetRoute: string;
  }[] = [
    {
      key: 'target',
      title: 'Total Target amount',
      value: totals.target,
      subText: `${filteredTargets.length} Targets Defined`,
      icon: Target,
      colorGrad: 'from-[#072d62] via-[#0b4da2] to-[#1e3a8a]',
      borderRing: 'ring-blue-400 border-blue-400',
      targetRoute: `${baseRoute}/target-amount`,
    },
    {
      key: 'deposit',
      title: 'Total deposit amount',
      value: totals.deposit,
      subText: `${filteredDeposits.length} Deposit Entries`,
      icon: DollarSign,
      colorGrad: 'from-[#064e3b] via-[#047857] to-[#0f766e]',
      borderRing: 'ring-emerald-400 border-emerald-400',
      targetRoute: `${baseRoute}/deposit-amount`,
    },
    {
      key: 'refund',
      title: 'Total refund amount',
      value: totals.refund,
      subText: `${filteredRefunds.length} Settled Refunds`,
      icon: RotateCcw,
      colorGrad: 'from-[#4c1d95] via-[#6d28d9] to-[#7c3aed]',
      borderRing: 'ring-purple-400 border-purple-400',
      targetRoute: `${baseRoute}/refund-amount`,
    },
    {
      key: 'cost',
      title: 'Total cost amount',
      value: totals.cost,
      subText: `${filteredCosts.length} Operational Costs`,
      icon: FileSpreadsheet,
      colorGrad: 'from-[#831843] via-[#be185d] to-[#db2777]',
      borderRing: 'ring-pink-400 border-pink-400',
      targetRoute: `${baseRoute}/company-cost`,
    },
    {
      key: 'pending',
      title: 'Total pending amount',
      value: totals.pending,
      subText: `${filteredPendings.length} Outstanding Dues`,
      icon: Clock,
      colorGrad: 'from-[#78350f] via-[#b45309] to-[#d97706]',
      borderRing: 'ring-amber-400 border-amber-400',
      targetRoute: `${baseRoute}/pending-amount`,
    },
    {
      key: 'profit',
      title: 'Total profit amount',
      value: totals.profit,
      subText: `${profitRows.length} Customers • Deposit − Refund − Cost`,
      icon: TrendingUp,
      colorGrad:
        totals.profit < 0
          ? 'from-[#7f1d1d] via-[#b91c1c] to-[#dc2626]'
          : 'from-[#134e4a] via-[#0f766e] to-[#14b8a6]',
      borderRing: totals.profit < 0 ? 'ring-red-400 border-red-400' : 'ring-teal-400 border-teal-400',
      targetRoute: `${baseRoute}/company-cost`,
    },
  ];

  const activeCardConfig = useMemo(() => {
    return cardConfigs.find((c) => c.key === selectedCard) || cardConfigs[1];
  }, [cardConfigs, selectedCard]);

  // Single click: select card and update table below | Double click: enter dedicated detail view
  const handleCardClick = (cardKey: WalletCardKey) => {
    if (clickTimeoutRef.current[cardKey]) {
      clearTimeout(clickTimeoutRef.current[cardKey]);
      delete clickTimeoutRef.current[cardKey];
      // Double click! Enter into this card's inner sub-page with table & filters only
      setSelectedCard(cardKey);
      setViewMode('detail');
      return;
    }

    clickTimeoutRef.current[cardKey] = setTimeout(() => {
      // Single click: switch card and update table below
      setSelectedCard(cardKey);
      delete clickTimeoutRef.current[cardKey];
    }, 280);
  };

  // Directly enter detail view for a specific card
  const enterCardDetail = (cardKey: WalletCardKey) => {
    setSelectedCard(cardKey);
    setViewMode('detail');
  };

  // Delete deposit record
  const handleDeleteDeposit = async (id: string | number) => {
    if (!window.confirm('Are you sure you want to delete this deposit record?')) {
      return;
    }
    try {
      await deleteCustomerDeposit(id);
      showNotification('success', 'Deposit record deleted successfully.');
      refreshData();
    } catch (err) {
      console.error(err);
      showNotification('error', 'Failed to delete record.');
    }
  };

  // Unique Filter Options
  const uniquePrograms = useMemo(() => {
    const set = new Set<string>();
    programs.forEach((p) => {
      if (p.name) set.add(p.name);
    });
    customers.forEach((c) => {
      if (c.program_name) set.add(c.program_name);
    });
    deposits.forEach((d) => {
      if (d.program_name) set.add(d.program_name);
    });
    return Array.from(set).sort();
  }, [programs, customers, deposits]);

  const uniqueSectors = useMemo(() => {
    const set = new Set<string>();
    customers.forEach((c) => {
      if (c.working_sector) set.add(c.working_sector);
    });
    companies.forEach((comp) => {
      if (comp.sector) set.add(comp.sector);
    });
    deposits.forEach((d) => {
      if (d.sector) set.add(d.sector);
    });
    return Array.from(set).sort();
  }, [customers, companies, deposits]);

  const uniqueYears = useMemo(() => {
    const set = new Set<string>();
    ['2027', '2026', '2025', '2024', '2023'].forEach((y) => set.add(y));
    deposits.forEach((d) => {
      if (d.deposit_date) {
        const y = new Date(d.deposit_date).getFullYear();
        if (!isNaN(y)) set.add(String(y));
      }
    });
    targets.forEach((t) => {
      if (t.target_year) set.add(String(t.target_year));
      else if (t.target_date) {
        const y = new Date(t.target_date).getFullYear();
        if (!isNaN(y)) set.add(String(y));
      }
    });
    return Array.from(set).sort().reverse();
  }, [deposits, targets]);

  /** Companies that own at least one customer visible to this user. */
  const companyFilterOptions = useMemo(() => {
    const visibleCompanyIds = new Set(
      scopedCustomers.map((c) => String(c.company_id || '').toLowerCase().trim()).filter(Boolean)
    );
    return companies
      .filter((c) => visibleCompanyIds.has(String(c.id).toLowerCase().trim()))
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  }, [companies, scopedCustomers]);

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
      selectedCompanyFilter !== 'ALL' ||
      selectedProgramFilter !== 'ALL' ||
      selectedSectorFilter !== 'ALL' ||
      selectedYearFilter !== 'ALL' ||
      dateFrom ||
      dateTo
  );

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedCompanyFilter('ALL');
    setSelectedProgramFilter('ALL');
    setSelectedSectorFilter('ALL');
    setSelectedYearFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  // Master Filtered Records depending on active Card & Multi-Criteria Filters
  const activeRecords = useMemo(() => {
    let list: any[] = [];
    if (selectedCard === 'target') list = filteredTargets;
    else if (selectedCard === 'deposit') list = filteredDeposits;
    else if (selectedCard === 'pending') list = filteredPendings;
    else if (selectedCard === 'refund') list = filteredRefunds;
    else if (selectedCard === 'cost') list = filteredCosts;
    else if (selectedCard === 'profit') list = profitRows;

    return list.filter((item) => {
      // 1. Search Query
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim();
        const matchSearch =
          String(item.customer_name || '').toLowerCase().includes(q) ||
          String(item.passport_no || '').toLowerCase().includes(q) ||
          String(item.nid_no || '').toLowerCase().includes(q) ||
          String(customerById.get(String(item.customer_id))?.phone || '').toLowerCase().includes(q) ||
          String(item.company_name || '').toLowerCase().includes(q) ||
          String(item.company_id || '').toLowerCase().includes(q) ||
          String(item.receipt_no || item.invoice_no || '').toLowerCase().includes(q) ||
          String(item.purpose || item.target_category || item.category || '').toLowerCase().includes(q) ||
          String(item.bank_name || '').toLowerCase().includes(q) ||
          String(item.deposited_by || '').toLowerCase().includes(q);
        if (!matchSearch) return false;
      }

      // Company Filter
      if (selectedCompanyFilter !== 'ALL') {
        const targetCompany = selectedCompanyFilter.toLowerCase().trim();
        const cust = scopedCustomers.find((c) => String(c.id) === String(item.customer_id));
        const recordCompany = String(item.company_id || '').toLowerCase().trim();
        const custCompany = String(cust?.company_id || '').toLowerCase().trim();
        if (recordCompany !== targetCompany && custCompany !== targetCompany) {
          return false;
        }
      }

      // 2. Program Filter
      if (selectedProgramFilter !== 'ALL') {
        const prog = String(item.program_name || item.program_id || '').toLowerCase();
        const cust = scopedCustomers.find((c) => String(c.id) === String(item.customer_id));
        const custProg = String(cust?.program_name || cust?.program_id || '').toLowerCase();
        const targetProg = selectedProgramFilter.toLowerCase();
        if (!prog.includes(targetProg) && !custProg.includes(targetProg)) {
          return false;
        }
      }

      // 3. Sector Filter
      if (selectedSectorFilter !== 'ALL') {
        const sec = String(item.sector || '').toLowerCase();
        const cust = scopedCustomers.find((c) => String(c.id) === String(item.customer_id));
        const custSec = String(cust?.working_sector || '').toLowerCase();
        const targetSec = selectedSectorFilter.toLowerCase();
        if (sec !== targetSec && custSec !== targetSec) {
          return false;
        }
      }

      // Profit rows are per-customer totals with no single date, so year/date filters don't apply.
      if (selectedCard === 'profit') {
        return true;
      }

      // 4. Year Filter
      if (selectedYearFilter !== 'ALL') {
        const dateStr =
          item.deposit_date ||
          item.refund_date ||
          item.target_date ||
          item.expense_date ||
          item.due_date ||
          item.created_at ||
          '';
        const yearStr = item.target_year
          ? String(item.target_year)
          : dateStr
          ? String(new Date(dateStr).getFullYear())
          : '';
        if (yearStr !== selectedYearFilter) {
          return false;
        }
      }

      // 5. Date-wise Filter
      const recordDate =
        item.deposit_date ||
        item.refund_date ||
        item.expense_date ||
        item.target_date ||
        item.due_date ||
        (item.created_at ? item.created_at.slice(0, 10) : '');

      if (dateFrom && recordDate) {
        if (recordDate < dateFrom) return false;
      }
      if (dateTo && recordDate) {
        if (recordDate > dateTo) return false;
      }

      return true;
    });
  }, [
    selectedCard,
    filteredTargets,
    filteredDeposits,
    filteredPendings,
    filteredRefunds,
    filteredCosts,
    profitRows,
    searchTerm,
    selectedCompanyFilter,
    selectedProgramFilter,
    selectedSectorFilter,
    selectedYearFilter,
    dateFrom,
    dateTo,
    scopedCustomers,
    customerById,
  ]);

  // Export Table to Excel
  const handleExportExcel = () => {
    if (activeRecords.length === 0) {
      alert('No records available to export.');
      return;
    }
    const money = (value: unknown) => Number(value || 0).toFixed(2);
    const statusLabel = (customerId: string | number) =>
      String(customerById.get(String(customerId))?.status || '').toLowerCase() === 'active' ? 'Active' : 'Inactive';

    // Same columns, in the same order, as the table shown for the selected card
    const cleanData = activeRecords.map((r: any, idx) => {
      const balance = getCustomerBalance(r.customer_id);
      const base: Record<string, string | number> = {
        SL: idx + 1,
        'Customer Name': r.customer_name || '—',
        'Customer ID': r.customer_id,
        'Passport / NID': r.passport_no || r.nid_no || '—',
        'Phone No': getCustomerPhone(r),
        Company: r.company_name || getCompanyName(r.company_id) || '—',
      };

      if (selectedCard === 'deposit') {
        return {
          ...base,
          Program: r.program_name || '—',
          Sector: r.working_sector || r.sector || '—',
          'Target Amount (RM)': money(balance.target),
          'Deposit Amount (RM)': money(r.deposit_amount),
          'Unpaid Amount (RM)': money(balance.unpaid),
          'Deposit Date': r.deposit_date || '—',
          'Purpose (Document)': r.purpose || 'Deposit Payment',
          'Bank / Method': [r.bank_name, r.payment_method].filter(Boolean).join(' / ') || '—',
          Status: statusLabel(r.customer_id),
        };
      }
      if (selectedCard === 'target') {
        return {
          ...base,
          'Target Category': r.target_category || 'Migration Goal',
          'Target Amount (RM)': money(r.target_amount),
          'Deposit Amount (RM)': money(balance.deposit),
          'Unpaid Amount (RM)': money(balance.unpaid),
          'Target Year / Date': r.target_year ? `Year ${r.target_year}` : r.target_date || '—',
          'Payment Terms': r.payment_terms || 'Full Upfront Payment',
          Status: statusLabel(r.customer_id),
        };
      }
      if (selectedCard === 'pending') {
        return {
          ...base,
          'Target Amount (RM)': money(r.target_amount),
          'Deposit Amount (RM)': money(r.total_deposited),
          'Unpaid Amount (RM)': money(r.pending_amount),
          'Due Date / Category': r.due_date || r.category || 'Upon Visa Approval',
          Status: statusLabel(r.customer_id),
        };
      }
      if (selectedCard === 'refund') {
        return {
          ...base,
          'Refund Amount (RM)': money(r.refund_amount),
          'Refund Date': r.refund_date || '—',
          'Payment Method': r.payment_method || 'Bank Transfer',
          'Refund Reason / Purpose': r.purpose || 'Visa Rejection Refund',
          Status: statusLabel(r.customer_id),
        };
      }
      if (selectedCard === 'cost') {
        return {
          ...base,
          'Cost Category': r.expense_category || 'Operational Processing Fee',
          'Total Cost (RM)': money(r.total_cost_amount),
          'Expense Date': r.expense_date || '—',
          'Payment Source': r.payment_source || 'Company Operations',
          Status: statusLabel(r.customer_id),
        };
      }
      return {
        ...base,
        'Deposit (RM)': money(r.deposit_total),
        'Refund (RM)': money(r.refund_total),
        'Cost (RM)': money(r.cost_total),
        'Profit (RM)': money(r.profit_amount),
        Status: statusLabel(r.customer_id),
      };
    });

    const ws = XLSX.utils.json_to_sheet(cleanData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Wallet_${selectedCard.toUpperCase()}`);
    XLSX.writeFile(wb, `foreign_customer_wallet_${selectedCard}_${Date.now()}.xlsx`);
  };

  // Reusable Filter Bar Component
  const renderFilterToolbar = () => (
    <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs space-y-3">
      {/* Row 1: Search, Company and Export */}
      <div className="flex flex-col md:flex-row md:items-center gap-2">
        {/* Search Box */}
        <div className="relative flex-1 min-w-0">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by worker name, passport, company, receipt, purpose..."
            className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white shadow-2xs"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Company Dropdown */}
          <div className="flex-1 md:w-56 min-w-0">
            <select
              value={selectedCompanyFilter}
              onChange={(e) => setSelectedCompanyFilter(e.target.value)}
              className="w-full min-w-0 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500 focus:bg-white shadow-2xs cursor-pointer"
            >
              <option value="ALL">All Companies</option>
              {companyFilterOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Export to Excel */}
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors cursor-pointer border-0 whitespace-nowrap shrink-0"
            title="Export the filtered records to Excel"
          >
            <FileSpreadsheet size={14} />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Row 2: Program, Sector, Year, Date range */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 items-end">
        {/* Program Dropdown */}
        <select
          value={selectedProgramFilter}
          onChange={(e) => setSelectedProgramFilter(e.target.value)}
          className="w-full min-w-0 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500 focus:bg-white shadow-2xs cursor-pointer"
        >
          <option value="ALL">All Programs</option>
          {uniquePrograms.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        {/* Sector Dropdown */}
        <select
          value={selectedSectorFilter}
          onChange={(e) => setSelectedSectorFilter(e.target.value)}
          className="w-full min-w-0 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500 focus:bg-white shadow-2xs cursor-pointer"
        >
          <option value="ALL">All Sectors</option>
          {uniqueSectors.map((sec) => (
            <option key={sec} value={sec}>
              {sec}
            </option>
          ))}
        </select>

        {/* Year Dropdown */}
        <select
          value={selectedYearFilter}
          onChange={(e) => setSelectedYearFilter(e.target.value)}
          className="w-full min-w-0 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-500 focus:bg-white shadow-2xs cursor-pointer font-mono"
        >
          <option value="ALL">All Years</option>
          {uniqueYears.map((y) => (
            <option key={y} value={y}>
              Year {y}
            </option>
          ))}
        </select>

        {/* Date-wise Filter: From Date */}
        <label className="flex items-center gap-1.5 min-w-0 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase shrink-0">From</span>
          <input
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full min-w-0 text-xs bg-transparent border-0 focus:outline-none font-mono text-slate-700 p-0"
          />
        </label>

        {/* Date-wise Filter: To Date */}
        <label className="flex items-center gap-1.5 min-w-0 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase shrink-0">To</span>
          <input
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full min-w-0 text-xs bg-transparent border-0 focus:outline-none font-mono text-slate-700 p-0"
          />
        </label>

        {/* Reset Filters Button */}
        <button
          type="button"
          onClick={resetFilters}
          disabled={!hasActiveFilters}
          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          title="Clear all active filters"
        >
          <X size={12} />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );

  // Reusable Records Table
  const renderRecordsTable = () => (
    <div className="space-y-4">
      {/* 1. DEPOSIT AMOUNT TABLE */}
      {selectedCard === 'deposit' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/50">
            <div className="flex items-center gap-2">
              <DollarSign size={16} className="text-emerald-600" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 m-0">
                Customer Deposit Records ({activeRecords.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => router.push(`${baseRoute}/deposit-amount`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
            >
              <Plus size={13} />
              <span>Record New Deposit</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 w-12 text-center">SL</th>
                  <th className="py-3 px-4 min-w-[200px]">Customer / Worker</th>
                  <th className="py-3 px-4 min-w-[130px]">Passport / NID</th>
                  <th className="py-3 px-4 min-w-[130px]">Phone No</th>
                  <th className="py-3 px-4 min-w-[180px]">Company</th>
                  <th className="py-3 px-4 min-w-[160px]">Program &amp; Sector</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Target Amount (RM)</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Deposit Amount (RM)</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Unpaid Amount (RM)</th>
                  <th className="py-3 px-4 min-w-[110px]">Deposit Date</th>
                  <th className="py-3 px-4 min-w-[150px]">Purpose (Document)</th>
                  <th className="py-3 px-4 min-w-[140px]">Bank / Method</th>
                  <th className="py-3 px-4 min-w-[170px] text-center">Voucher Slip</th>
                  <th className="py-3 px-4 min-w-[120px] text-center">Status</th>
                  <th className="py-3 px-4 text-right min-w-[90px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeRecords.length === 0 ? (
                  <tr>
                    <td colSpan={15} className="py-12 text-center text-slate-400 text-xs">
                      No customer deposit records found matching your filters.
                    </td>
                  </tr>
                ) : (
                  activeRecords.map((r: CustomerDepositAmountRecord, idx) => (
                    <tr key={r.id || idx} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-center font-mono text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{r.customer_name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">ID: {r.customer_id}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                        {r.passport_no || r.nid_no || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{getCustomerPhone(r)}</td>
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {r.company_name || getCompanyName(r.company_id) || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800 font-semibold">{r.program_name || '—'}</div>
                        <div className="text-[10px] text-indigo-600">{r.working_sector || r.sector || '—'}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-blue-900">
                        {formatRM(getCustomerBalance(r.customer_id).target)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                        RM {Number(r.deposit_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-amber-700">
                        {formatRM(getCustomerBalance(r.customer_id).unpaid)}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {r.deposit_date}
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">
                        {r.purpose || 'Deposit Payment'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{r.bank_name || '—'}</div>
                        <div className="text-[10px] text-slate-400">{r.payment_method}</div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        {renderSlipButtons(r)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {renderCustomerStatus(r.customer_id)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1 justify-end">
                          <button
                            type="button"
                            onClick={() => router.push(`${baseRoute}/deposit-amount?customerId=${r.customer_id}`)}
                            title="Edit / View in Deposit Page"
                            className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-md transition-colors cursor-pointer border-0 bg-transparent"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDeposit(r.id)}
                            title="Delete Deposit Record"
                            className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer border-0 bg-transparent"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. TARGET AMOUNT TABLE */}
      {selectedCard === 'target' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/50">
            <div className="flex items-center gap-2">
              <Target size={16} className="text-blue-600" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 m-0">
                Target Amount Ledger &bull; Customer Goal Budgets ({activeRecords.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => router.push(`${baseRoute}/target-amount`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
            >
              <Plus size={13} />
              <span>Manage Targets</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 w-12 text-center">SL</th>
                  <th className="py-3 px-4 min-w-[200px]">Customer / Worker</th>
                  <th className="py-3 px-4 min-w-[130px]">Passport / NID</th>
                  <th className="py-3 px-4 min-w-[130px]">Phone No</th>
                  <th className="py-3 px-4 min-w-[180px]">Company</th>
                  <th className="py-3 px-4 min-w-[150px]">Target Category</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Target Amount (RM)</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Deposit Amount (RM)</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Unpaid Amount (RM)</th>
                  <th className="py-3 px-4 min-w-[110px]">Target Year / Date</th>
                  <th className="py-3 px-4 min-w-[140px]">Payment Terms</th>
                  <th className="py-3 px-4 min-w-[120px] text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeRecords.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-slate-400 text-xs">
                      No target amount records found matching your filters.
                    </td>
                  </tr>
                ) : (
                  activeRecords.map((t: CustomerTargetAmountRecord, idx) => (
                    <tr key={t.id || idx} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-center font-mono text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{t.customer_name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">ID: {t.customer_id}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                        {t.passport_no || t.nid_no || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{getCustomerPhone(t)}</td>
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {t.company_name || getCompanyName(t.company_id) || '—'}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {t.target_category || 'Migration Goal'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-blue-900">
                        RM {Number(t.target_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700">
                        {formatRM(getCustomerBalance(t.customer_id).deposit)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-amber-700">
                        {formatRM(getCustomerBalance(t.customer_id).unpaid)}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {t.target_year ? `Year ${t.target_year}` : t.target_date || '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {t.payment_terms || 'Full Upfront Payment'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {renderCustomerStatus(t.customer_id)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. PENDING AMOUNT TABLE */}
      {selectedCard === 'pending' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/50">
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-amber-600" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 m-0">
                Pending Balance &bull; Outstanding Dues Ledger ({activeRecords.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => router.push(`${baseRoute}/pending-amount`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors cursor-pointer"
            >
              <Eye size={13} />
              <span>Full Pending Dues Page</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 w-12 text-center">SL</th>
                  <th className="py-3 px-4 min-w-[200px]">Customer / Worker</th>
                  <th className="py-3 px-4 min-w-[130px]">Passport / NID</th>
                  <th className="py-3 px-4 min-w-[130px]">Phone No</th>
                  <th className="py-3 px-4 min-w-[180px]">Company</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Target Amount (RM)</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Deposit Amount (RM)</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Unpaid Amount (RM)</th>
                  <th className="py-3 px-4 min-w-[120px]">Due Date / Category</th>
                  <th className="py-3 px-4 min-w-[110px] text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeRecords.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400 text-xs">
                      No pending due records found matching your filters.
                    </td>
                  </tr>
                ) : (
                  activeRecords.map((p: CustomerPendingAmountRecord, idx) => (
                    <tr key={p.id || idx} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-center font-mono text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{p.customer_name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">ID: {p.customer_id}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                        {p.passport_no || p.nid_no || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{getCustomerPhone(p)}</td>
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {p.company_name || getCompanyName(p.company_id) || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600">
                        RM {Number(p.target_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700 font-semibold">
                        RM {Number(p.total_deposited || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-amber-800">
                        RM {Number(p.pending_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {p.due_date || p.category || 'Upon Visa Approval'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {renderCustomerStatus(p.customer_id)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. REFUND AMOUNT TABLE */}
      {selectedCard === 'refund' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/50">
            <div className="flex items-center gap-2">
              <RotateCcw size={16} className="text-purple-600" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 m-0">
                Customer Refund Records &bull; Reversal Ledger ({activeRecords.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => router.push(`${baseRoute}/refund-amount`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg transition-colors cursor-pointer"
            >
              <Plus size={13} />
              <span>Record New Refund</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 w-12 text-center">SL</th>
                  <th className="py-3 px-4 min-w-[200px]">Customer / Worker</th>
                  <th className="py-3 px-4 min-w-[130px]">Passport / NID</th>
                  <th className="py-3 px-4 min-w-[130px]">Phone No</th>
                  <th className="py-3 px-4 min-w-[180px]">Company</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Refund Amount (RM)</th>
                  <th className="py-3 px-4 min-w-[110px]">Refund Date</th>
                  <th className="py-3 px-4 min-w-[140px]">Payment Method</th>
                  <th className="py-3 px-4 min-w-[180px]">Refund Reason / Purpose</th>
                  <th className="py-3 px-4 min-w-[170px] text-center">Refund Slip</th>
                  <th className="py-3 px-4 min-w-[110px] text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeRecords.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-400 text-xs">
                      No customer refund records found matching your filters.
                    </td>
                  </tr>
                ) : (
                  activeRecords.map((rf: CustomerRefundAmountRecord, idx) => (
                    <tr key={rf.id || idx} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-center font-mono text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{rf.customer_name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">ID: {rf.customer_id}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                        {rf.passport_no || rf.nid_no || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{getCustomerPhone(rf)}</td>
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {rf.company_name || getCompanyName(rf.company_id) || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-purple-700">
                        RM {Number(rf.refund_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {rf.refund_date}
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">
                        {rf.payment_method || 'Bank Transfer'}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {rf.purpose || 'Visa Rejection Refund'}
                      </td>
                      <td className="py-3 px-4 text-center">{renderSlipButtons(rf)}</td>
                      <td className="py-3 px-4 text-center">
                        {renderCustomerStatus(rf.customer_id)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. TOTAL COST AMOUNT TABLE */}
      {selectedCard === 'cost' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
            <div className="flex items-center gap-2 min-w-0">
              <FileSpreadsheet size={16} className="text-pink-600 shrink-0" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 m-0">
                Operational &amp; Company Cost Records ({activeRecords.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => router.push(`${baseRoute}/company-cost`)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold text-pink-700 bg-pink-50 hover:bg-pink-100 border border-pink-200 rounded-lg transition-colors cursor-pointer w-full sm:w-auto shrink-0"
              title="Open Add Company Cost Page"
            >
              <Plus size={13} />
              <span>Add Cost</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 w-12 text-center">SL</th>
                  <th className="py-3 px-4 min-w-[200px]">Customer / Worker</th>
                  <th className="py-3 px-4 min-w-[130px]">Passport / NID</th>
                  <th className="py-3 px-4 min-w-[130px]">Phone No</th>
                  <th className="py-3 px-4 min-w-[180px]">Company</th>
                  <th className="py-3 px-4 min-w-[160px]">Cost Category</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Total Cost (RM)</th>
                  <th className="py-3 px-4 min-w-[110px]">Expense Date</th>
                  <th className="py-3 px-4 min-w-[140px]">Payment Source</th>
                  <th className="py-3 px-4 min-w-[110px] text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeRecords.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400 text-xs">
                      No operational company cost records found matching your filters.
                    </td>
                  </tr>
                ) : (
                  activeRecords.map((cs: CustomerCompanyCostRecord, idx) => (
                    <tr key={cs.id || idx} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-center font-mono text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{cs.customer_name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">ID: {cs.customer_id}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                        {cs.passport_no || cs.nid_no || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{getCustomerPhone(cs)}</td>
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {cs.company_name || getCompanyName(cs.company_id) || '—'}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {cs.expense_category || 'Operational Processing Fee'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-pink-700">
                        RM {Number(cs.total_cost_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {cs.expense_date}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {cs.payment_source || 'Company Operations'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {renderCustomerStatus(cs.customer_id)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. TOTAL PROFIT AMOUNT TABLE (per customer: Deposit − Refund − Cost) */}
      {selectedCard === 'profit' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/50">
            <div className="flex items-center gap-2 min-w-0">
              <TrendingUp size={16} className="text-teal-600 shrink-0" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 m-0">
                Customer Profit Breakdown ({activeRecords.length})
              </h3>
            </div>
            <span className="text-[11px] text-slate-500 font-medium">
              Profit = Deposit − Refund − Cost
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 w-12 text-center">SL</th>
                  <th className="py-3 px-4 min-w-[200px]">Customer / Worker</th>
                  <th className="py-3 px-4 min-w-[130px]">Passport / NID</th>
                  <th className="py-3 px-4 min-w-[130px]">Phone No</th>
                  <th className="py-3 px-4 min-w-[180px]">Company</th>
                  <th className="py-3 px-4 min-w-[120px] text-right">Deposit (RM)</th>
                  <th className="py-3 px-4 min-w-[120px] text-right">Refund (RM)</th>
                  <th className="py-3 px-4 min-w-[120px] text-right">Cost (RM)</th>
                  <th className="py-3 px-4 min-w-[130px] text-right">Profit (RM)</th>
                  <th className="py-3 px-4 min-w-[110px] text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeRecords.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400 text-xs">
                      No customer profit data found matching your filters.
                    </td>
                  </tr>
                ) : (
                  activeRecords.map((row: any, idx) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-center font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{row.customer_name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">ID: {row.customer_id}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                        {row.passport_no || row.nid_no || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{getCustomerPhone(row)}</td>
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {row.company_name || getCompanyName(row.company_id) || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700">
                        {Number(row.deposit_total).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-purple-700">
                        {Number(row.refund_total).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-pink-700">
                        {Number(row.cost_total).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold ${
                          row.profit_amount < 0 ? 'text-red-600' : 'text-teal-700'
                        }`}
                      >
                        {Number(row.profit_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-center">{renderCustomerStatus(row.customer_id)}</td>
                    </tr>
                  ))
                )}
              </tbody>
              {activeRecords.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 border-t-2 border-slate-200 font-bold text-slate-800">
                    <td colSpan={5} className="py-3 px-4 text-right uppercase text-[11px] tracking-wider">
                      Total
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-700">
                      {activeRecords.reduce((sum: number, r: any) => sum + r.deposit_total, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-purple-700">
                      {activeRecords.reduce((sum: number, r: any) => sum + r.refund_total, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-pink-700">
                      {activeRecords.reduce((sum: number, r: any) => sum + r.cost_total, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-teal-800">
                      {activeRecords.reduce((sum: number, r: any) => sum + r.profit_amount, 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}
    </div>
  );

  if (portalType === 'employee' && currentUser && currentUser.module_permissions?.customers?.wallet === false) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs max-w-lg mx-auto my-12">
        <ShieldAlert size={48} className="mx-auto text-amber-500 mb-3" />
        <h2 className="text-base font-bold text-slate-800 m-0">Access Restricted</h2>
        <p className="text-xs text-slate-500 mt-2 mb-0">
          You do not have permission to access the Foreign Customer Wallet. Please contact your Super Administrator or Master Administrator to grant access.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-full min-w-0 pb-12">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-xl border flex items-center gap-3 text-xs animate-in slide-in-from-bottom-5 duration-200 ${
            toastMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : toastMsg.type === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-blue-50 border-blue-300 text-blue-900'
          }`}
        >
          {toastMsg.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : toastMsg.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          ) : (
            <Clock className="w-5 h-5 text-blue-600 shrink-0" />
          )}
          <span className="font-bold">{toastMsg.text}</span>
          <button
            onClick={() => setToastMsg(null)}
            className="ml-auto text-slate-400 hover:text-slate-700 border-0 bg-transparent cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* =========================================================================
          MODE 1: OVERVIEW SCREEN (5 Virtual Pass Cards + Filter + Table Below)
          - Cards on top
          - Filter bar below cards
          - Table below filters
          - Single click on cards updates table in-page
          - Double click on cards enters full detail sub-page view
          ========================================================================= */}
      {viewMode === 'overview' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Header Bar with Action Buttons */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-tr from-[#072d62] to-[#0b4da2] text-white flex items-center justify-center shadow-xs">
                  <Wallet size={20} />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-slate-900 m-0">
                    Foreign Customer Wallet
                  </h1>
                  <p className="text-xs text-slate-500 m-0 mt-0.5">
                    Centralized financial repository &bull; Single click updates table below &bull; Double click opens dedicated page.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-2.5 w-full xl:w-auto shrink-0">
              {/* 1. Deposit Amount Button */}
              <button
                type="button"
                onClick={() => router.push(`${baseRoute}/deposit-amount`)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl whitespace-nowrap bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer border-0"
                title="Open Record Deposit Amount Page"
              >
                <Plus size={15} />
                <span>Deposit Amount</span>
              </button>

              {/* 2. Refund Amount Button */}
              <button
                type="button"
                onClick={() => router.push(`${baseRoute}/refund-amount`)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl whitespace-nowrap bg-purple-600 hover:bg-purple-700 text-white shadow-xs transition-colors cursor-pointer border-0"
                title="Open Record Refund Amount Page"
              >
                <RotateCcw size={15} />
                <span>Refund Amount</span>
              </button>

              {/* 3. Add Cost Button */}
              <button
                type="button"
                onClick={() => router.push(`${baseRoute}/company-cost`)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl whitespace-nowrap bg-pink-600 hover:bg-pink-700 text-white shadow-xs transition-colors cursor-pointer border-0"
                title="Open Add Company Cost Page"
              >
                <Plus size={15} />
                <span>Add Cost</span>
              </button>

              {/* 4. Refresh Data */}
              <button
                type="button"
                onClick={refreshData}
                className="shrink-0 inline-flex items-center justify-center p-2 border border-slate-300 rounded-xl hover:bg-slate-50 text-slate-600 transition-colors shadow-2xs cursor-pointer bg-white"
                title="Refresh All Records"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          {/* 5 VIRTUAL PASS CARDS (Employee Panel Wallet Style, 3 per row on Desktop) */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-3 px-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-700 m-0">
                  Foreign Customer Wallet Passes (Click to filter list &bull; Double click to expand)
                </h2>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                Active Filter:{' '}
                <strong className="text-blue-700 uppercase font-mono font-bold">{selectedCard}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
              {cardConfigs.map((c) => {
                const Icon = c.icon;
                const isSelected = selectedCard === c.key;

                return (
                  <div
                    key={c.key}
                    onClick={() => handleCardClick(c.key)}
                    onDoubleClick={() => enterCardDetail(c.key)}
                    title="Single click to update table below • Double click to view full page"
                    className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${c.colorGrad} text-white p-5 shadow-lg flex flex-col justify-between h-full min-h-[220px] min-w-0 border cursor-pointer transition-all duration-300 group select-none ${
                      isSelected
                        ? `ring-4 ${c.borderRing} shadow-2xl border-white/40`
                        : 'border-white/20 hover:shadow-xl hover:-translate-y-0.5 opacity-90 hover:opacity-100'
                    }`}
                  >
                    {/* Background Watermark Icon */}
                    <div className="absolute -right-6 -bottom-6 opacity-10 pointer-events-none">
                      <Icon className="w-44 h-44 text-white" />
                    </div>
                    <div className="absolute top-0 right-0 w-36 h-36 bg-gradient-to-bl from-white/20 to-transparent rounded-bl-full pointer-events-none" />

                    {/* Top Row: "Foreign customer wallet" & Status */}
                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 shrink-0 rounded-lg bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
                          <Coins className="w-4 h-4 text-amber-300" />
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-blue-100/90 font-bold">
                            Foreign customer wallet
                          </div>
                          <div className="text-xs font-semibold text-white tracking-wide capitalize truncate">
                            {c.title}
                          </div>
                        </div>
                      </div>

                      <div
                        className={`shrink-0 flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          isSelected
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'bg-white/15 border border-white/25 text-white'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check size={11} className="text-emerald-600 stroke-[3]" />
                            <span>Selected</span>
                          </>
                        ) : (
                          <>
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                            <span>Active</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Middle EMV Chip Pattern & Subtitle */}
                    <div className="relative z-10 my-3">
                      <div className="w-9 h-6 rounded bg-gradient-to-tr from-amber-400 via-amber-200 to-amber-400 border border-amber-500/40 shadow-xs relative overflow-hidden mb-2">
                        <div className="w-full h-[1px] bg-amber-600/40 absolute top-2" />
                        <div className="w-full h-[1px] bg-amber-600/40 absolute bottom-2" />
                        <div className="h-full w-[1px] bg-amber-600/40 absolute left-2.5" />
                        <div className="h-full w-[1px] bg-amber-600/40 absolute right-2.5" />
                      </div>
                      <div className="text-xs font-mono tracking-widest text-white/90 font-bold drop-shadow-xs truncate">
                        {c.subText}
                      </div>
                    </div>

                    {/* Bottom Row: Balance & Action */}
                    <div className="relative z-10 pt-2 border-t border-white/10 flex items-end justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] text-white/80 font-medium uppercase tracking-wider">
                          Fund Total
                        </div>
                        <div className="text-xl xl:text-2xl font-black text-white tracking-tight drop-shadow-xs font-mono truncate">
                          RM {c.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          enterCardDetail(c.key);
                        }}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition-all cursor-pointer border border-white/30 shadow-2xs backdrop-blur-xs"
                        title="Double-click card or click to open full sub-page"
                      >
                        <Maximize2 size={12} />
                        <span>Expand</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* MULTI-CRITERIA FILTER TOOLBAR (Below the Cards) */}
          {renderFilterToolbar()}

          {/* TABLE SECTION (Directly visible on foreign wallet page below filters) */}
          {renderRecordsTable()}
        </div>
      )}

      {/* =========================================================================
          MODE 2: CARD DETAIL VIEW (Entered after double-clicking a card)
          "card a double click kore dokar por oitar modde sodo table thakbe and filter thakbe date waise etc"
          - Only Filter Bar & Table are shown here!
          ========================================================================= */}
      {viewMode === 'detail' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Top Detail Bar with Back Button & Quick Switcher */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-3.5 min-w-0">
              <button
                type="button"
                onClick={() => setViewMode('overview')}
                className="self-start inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083b7d] transition-colors cursor-pointer border-0 shadow-sm whitespace-nowrap"
                title="Return to the wallet cards overview"
              >
                <ArrowLeft size={15} />
                <span>Back to Wallet Passes</span>
              </button>

              <div className="h-6 w-px bg-slate-200 hidden sm:block" />

              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 m-0">
                    {activeCardConfig.title}
                  </h2>
                  <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    RM {activeCardConfig.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 m-0 mt-0.5">
                  Showing {activeRecords.length} records matching your filter criteria
                </p>
              </div>
            </div>

            {/* Quick Actions & Tab Switcher */}
            <div className="flex items-center gap-2 min-w-0 w-full md:w-auto">
              {/* Card Switcher Pills */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl overflow-x-auto min-w-0 flex-1 md:flex-none">
                {cardConfigs.map((cfg) => (
                  <button
                    key={cfg.key}
                    type="button"
                    onClick={() => setSelectedCard(cfg.key)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer border-0 ${
                      selectedCard === cfg.key
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 bg-transparent'
                    }`}
                  >
                    {cfg.title.replace('Total ', '').replace(' amount', '')}
                  </button>
                ))}
              </div>

              {/* Refresh Data */}
              <button
                type="button"
                onClick={refreshData}
                className="p-1.5 border border-slate-300 rounded-xl hover:bg-slate-50 text-slate-600 transition-colors shadow-2xs cursor-pointer bg-white"
                title="Refresh Data"
              >
                <RefreshCw size={13} />
              </button>
            </div>
          </div>

          {/* MULTI-CRITERIA FILTER TOOLBAR */}
          {renderFilterToolbar()}

          {/* TABLE SECTION */}
          {renderRecordsTable()}
        </div>
      )}

      {/* =========================================================================
          SLIP / RECEIPT MODAL PREVIEW
          ========================================================================= */}
      {previewReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 relative">
            <button
              type="button"
              onClick={() => setPreviewReceipt(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 border-0 bg-transparent cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-3 border-b border-slate-100 pb-3 mb-4 pr-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                <Receipt size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 m-0">
                  {isRefundSlip(previewReceipt) ? 'Refund Slip' : 'Payment Voucher Slip'}
                </h3>
                <p className="text-xs text-slate-500 m-0">
                  Receipt for {previewReceipt.customer_name} &bull; RM{' '}
                  {getSlipAmount(previewReceipt).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {previewReceipt.receipt_url && (
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50 max-h-80 flex items-center justify-center p-2">
                  {isPdfSlip(previewReceipt) ? (
                    <div className="text-center p-6 text-xs text-slate-500">
                      <FileCheck size={40} className="mx-auto text-emerald-600 mb-2" />
                      <div className="break-all">PDF Document: {previewReceipt.receipt_filename || 'Receipt.pdf'}</div>
                      <a
                        href={getSlipHref(previewReceipt)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block mt-3 text-blue-600 font-bold hover:underline"
                      >
                        Open PDF
                      </a>
                    </div>
                  ) : (
                    <img
                      src={getSlipHref(previewReceipt)}
                      alt="Bank Slip"
                      className="max-h-72 w-auto object-contain mx-auto rounded-lg"
                    />
                  )}
                </div>
              )}

              <div className="bg-slate-50 rounded-xl p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer:</span>
                  <span className="font-bold text-slate-800">{previewReceipt.customer_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Passport:</span>
                  <span className="font-mono text-slate-700">{previewReceipt.passport_no || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Employer:</span>
                  <span className="font-semibold text-slate-800">{previewReceipt.company_name || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{isRefundSlip(previewReceipt) ? 'Refund' : 'Deposit'} Amount:</span>
                  <span className={`font-mono font-bold ${isRefundSlip(previewReceipt) ? 'text-purple-700' : 'text-emerald-700'}`}>
                    RM {getSlipAmount(previewReceipt).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{isRefundSlip(previewReceipt) ? 'Refund' : 'Deposit'} Date:</span>
                  <span className="font-mono text-slate-700">{getSlipDate(previewReceipt) || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Bank &amp; Method:</span>
                  <span className="text-slate-800 font-medium">
                    {previewReceipt.bank_name || '—'} ({previewReceipt.payment_method || '—'})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Reference / Slip No:</span>
                  <span className="font-mono text-slate-800">{previewReceipt.receipt_no || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Purpose:</span>
                  <span className="text-slate-800">{previewReceipt.purpose}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {previewReceipt.receipt_url && (
                <button
                  type="button"
                  onClick={() => handleDownloadSlip(previewReceipt)}
                  disabled={downloadingSlipId === previewReceipt.id}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer border-0 disabled:opacity-60 disabled:cursor-wait"
                >
                  <Download size={13} />
                  <span>{downloadingSlipId === previewReceipt.id ? 'Downloading...' : 'Download Slip'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors cursor-pointer"
              >
                <Printer size={13} />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewReceipt(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer border-0"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
