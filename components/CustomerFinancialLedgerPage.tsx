'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import * as XLSX from 'xlsx-js-style';
import {
  Wallet,
  ArrowDownLeft,
  RotateCcw,
  Target,
  TrendingUp,
  Clock,
  FileSpreadsheet,
  Printer,
  Download,
  Eye,
  X,
  Pencil,
  Save,
  ArrowLeft,
  Search,
  Calendar,
  Building2,
  User,
  Phone,
  CheckCircle2,
  AlertCircle,
  FileText,
  Sparkles,
  Filter,
  ChevronRight,
  ShieldCheck,
  CreditCard,
  DollarSign,
} from 'lucide-react';
import Select2Search, { Select2Option } from '@/components/Select2Search';
import {
  CustomerRecord,
  getStoredCustomers,
  fetchCustomersFromBackend,
  getFileUrl,
} from '@/lib/customerStorage';
import { Company, resolveFileUrl } from '@/lib/companies';
import {
  getStoredCompanies,
  fetchCompaniesFromBackend,
} from '@/lib/companyStorage';
import {
  CustomerTargetAmountRecord,
  CustomerDepositAmountRecord,
  CustomerRefundAmountRecord,
  CustomerCompanyCostRecord,
  fetchCustomerTargets,
  getStoredCustomerTargets,
  fetchCustomerDeposits,
  getStoredCustomerDeposits,
  fetchCustomerRefunds,
  getStoredCustomerRefunds,
  fetchCustomerCompanyCosts,
  getStoredCompanyCosts,
  saveCustomerTarget,
  saveCustomerDeposit,
  saveCustomerRefund,
  saveCompanyCost,
} from '@/lib/customerFinanceStorage';
import { useDashboardCardDesign } from '@/lib/themeSettings';

export interface CustomerFinancialLedgerPageProps {
  portalType?: 'superadmin' | 'masteradmin';
  backUrl?: string;
}

interface UnifiedTransactionItem {
  id: string | number;
  date: string;
  type: 'deposit' | 'refund' | 'target' | 'cost';
  voucher_no: string;
  purpose: string;
  payment_method: string;
  bank_name?: string;
  amount: number;
  status: string;
  receipt_url?: string;
  receipt_filename?: string;
  remarks?: string;
}

function CustomerFinancialLedgerContent({
  portalType = 'superadmin',
  backUrl,
}: CustomerFinancialLedgerPageProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const cardDesign = useDashboardCardDesign();
  const isGlass = cardDesign === 'glassmorphism';

  const defaultBackUrl =
    backUrl || (portalType === 'masteradmin' ? '/masteradmin/customers' : '/customers');

  // Data states
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [targets, setTargets] = useState<CustomerTargetAmountRecord[]>([]);
  const [deposits, setDeposits] = useState<CustomerDepositAmountRecord[]>([]);
  const [refunds, setRefunds] = useState<CustomerRefundAmountRecord[]>([]);
  const [costs, setCosts] = useState<CustomerCompanyCostRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Selected customer state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');

  // Table filters
  const [activeTab, setActiveTab] = useState<'all' | 'deposits' | 'refunds' | 'targets' | 'costs'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Document preview modal
  const [previewDocument, setPreviewDocument] = useState<{ url: string; title: string; filename?: string } | null>(null);

  // Edit a ledger row (target / deposit / refund / cost). There is no delete here on purpose.
  type EditForm = {
    type: UnifiedTransactionItem['type'];
    id: string | number;
    date: string;
    amount: string;
    amountLocked: boolean;
    method: string;
    bank: string;
    reference: string;
    purpose: string;
    status: string;
    remarks: string;
  };
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editNotice, setEditNotice] = useState<string | null>(null);

  // Load data from Backend APIs with localStorage fallback
  const loadData = async () => {
    setLoading(true);
    try {
      const [custList, compList, tgtList, depList, refList, costList] = await Promise.all([
        fetchCustomersFromBackend().catch(() => getStoredCustomers()),
        fetchCompaniesFromBackend().catch(() => getStoredCompanies()),
        fetchCustomerTargets().catch(() => getStoredCustomerTargets()),
        fetchCustomerDeposits().catch(() => getStoredCustomerDeposits()),
        fetchCustomerRefunds().catch(() => getStoredCustomerRefunds()),
        fetchCustomerCompanyCosts().catch(() => getStoredCompanyCosts()),
      ]);

      setCustomers(custList || []);
      setCompanies(compList || []);
      setTargets(tgtList || []);
      setDeposits(depList || []);
      setRefunds(refList || []);
      setCosts(costList || []);

      // Auto select customer from query param (?id=... or ?passport=...)
      const paramId = searchParams.get('id');
      const paramPassport = searchParams.get('passport');
      if (paramId && custList) {
        const found = custList.find((c) => String(c.id) === String(paramId));
        if (found) setSelectedCustomerId(String(found.id));
      } else if (paramPassport && custList) {
        const found = custList.find((c) => c.passport_no?.toLowerCase() === paramPassport.toLowerCase());
        if (found) setSelectedCustomerId(String(found.id));
      } else if (custList && custList.length > 0 && !selectedCustomerId) {
        setSelectedCustomerId(String(custList[0].id));
      }
    } catch (err) {
      console.error('Failed to load customer financial ledger data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const handleTargetsUpdate = () => setTargets(getStoredCustomerTargets());
    const handleDepositsUpdate = () => setDeposits(getStoredCustomerDeposits());
    const handleRefundsUpdate = () => setRefunds(getStoredCustomerRefunds());
    const handleCostsUpdate = () => setCosts(getStoredCompanyCosts());

    window.addEventListener('customerTargetsUpdated', handleTargetsUpdate);
    window.addEventListener('customerDepositsUpdated', handleDepositsUpdate);
    window.addEventListener('customerRefundsUpdated', handleRefundsUpdate);
    window.addEventListener('companyCostsUpdated', handleCostsUpdate);

    return () => {
      window.removeEventListener('customerTargetsUpdated', handleTargetsUpdate);
      window.removeEventListener('customerDepositsUpdated', handleDepositsUpdate);
      window.removeEventListener('customerRefundsUpdated', handleRefundsUpdate);
      window.removeEventListener('companyCostsUpdated', handleCostsUpdate);
    };
  }, []);

  // Update selected customer if URL query param changes
  useEffect(() => {
    const paramId = searchParams.get('id');
    if (paramId && paramId !== selectedCustomerId) {
      setSelectedCustomerId(paramId);
    }
  }, [searchParams]);

  // Selected customer object
  const selectedCustomer = useMemo(() => {
    if (!selectedCustomerId) return null;
    return customers.find((c) => String(c.id) === String(selectedCustomerId)) || null;
  }, [customers, selectedCustomerId]);

  // Employer company of selected customer
  const selectedCustomerCompany = useMemo(() => {
    if (!selectedCustomer) return null;
    const compId = selectedCustomer.company_id || '';
    return (
      companies.find(
        (comp) =>
          String(comp.id).toLowerCase() === String(compId).toLowerCase() ||
          String(comp.name).toLowerCase() === String(compId).toLowerCase()
      ) || null
    );
  }, [companies, selectedCustomer]);

  // Customer specific financial data
  const { customerTargets, customerDeposits, customerRefunds, customerCosts } = useMemo(() => {
    if (!selectedCustomerId) {
      return { customerTargets: [], customerDeposits: [], customerRefunds: [], customerCosts: [] };
    }
    const cIdStr = String(selectedCustomerId);
    return {
      customerTargets: targets.filter((t) => String(t.customer_id) === cIdStr),
      customerDeposits: deposits.filter((d) => String(d.customer_id) === cIdStr),
      customerRefunds: refunds.filter((r) => String(r.customer_id) === cIdStr),
      customerCosts: costs.filter((c) => String(c.customer_id) === cIdStr),
    };
  }, [selectedCustomerId, targets, deposits, refunds, costs]);

  // Wallet Calculations
  // Clean Database Guarantee: If records are cleared, all values strictly fall back to 0.00!
  const { totalTarget, totalDeposited, pendingBalance, totalRefunded, totalCost, totalProfit } = useMemo(() => {
    const tgt = customerTargets.reduce((sum, t) => sum + (Number(t.target_amount) || 0), 0);
    const dep = customerDeposits.reduce((sum, d) => sum + (Number(d.deposit_amount) || 0), 0);
    const ref = customerRefunds.reduce((sum, r) => sum + (Number(r.refund_amount) || 0), 0);
    const cst = customerCosts.reduce((sum, c) => sum + (Number(c.total_cost_amount) || 0), 0);

    const pending = Math.max(0, tgt - dep);
    // Same formula as the wallet: Deposit − Refund − Cost (negative = loss)
    const profit = dep - ref - cst;

    return {
      totalTarget: tgt,
      totalDeposited: dep,
      pendingBalance: pending,
      totalRefunded: ref,
      totalCost: cst,
      totalProfit: profit,
    };
  }, [customerTargets, customerDeposits, customerRefunds, customerCosts]);

  // Unified Transactions List for selected customer
  const customerTransactions: UnifiedTransactionItem[] = useMemo(() => {
    if (!selectedCustomerId) return [];

    const depItems: UnifiedTransactionItem[] = customerDeposits.map((d) => ({
      id: `dep_${d.id}`,
      date: d.deposit_date || (d.created_at ? d.created_at.split('T')[0] : '—'),
      type: 'deposit',
      voucher_no: d.receipt_no || `DEP-${String(d.id).slice(-5)}`,
      purpose: d.purpose || 'Deposit Payment',
      payment_method: d.payment_method || 'Bank Transfer',
      bank_name: d.bank_name,
      amount: Number(d.deposit_amount) || 0,
      status: d.verification_status || 'Verified',
      receipt_url: d.receipt_url,
      receipt_filename: d.receipt_filename,
      remarks: d.remarks,
    }));

    const refItems: UnifiedTransactionItem[] = customerRefunds.map((r) => ({
      id: `ref_${r.id}`,
      date: r.refund_date || (r.created_at ? r.created_at.split('T')[0] : '—'),
      type: 'refund',
      voucher_no: r.receipt_no || `REF-${String(r.id).slice(-5)}`,
      purpose: r.purpose || 'Refund Disbursement',
      payment_method: r.payment_method || 'Bank Transfer',
      bank_name: r.bank_name,
      amount: Number(r.refund_amount) || 0,
      status: r.status || 'Completed',
      receipt_url: r.receipt_url,
      receipt_filename: r.receipt_filename,
      remarks: r.remarks,
    }));

    const tgtItems: UnifiedTransactionItem[] = customerTargets.map((t) => ({
      id: `tgt_${t.id}`,
      date: t.target_date || (t.created_at ? t.created_at.split('T')[0] : '—'),
      type: 'target',
      voucher_no: `TGT-${String(t.id).slice(-5)}`,
      purpose: t.target_category || 'Target Package Fee',
      payment_method: t.payment_terms || 'Full Terms',
      bank_name: t.target_year ? `Year ${t.target_year}` : undefined,
      amount: Number(t.target_amount) || 0,
      status: t.status || 'In Progress',
      remarks: t.remarks,
    }));

    const cstItems: UnifiedTransactionItem[] = customerCosts.map((c) => ({
      id: `cst_${c.id}`,
      date: c.expense_date || (c.created_at ? c.created_at.split('T')[0] : '—'),
      type: 'cost',
      voucher_no: c.reference_no || `CST-${String(c.id).slice(-5)}`,
      purpose: c.expense_category || 'Operational Cost',
      payment_method: c.payment_method || c.payment_source || 'Expense Outflow',
      bank_name: c.payment_source,
      amount: Number(c.total_cost_amount) || 0,
      status: c.status || 'Incurred',
      remarks: c.remarks,
    }));

    // Statement order: the target packages first (what the customer has to pay), then every
    // payment and cost from oldest to newest, so each row's running balance reads top to bottom.
    const typeRank: Record<UnifiedTransactionItem['type'], number> = { target: 0, deposit: 1, refund: 2, cost: 3 };
    const time = (d: string) => {
      const t = new Date(d).getTime();
      return isNaN(t) ? 0 : t;
    };
    return [...depItems, ...refItems, ...tgtItems, ...cstItems].sort((a, b) => {
      const aTarget = a.type === 'target' ? 0 : 1;
      const bTarget = b.type === 'target' ? 0 : 1;
      if (aTarget !== bTarget) return aTarget - bTarget;
      return time(a.date) - time(b.date) || typeRank[a.type] - typeRank[b.type];
    });
  }, [selectedCustomerId, customerDeposits, customerRefunds, customerTargets, customerCosts]);

  /**
   * Running Target Due and Profit after each transaction, in statement order (same formulas as
   * the cards): Target Due = Target − Deposit (never below 0), Profit = Deposit − Refund − Cost.
   * The last row therefore matches the cards.
   */
  const runningBalances = useMemo(() => {
    const map = new Map<string | number, { due: number; profit: number }>();
    let tgt = 0;
    let dep = 0;
    let ref = 0;
    let cst = 0;
    customerTransactions.forEach((tx) => {
      if (tx.type === 'target') tgt += tx.amount;
      if (tx.type === 'deposit') dep += tx.amount;
      if (tx.type === 'refund') ref += tx.amount;
      if (tx.type === 'cost') cst += tx.amount;
      map.set(tx.id, { due: Math.max(0, tgt - dep), profit: dep - ref - cst });
    });
    return map;
  }, [customerTransactions]);

  /** Download a slip file; if the browser cannot fetch it, open it in a new tab instead. */
  const downloadSlip = async (url: string, filename?: string) => {
    const fileUrl = url.startsWith('data:') ? url : getFileUrl(url);
    const name = filename || fileUrl.split('/').pop()?.split('?')[0] || 'slip';
    try {
      const res = await fetch(fileUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blobUrl = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(fileUrl, '_blank', 'noopener');
    }
  };

  // Filtered transactions based on activeTab, search, and date range
  const filteredTransactions = useMemo(() => {
    return customerTransactions.filter((item) => {
      if (activeTab === 'deposits' && item.type !== 'deposit') return false;
      if (activeTab === 'refunds' && item.type !== 'refund') return false;
      if (activeTab === 'targets' && item.type !== 'target') return false;
      if (activeTab === 'costs' && item.type !== 'cost') return false;

      if (dateFrom && item.date < dateFrom) return false;
      if (dateTo && item.date > dateTo) return false;

      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim();
        const matchVoucher = item.voucher_no.toLowerCase().includes(term);
        const matchPurpose = item.purpose.toLowerCase().includes(term);
        const matchMethod = item.payment_method.toLowerCase().includes(term);
        const matchBank = item.bank_name ? item.bank_name.toLowerCase().includes(term) : false;
        const matchRemarks = item.remarks ? item.remarks.toLowerCase().includes(term) : false;
        if (!matchVoucher && !matchPurpose && !matchMethod && !matchBank && !matchRemarks) return false;
      }

      return true;
    });
  }, [customerTransactions, activeTab, searchTerm, dateFrom, dateTo]);

  // Select2 Options for customer switcher
  const customerSelectOptions: Select2Option[] = useMemo(() => {
    return customers.map((c) => {
      const comp = companies.find((comp) => comp.id.toLowerCase() === c.company_id?.toLowerCase());
      const compName = comp?.name || c.other_company_name || 'Individual Worker';
      return {
        value: String(c.id),
        label: c.full_name,
        subLabel: `Passport: ${c.passport_no || '—'} • ${compName}`,
        badge: c.status,
      };
    });
  }, [customers, companies]);

  // Print Official Customer A4 Statement
  const handlePrintStatement = () => {
    if (!selectedCustomer) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      window.print();
      return;
    }

    const rowsHtml = customerTransactions
      .map(
        (t, idx) => `
        <tr>
          <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px;">${idx + 1}</td>
          <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px; font-weight: 600;">${t.date}</td>
          <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px;">
            <span style="font-weight: 700; color: ${
              t.type === 'deposit'
                ? '#047857'
                : t.type === 'refund'
                ? '#be123c'
                : t.type === 'target'
                ? '#6b21a8'
                : '#334155'
            };">
              ${t.type === 'deposit' ? '+ DEPOSIT' : t.type === 'refund' ? '- REFUND' : t.type.toUpperCase()}
            </span>
          </td>
          <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px; font-family: monospace;">${t.voucher_no}</td>
          <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px;">${t.purpose}</td>
          <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px;">${t.payment_method}</td>
          <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-size: 11px; text-align: right; font-weight: 700; font-family: monospace; color: ${
            t.type === 'deposit' ? '#047857' : t.type === 'refund' ? '#be123c' : '#0f172a'
          };">
            ${t.type === 'deposit' ? '+' : t.type === 'refund' ? '-' : ''} RM ${t.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </td>
        </tr>
      `
      )
      .join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Customer Financial Statement - ${selectedCustomer.full_name}</title>
          <style>
            @page { size: A4; margin: 15mm; }
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #0f172a; margin: 0; padding: 20px; }
            .header { border-bottom: 3px solid #0b4da2; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-start; }
            .title { font-size: 20px; font-weight: 800; color: #0b4da2; margin: 0; text-transform: uppercase; }
            .subtitle { font-size: 11px; color: #64748b; margin-top: 3px; }
            .cust-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 18px; }
            .balances-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 20px; }
            .bal-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; text-align: center; }
            .bal-title { font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 4px; }
            .bal-amount { font-size: 14px; font-weight: 800; font-family: monospace; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; }
            th { background: #0f172a; color: #ffffff; text-align: left; padding: 8px 10px; font-size: 10px; font-weight: 700; text-transform: uppercase; }
            .footer { margin-top: 35px; border-top: 1px solid #e2e8f0; padding-top: 12px; display: flex; justify-content: space-between; font-size: 10px; color: #94a3b8; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">Official Customer Financial Ledger Statement</h1>
              <div class="subtitle">Agency Workforce Treasury &amp; Digital Ledger System</div>
            </div>
            <div style="text-align: right; font-size: 11px; color: #64748b;">
              <div><strong>Statement Date:</strong> ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
              <div><strong>Generated by:</strong> Management Administrative Portal</div>
            </div>
          </div>

          <div class="cust-card">
            <table style="width: 100%; border: none; margin: 0;">
              <tr>
                <td style="width: 50%; vertical-align: top; font-size: 12px; line-height: 1.6;">
                  <div><strong>Customer Name:</strong> ${selectedCustomer.full_name}</div>
                  <div><strong>Passport Number:</strong> <span style="font-family: monospace; font-weight: 700;">${selectedCustomer.passport_no || '—'}</span></div>
                  <div><strong>National ID (NID):</strong> <span style="font-family: monospace;">${selectedCustomer.nid_no || '—'}</span></div>
                </td>
                <td style="width: 50%; vertical-align: top; font-size: 12px; line-height: 1.6; text-align: right;">
                  <div><strong>Employer Company:</strong> ${selectedCustomerCompany?.name || selectedCustomer.other_company_name || 'Individual Worker'}</div>
                  <div><strong>Working Sector:</strong> ${selectedCustomer.working_sector || 'General'}</div>
                  <div><strong>Status:</strong> <span style="text-transform: uppercase; font-weight: 700; color: #047857;">${selectedCustomer.status || 'Active'}</span></div>
                </td>
              </tr>
            </table>
          </div>

          <div class="balances-grid">
            <div class="bal-card" style="border-top: 3px solid #8b5cf6;">
              <div class="bal-title">Total Target Wallet</div>
              <div class="bal-amount" style="color: #6b21a8;">RM ${totalTarget.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            </div>
            <div class="bal-card" style="border-top: 3px solid #10b981;">
              <div class="bal-title">Total Deposit Wallet</div>
              <div class="bal-amount" style="color: #047857;">RM ${totalDeposited.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            </div>
            <div class="bal-card" style="border-top: 3px solid #f59e0b;">
              <div class="bal-title">Total Target Due Wallet</div>
              <div class="bal-amount" style="color: #b45309;">RM ${pendingBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            </div>
            <div class="bal-card" style="border-top: 3px solid #f43f5e;">
              <div class="bal-title">Refund Wallet</div>
              <div class="bal-amount" style="color: #be123c;">RM ${totalRefunded.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            </div>
            <div class="bal-card" style="border-top: 3px solid #ea580c;">
              <div class="bal-title">Cost Wallet</div>
              <div class="bal-amount" style="color: #c2410c;">RM ${totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            </div>
            <div class="bal-card" style="border-top: 3px solid #0b4da2;">
              <div class="bal-title">Total Profit Wallet</div>
              <div class="bal-amount" style="color: #0b4da2;">RM ${totalProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            </div>
          </div>

          <h3 style="font-size: 13px; font-weight: 800; text-transform: uppercase; margin: 16px 0 6px 0; color: #0f172a;">Itemized Transaction Ledger</h3>
          <table>
            <thead>
              <tr>
                <th style="width: 5%;">#</th>
                <th style="width: 14%;">Date</th>
                <th style="width: 13%;">Type</th>
                <th style="width: 16%;">Voucher No</th>
                <th style="width: 24%;">Purpose / Category</th>
                <th style="width: 14%;">Method</th>
                <th style="width: 14%; text-align: right;">Amount (RM)</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="7" style="text-align: center; padding: 20px; color: #94a3b8;">No transaction records available.</td></tr>'}
            </tbody>
          </table>

          <div class="footer">
            <span>This is an official system generated statement and does not require a physical signature.</span>
            <span>Foreign Workforce Ledger Portal • Confidential</span>
          </div>
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 400);
  };

  const STATUS_OPTIONS: Record<UnifiedTransactionItem['type'], string[]> = {
    target: ['In Progress', 'Achieved', 'On Hold', 'Cancelled'],
    deposit: ['Payment Success', 'Payment Pending'],
    refund: ['Completed', 'Pending', 'Processed', 'Rejected'],
    cost: ['Paid', 'Incurred', 'Reconciled'],
  };
  const PAYMENT_METHODS = ['Bank Transfer', 'Cash', 'CDM', 'Cheque', 'Online FPX', 'Direct Debit'];

  /** The stored record behind a ledger row (row ids are "<type>_<record id>"). */
  const rawRecordId = (tx: UnifiedTransactionItem) => String(tx.id).slice(String(tx.id).indexOf('_') + 1);

  const openEdit = (tx: UnifiedTransactionItem) => {
    const id = rawRecordId(tx);
    setEditError(null);
    if (tx.type === 'target') {
      const rec = targets.find((r) => String(r.id) === id);
      if (!rec) return;
      setEditForm({
        type: 'target', id: rec.id, date: rec.target_date || '', amount: String(rec.target_amount ?? ''), amountLocked: false,
        method: rec.payment_terms || '', bank: rec.target_year ? String(rec.target_year) : '', reference: '',
        purpose: rec.target_category || '', status: rec.status || 'In Progress', remarks: rec.remarks || '',
      });
    } else if (tx.type === 'deposit') {
      const rec = deposits.find((r) => String(r.id) === id);
      if (!rec) return;
      const status = rec.verification_status === 'Payment Pending' || rec.verification_status === 'Pending Verification' ? 'Payment Pending' : 'Payment Success';
      setEditForm({
        type: 'deposit', id: rec.id, date: rec.deposit_date || '', amount: String(rec.deposit_amount ?? ''), amountLocked: false,
        method: rec.payment_method || 'Bank Transfer', bank: rec.bank_name || '', reference: rec.receipt_no || '',
        purpose: rec.purpose || '', status, remarks: rec.remarks || '',
      });
    } else if (tx.type === 'refund') {
      const rec = refunds.find((r) => String(r.id) === id);
      if (!rec) return;
      setEditForm({
        type: 'refund', id: rec.id, date: rec.refund_date || '', amount: String(rec.refund_amount ?? ''), amountLocked: false,
        method: rec.payment_method || 'Bank Transfer', bank: rec.bank_name || '', reference: rec.receipt_no || '',
        purpose: rec.purpose || '', status: rec.status || 'Completed', remarks: rec.remarks || '',
      });
    } else {
      const rec = costs.find((r) => String(r.id) === id);
      if (!rec) return;
      // The cost total is the sum of its documents' values; it can only be typed when there are none.
      const hasValuedDocs = Array.isArray(rec.documents) && rec.documents.some((d) => Number(d.value) > 0);
      setEditForm({
        type: 'cost', id: rec.id, date: rec.expense_date || '', amount: String(rec.total_cost_amount ?? ''), amountLocked: hasValuedDocs,
        method: rec.payment_method || '', bank: rec.payment_source || '', reference: rec.reference_no || '',
        purpose: rec.expense_category || '', status: rec.status || 'Incurred', remarks: rec.remarks || '',
      });
    }
  };

  const handleSaveEdit = async () => {
    if (!editForm) return;
    const amount = Number(editForm.amount);
    if (!editForm.amountLocked && (isNaN(amount) || amount < 0)) {
      setEditError('Please enter a valid amount.');
      return;
    }
    if (!editForm.date) {
      setEditError('Please choose a date.');
      return;
    }
    setIsSavingEdit(true);
    setEditError(null);
    const id = String(editForm.id);
    try {
      if (editForm.type === 'target') {
        const rec = targets.find((r) => String(r.id) === id);
        if (!rec) throw new Error('Record not found.');
        await saveCustomerTarget({
          ...rec,
          target_date: editForm.date,
          target_amount: amount,
          payment_terms: editForm.method,
          target_year: editForm.bank || rec.target_year,
          target_category: editForm.purpose,
          status: editForm.status as CustomerTargetAmountRecord['status'],
          remarks: editForm.remarks,
        });
        const fresh = await fetchCustomerTargets();
        setTargets(fresh);
        const saved = fresh.find((r) => String(r.id) === id);
        if (!saved || Number(saved.target_amount) !== amount) throw new Error('The server did not save the change.');
      } else if (editForm.type === 'deposit') {
        const rec = deposits.find((r) => String(r.id) === id);
        if (!rec) throw new Error('Record not found.');
        await saveCustomerDeposit({
          ...rec,
          deposit_date: editForm.date,
          deposit_amount: amount,
          payment_method: editForm.method as CustomerDepositAmountRecord['payment_method'],
          bank_name: editForm.bank,
          receipt_no: editForm.reference,
          purpose: editForm.purpose,
          verification_status: editForm.status as CustomerDepositAmountRecord['verification_status'],
          remarks: editForm.remarks,
        });
        const fresh = await fetchCustomerDeposits();
        setDeposits(fresh);
        const saved = fresh.find((r) => String(r.id) === id);
        if (!saved || Number(saved.deposit_amount) !== amount) throw new Error('The server did not save the change.');
      } else if (editForm.type === 'refund') {
        const rec = refunds.find((r) => String(r.id) === id);
        if (!rec) throw new Error('Record not found.');
        await saveCustomerRefund({
          ...rec,
          refund_date: editForm.date,
          refund_amount: amount,
          payment_method: editForm.method,
          bank_name: editForm.bank,
          receipt_no: editForm.reference,
          purpose: editForm.purpose,
          status: editForm.status,
          remarks: editForm.remarks,
        });
        const fresh = await fetchCustomerRefunds();
        setRefunds(fresh);
        const saved = fresh.find((r) => String(r.id) === id);
        if (!saved || Number(saved.refund_amount) !== amount) throw new Error('The server did not save the change.');
      } else {
        const rec = costs.find((r) => String(r.id) === id);
        if (!rec) throw new Error('Record not found.');
        const newTotal = editForm.amountLocked ? Number(rec.total_cost_amount) || 0 : amount;
        await saveCompanyCost({
          ...rec,
          expense_date: editForm.date,
          total_cost_amount: newTotal,
          payment_method: editForm.method,
          payment_source: editForm.bank,
          reference_no: editForm.reference,
          expense_category: editForm.purpose,
          status: editForm.status as CustomerCompanyCostRecord['status'],
          remarks: editForm.remarks,
        });
        const fresh = await fetchCustomerCompanyCosts();
        setCosts(fresh);
        const saved = fresh.find((r) => String(r.id) === id);
        if (!saved || Number(saved.total_cost_amount) !== newTotal) throw new Error('The server did not save the change.');
      }
      setEditForm(null);
      setEditNotice('Transaction updated successfully.');
      setTimeout(() => setEditNotice(null), 3500);
    } catch (err: any) {
      setEditError(err?.message || 'Failed to save the change. Please try again.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Export to Excel (.xlsx): same columns as the ledger table, with the wallet summary on top
  const handleExportExcel = () => {
    if (!selectedCustomer) return;
    if (filteredTransactions.length === 0) {
      alert('No transaction records to export.');
      return;
    }

    const headers = [
      'Date',
      'Voucher / Ref',
      'Payment Method',
      'Bank / Source',
      'Purpose',
      'Target (RM)',
      'Deposit (RM)',
      'Target Due (RM)',
      'Refund (RM)',
      'Cost (RM)',
      'Profit (RM)',
      'Slip',
    ];
    const lastCol = headers.length - 1;
    const companyName = selectedCustomerCompany?.name || selectedCustomer.other_company_name || 'Individual Worker';

    const rows: (string | number)[][] = [
      ['CUSTOMER FINANCIAL WALLET STATEMENT'],
      [`${selectedCustomer.full_name}  •  Passport: ${selectedCustomer.passport_no || '—'}  •  ${companyName}  •  Statement Date: ${new Date().toISOString().split('T')[0]}`],
      [],
      ['Total Target', 'Total Deposit', 'Total Target Due', 'Refund', 'Cost', 'Total Profit'],
      [totalTarget, totalDeposited, pendingBalance, totalRefunded, totalCost, totalProfit],
      [],
      headers,
    ];
    const summaryLabelRow = 3;
    const summaryValueRow = 4;
    const headerRow = rows.length - 1;

    filteredTransactions.forEach((tx) => {
      const running = runningBalances.get(tx.id) || { due: 0, profit: 0 };
      const amountFor = (type: UnifiedTransactionItem['type']) => (tx.type === type ? tx.amount : '');
      rows.push([
        tx.date,
        tx.voucher_no,
        tx.payment_method,
        tx.bank_name || '',
        tx.purpose,
        amountFor('target'),
        amountFor('deposit'),
        running.due,
        amountFor('refund'),
        amountFor('cost'),
        running.profit,
        tx.receipt_url ? (tx.receipt_url.startsWith('data:') ? 'Attached' : getFileUrl(tx.receipt_url)) : '',
      ]);
    });
    const sum = (type: UnifiedTransactionItem['type']) =>
      filteredTransactions.filter((t) => t.type === type).reduce((acc, t) => acc + t.amount, 0);
    const lastRunning = filteredTransactions.length
      ? runningBalances.get(filteredTransactions[filteredTransactions.length - 1].id) || { due: 0, profit: 0 }
      : { due: 0, profit: 0 };
    rows.push(['TOTAL', '', '', '', '', sum('target'), sum('deposit'), lastRunning.due, sum('refund'), sum('cost'), lastRunning.profit, '']);
    const totalRow = rows.length - 1;

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [
      { wch: 12 }, { wch: 16 }, { wch: 22 }, { wch: 20 }, { wch: 28 },
      { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 40 },
    ];
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
    ];

    const border = { style: 'thin', color: { rgb: 'CBD5E1' } };
    const allBorders = { top: border, bottom: border, left: border, right: border };
    const money = '#,##0.00';
    const style = (r: number, c: number, st: Record<string, unknown>) => {
      const ref = XLSX.utils.encode_cell({ r, c });
      if (ws[ref]) ws[ref].s = st;
    };

    style(0, 0, { font: { bold: true, sz: 14, color: { rgb: '0B4DA2' } } });
    style(1, 0, { font: { sz: 10, color: { rgb: '475569' } } });
    for (let c = 0; c < 6; c++) {
      style(summaryLabelRow, c, {
        font: { bold: true, sz: 9, color: { rgb: '475569' } },
        fill: { fgColor: { rgb: 'F1F5F9' } },
        alignment: { horizontal: 'center' },
        border: allBorders,
      });
      style(summaryValueRow, c, { font: { bold: true }, numFmt: money, alignment: { horizontal: 'center' }, border: allBorders });
    }
    headers.forEach((_, c) =>
      style(headerRow, c, {
        font: { bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '0B4DA2' } },
        alignment: { horizontal: c >= 5 && c <= 10 ? 'right' : 'left', vertical: 'center' },
        border: allBorders,
      })
    );
    for (let r = headerRow + 1; r <= totalRow; r++) {
      const isTotal = r === totalRow;
      headers.forEach((_, c) =>
        style(r, c, {
          font: { bold: isTotal },
          fill: isTotal ? { fgColor: { rgb: 'E2E8F0' } } : undefined,
          numFmt: c >= 5 && c <= 10 ? money : undefined,
          alignment: { horizontal: c >= 5 && c <= 10 ? 'right' : 'left' },
          border: allBorders,
        })
      );
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Wallet Statement');
    XLSX.writeFile(
      wb,
      `wallet_statement_${selectedCustomer.passport_no || selectedCustomer.id}_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col font-sans">
      {/* Top Strip Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={defaultBackUrl}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors no-underline border border-slate-200 bg-white"
            title="Back to Customer List"
          >
            <ArrowLeft size={16} />
          </Link>
          <div>
            <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
              <Link href={defaultBackUrl} className="hover:text-blue-600 transition-colors no-underline text-inherit">
                Foreign Customers
              </Link>
              <ChevronRight size={12} />
              <span>Customer Financial Wallet</span>
            </div>
            <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight m-0 truncate">
              Foreign Customer Financial Wallets &amp; Ledger
            </h1>
          </div>
        </div>

        {/* Top Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrintStatement}
            disabled={!selectedCustomer}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 shadow-2xs transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Printer size={13} />
            <span className="hidden sm:inline">Print A4 Statement</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto w-full">
        {/* Customer Profile Banner & Quick Switcher */}
        <div className={`${isGlass ? 'dashboard-card-glass rounded-2xl' : 'bg-white border border-slate-200 rounded-2xl'} p-5 sm:p-6 shadow-xs relative z-30 !overflow-visible`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div>
              <div className="flex items-center gap-2.5 mb-1.5">
                <div className="w-8 h-8 rounded-xl bg-blue-100 text-[#0b4da2] flex items-center justify-center font-bold text-xs shrink-0">
                  <Wallet size={18} />
                </div>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight m-0">
                  Customer Financial Wallets Overview
                </h2>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-[#0b4da2]">
                  Target • Deposit • Target Due • Refund • Cost • Profit
                </span>
              </div>
              <p className="text-xs text-slate-500 m-0">
                Individual ledger record, verified deposit wallet, refund claims, and net retained margin balance.
              </p>
            </div>

            {/* Customer Switcher Select2 */}
            <div className="w-full sm:w-80 lg:w-96 shrink-0 relative z-40">
              <Select2Search
                options={customerSelectOptions}
                value={selectedCustomerId}
                onChange={(val) => {
                  setSelectedCustomerId(val);
                  router.replace(`?id=${val}`);
                }}
                placeholder="Search / Switch Customer..."
                searchPlaceholder="Search by name, passport, or company..."
                icon={<User size={15} className="text-[#0b4da2]" />}
                dropdownAlign="right"
              />
            </div>
          </div>
        </div>

        {/* Customer & Employer Overview (Identical to Edit Page Header: Company Logo Left, Customer Image & Info Right) */}
        {selectedCustomer && (
          <div className={`${isGlass ? 'dashboard-card-glass rounded-2xl' : 'bg-white border border-slate-200 rounded-2xl'} p-5 sm:p-6 shadow-xs space-y-4`}>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#0b4da2]" />
                <span>Customer &amp; Employer Overview</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase border ${
                  selectedCustomer.status === 'active'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : selectedCustomer.status === 'pending'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : selectedCustomer.status === 'runaway'
                    ? 'bg-orange-50 text-orange-700 border-orange-200'
                    : selectedCustomer.status === 'blacklist'
                    ? 'bg-rose-950 text-rose-100 border-rose-900'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}>
                  {selectedCustomer.status === 'blacklist' ? 'Black List' : selectedCustomer.status || 'Active'}
                </span>
                <span className="text-[11px] text-blue-600 bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-full font-semibold">
                  Financial Statement &amp; Wallet
                </span>
              </div>
            </div>

            <div className="p-4 sm:p-6 rounded-xl bg-gradient-to-r from-slate-50/90 via-white to-blue-50/30 border border-slate-200/90 flex flex-col sm:flex-row items-center justify-around gap-6 shadow-2xs">
              {/* Left Side: Company Logo on Top, Name Underneath */}
              <div className="flex flex-col items-center text-center max-w-[260px] w-full sm:w-auto">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center justify-center p-2 overflow-hidden transition-all hover:shadow-xs">
                  {selectedCustomerCompany?.logo ? (
                    <img
                      src={resolveFileUrl(selectedCustomerCompany.logo)}
                      alt={selectedCustomerCompany.name || 'Company'}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <Building2 size={32} className="text-indigo-600" />
                  )}
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-2 block">
                  Employer / Company
                </span>
                <h3 className="text-sm sm:text-base font-black text-slate-900 m-0 mt-0.5 leading-snug">
                  {selectedCustomerCompany?.name || selectedCustomer.company_id || selectedCustomer.other_company_name || 'Direct Employer'}
                </h3>
                <div className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-full mt-1">
                  {selectedCustomerCompany?.sector || selectedCustomer.working_sector || 'Corporate'}
                </div>
              </div>

              {/* Divider in between on larger screens */}
              <div className="hidden sm:block h-20 w-px bg-slate-200" />

              {/* Right Side: Customer Pic on Top, Name & Phone Underneath */}
              <div className="flex flex-col items-center text-center max-w-[260px] w-full sm:w-auto">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white border-2 border-blue-500/30 shadow-2xs flex items-center justify-center p-0.5 overflow-hidden">
                  {selectedCustomer.profile_pic || selectedCustomer.profile_image ? (
                    <img
                      src={getFileUrl(selectedCustomer.profile_pic || selectedCustomer.profile_image)}
                      alt={selectedCustomer.full_name || 'Customer'}
                      className="w-full h-full object-cover rounded-lg"
                    />
                  ) : (
                    <div className="w-full h-full rounded-lg bg-gradient-to-br from-[#0b4da2] to-blue-800 text-white font-black text-xl sm:text-2xl flex items-center justify-center shadow-inner">
                      {selectedCustomer.full_name ? selectedCustomer.full_name.charAt(0).toUpperCase() : <User size={28} />}
                    </div>
                  )}
                </div>

                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-2 block">
                  Customer / Worker
                </span>
                <h3 className="text-sm sm:text-base font-black text-slate-900 m-0 mt-0.5 leading-snug">
                  {selectedCustomer.full_name || 'Customer'}
                </h3>
                {selectedCustomer.phone || selectedCustomer.worker_phone ? (
                  <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                    <Phone size={11} className="text-emerald-600" />
                    <span>{selectedCustomer.phone || selectedCustomer.worker_phone}</span>
                  </div>
                ) : (
                  <div className="mt-1 font-mono text-[11px] text-slate-400 bg-slate-50 px-2.5 py-0.5 rounded-full border border-slate-200">
                    No Phone
                  </div>
                )}
                <div className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-500">
                  {selectedCustomer.passport_no && (
                    <span className="font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-100 font-semibold">
                      Pass: {selectedCustomer.passport_no}
                    </span>
                  )}
                  {selectedCustomer.nid_no && (
                    <span className="font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">
                      NID: {selectedCustomer.nid_no}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* THE 5 REQUIRED WALLET CARDS */}
        {/* 1. Total Target wallet */}
        {/* 2. Total deposit wallet */}
        {/* 3. Total target due wallet */}
        {/* 4. refund wallet */}
        {/* 5. cost wallet */}
        {/* 6. total profit wallet */}
        {/* (two rows of three cards) */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Card 1: Total Target wallet */}
          <div
            onClick={() => setActiveTab('targets')}
            className={`admin-stat-card rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer shadow-xs ${
              isGlass
                ? `dashboard-card-glass ${activeTab === 'targets' ? 'ring-2 ring-purple-500' : ''}`
                : activeTab === 'targets'
                ? 'ring-2 ring-purple-500 bg-purple-50/50 border-purple-300'
                : 'bg-white border-slate-200 hover:border-purple-300 hover:shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Total Target Wallet
              </span>
              <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                <Target size={16} />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-purple-700 font-mono tracking-tight">
              RM {totalTarget.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between">
              <span>{customerTargets.length} Packages</span>
              <span className="font-bold text-purple-700">Filter</span>
            </div>
          </div>

          {/* Card 2: Total deposit wallet */}
          <div
            onClick={() => setActiveTab('deposits')}
            className={`admin-stat-card rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer shadow-xs ${
              isGlass
                ? `dashboard-card-glass ${activeTab === 'deposits' ? 'ring-2 ring-emerald-500' : ''}`
                : activeTab === 'deposits'
                ? 'ring-2 ring-emerald-500 bg-emerald-50/50 border-emerald-300'
                : 'bg-white border-slate-200 hover:border-emerald-300 hover:shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Total Deposit Wallet
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                <ArrowDownLeft size={16} />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-700 font-mono tracking-tight">
              RM {totalDeposited.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between">
              <span>{customerDeposits.length} Deposits</span>
              <span className="font-bold text-emerald-700">Filter</span>
            </div>
          </div>

          {/* Card 3: Total target due wallet (target still to be deposited) */}
          <div
            onClick={() => setActiveTab('all')}
            className={`admin-stat-card rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer shadow-xs ${
              isGlass
                ? `dashboard-card-glass ${activeTab === 'all' ? 'ring-2 ring-amber-500' : ''}`
                : activeTab === 'all'
                ? 'ring-2 ring-amber-500 bg-amber-50/50 border-amber-300'
                : 'bg-white border-slate-200 hover:border-amber-300 hover:shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Total Target Due Wallet
              </span>
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <Clock size={16} />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-amber-700 font-mono tracking-tight">
              RM {pendingBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between">
              <span>{totalTarget > totalDeposited ? 'Remaining Due' : 'Fully Paid'}</span>
              <span className="font-bold text-amber-700">All</span>
            </div>
          </div>

          {/* Card 4: refund wallet */}
          <div
            onClick={() => setActiveTab('refunds')}
            className={`admin-stat-card rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer shadow-xs ${
              isGlass
                ? `dashboard-card-glass ${activeTab === 'refunds' ? 'ring-2 ring-rose-500' : ''}`
                : activeTab === 'refunds'
                ? 'ring-2 ring-rose-500 bg-rose-50/50 border-rose-300'
                : 'bg-white border-slate-200 hover:border-rose-300 hover:shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Refund Wallet
              </span>
              <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <RotateCcw size={16} />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-rose-600 font-mono tracking-tight">
              RM {totalRefunded.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between">
              <span>{customerRefunds.length} Refunds</span>
              <span className="font-bold text-rose-600">Filter</span>
            </div>
          </div>

          {/* Card 5: cost wallet */}
          <div
            onClick={() => setActiveTab('costs')}
            className={`admin-stat-card rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer shadow-xs ${
              isGlass
                ? `dashboard-card-glass ${activeTab === 'costs' ? 'ring-2 ring-orange-500' : ''}`
                : activeTab === 'costs'
                ? 'ring-2 ring-orange-500 bg-orange-50/50 border-orange-300'
                : 'bg-white border-slate-200 hover:border-orange-300 hover:shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Cost Wallet
              </span>
              <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                <FileSpreadsheet size={16} />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-orange-600 font-mono tracking-tight">
              RM {totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between">
              <span>{customerCosts.length} Costs</span>
              <span className="font-bold text-orange-600">Filter</span>
            </div>
          </div>

          {/* Card 6: total profit wallet (NO "company profit" in card title as requested) */}
          <div
            onClick={() => setActiveTab('all')}
            className={`admin-stat-card rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer shadow-xs ${
              isGlass
                ? 'dashboard-card-glass hover:ring-2 hover:ring-blue-500'
                : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                Total Profit Wallet
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-100 text-[#0b4da2] flex items-center justify-center shrink-0">
                <TrendingUp size={16} />
              </div>
            </div>
            <div className={`text-xl sm:text-2xl font-black font-mono tracking-tight ${totalProfit < 0 ? 'text-rose-600' : 'text-[#0b4da2]'}`}>
              RM {totalProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between">
              <span>Net Retained Margin</span>
              <span className="font-bold text-[#0b4da2]">Summary</span>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* TRANSACTION LEDGER TABLE WITH FILTERS */}
        {/* ========================================================================= */}
        <div className={`${isGlass ? 'dashboard-card-glass rounded-2xl' : 'bg-white border border-slate-200 rounded-2xl'} shadow-xs overflow-hidden`}>
          {/* Table Header Controls */}
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer border-0 ${
                  activeTab === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({customerTransactions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('deposits')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer border-0 ${
                  activeTab === 'deposits' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Deposits ({customerDeposits.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('refunds')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer border-0 ${
                  activeTab === 'refunds' ? 'bg-rose-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Refunds ({customerRefunds.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('targets')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer border-0 ${
                  activeTab === 'targets' ? 'bg-purple-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Targets ({customerTargets.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('costs')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer border-0 ${
                  activeTab === 'costs' ? 'bg-slate-700 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Costs ({customerCosts.length})
              </button>
            </div>

            {/* Search and Date Range Filter */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="relative flex-1 min-w-[200px] sm:w-56">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search voucher, purpose, bank..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs border border-slate-200 outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center gap-1 text-xs text-slate-500">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs outline-none"
                />
                <span>to</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs outline-none"
                />
              </div>

              {(searchTerm || dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    setDateFrom('');
                    setDateTo('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold cursor-pointer border-0"
                >
                  Clear
                </button>
              )}

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={!selectedCustomer || filteredTransactions.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white border-0 shadow-2xs transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                title="Export the rows shown below to Excel"
              >
                <Download size={13} />
                <span>Export Excel</span>
              </button>
            </div>
          </div>

          {/* Ledger Table (scrolls sideways when the columns do not fit) */}
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[1200px] text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider font-bold text-[11px] whitespace-nowrap">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4 text-right">Target (RM)</th>
                  <th className="py-3 px-4 text-right">Deposit (RM)</th>
                  <th className="py-3 px-4 text-right">Target Due (RM)</th>
                  <th className="py-3 px-4 text-right">Refund (RM)</th>
                  <th className="py-3 px-4 text-right">Cost (RM)</th>
                  <th className="py-3 px-4 text-right">Profit (RM)</th>
                  <th className="py-3 px-4 text-center">Slip</th>
                  <th className="py-3 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400 font-medium">
                      {loading
                        ? 'Loading financial ledger data...'
                        : 'No financial transaction records found for this customer.'}
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => {
                    const running = runningBalances.get(tx.id) || { due: 0, profit: 0 };
                    const amountCell = (type: UnifiedTransactionItem['type'], color: string) =>
                      tx.type === type ? (
                        <span className={color}>{tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      );

                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-700">{tx.date}</div>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5" title={tx.purpose}>
                            {tx.voucher_no}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          <div>{tx.payment_method}</div>
                          {tx.bank_name && (
                            <div className="text-[10px] text-slate-400 truncate max-w-[180px]">{tx.bank_name}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold">{amountCell('target', 'text-purple-700')}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold">{amountCell('deposit', 'text-emerald-700')}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-amber-700" title="Target due after this transaction">
                          {running.due.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold">{amountCell('refund', 'text-rose-600')}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold">{amountCell('cost', 'text-orange-600')}</td>
                        <td
                          className={`py-3 px-4 text-right font-mono font-bold ${running.profit < 0 ? 'text-rose-600' : 'text-[#0b4da2]'}`}
                          title="Profit after this transaction"
                        >
                          {running.profit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {tx.receipt_url ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewDocument({
                                    url: tx.receipt_url!,
                                    title: `Slip - ${tx.voucher_no}`,
                                    filename: tx.receipt_filename,
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0b4da2] font-semibold text-[11px] transition-colors cursor-pointer border border-blue-200"
                                title="View slip"
                              >
                                <Eye size={12} />
                                <span>View</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadSlip(tx.receipt_url!, tx.receipt_filename)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-[11px] transition-colors cursor-pointer border border-emerald-200"
                                title="Download slip"
                              >
                                <Download size={12} />
                                <span>Download</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-300 font-mono">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => openEdit(tx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold text-[11px] transition-colors cursor-pointer border border-amber-200"
                            title="Edit this transaction"
                          >
                            <Pencil size={12} />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Edit Transaction Modal (no delete) */}
      {editForm && (() => {
        const t = editForm.type;
        const L = {
          target: { title: 'Edit Target', date: 'Target Due Date', amount: 'Target Amount (RM)', method: 'Payment Terms', bank: 'Target Year', purpose: 'Category', ref: '' },
          deposit: { title: 'Edit Deposit', date: 'Deposit Date', amount: 'Deposit Amount (RM)', method: 'Payment Method', bank: 'Bank Name', purpose: 'Purpose', ref: 'Receipt / Ref No' },
          refund: { title: 'Edit Refund', date: 'Refund Date', amount: 'Refund Amount (RM)', method: 'Payment Method', bank: 'Bank Name', purpose: 'Purpose', ref: 'Voucher / Ref No' },
          cost: { title: 'Edit Cost', date: 'Expense Date', amount: 'Total Cost (RM)', method: 'Payment Method', bank: 'Payment Source', purpose: 'Expense Category', ref: 'Reference No' },
        }[t];
        const input = 'w-full bg-slate-50 border border-slate-300 focus:bg-white focus:border-[#0b4da2] rounded-xl px-3 py-2 text-xs text-slate-900 outline-none';
        const label = 'block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1';
        const set = (key: keyof EditForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
          setEditForm((prev) => (prev ? { ...prev, [key]: e.target.value } : prev));
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveEdit();
              }}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h3 className="text-sm font-black text-slate-900 m-0 flex items-center gap-2">
                  <Pencil size={15} className="text-amber-600" />
                  {L.title}
                </h3>
                <button type="button" onClick={() => setEditForm(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer border-0 bg-transparent">
                  <X size={16} />
                </button>
              </div>
              <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={label}>{L.date} *</label>
                  <input type="date" required value={editForm.date} onChange={set('date')} className={input} />
                </div>
                <div>
                  <label className={label}>{L.amount} *</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={editForm.amount}
                    onChange={set('amount')}
                    disabled={editForm.amountLocked}
                    className={`${input} font-mono disabled:opacity-60`}
                  />
                  {editForm.amountLocked && (
                    <p className="text-[10px] text-slate-500 mt-1 m-0">Total of the cost documents; change the document values on the Customer Cost page.</p>
                  )}
                </div>
                <div>
                  <label className={label}>{L.method}</label>
                  {t === 'deposit' || t === 'refund' ? (
                    <select value={editForm.method} onChange={set('method')} className={input}>
                      {Array.from(new Set([...PAYMENT_METHODS, editForm.method].filter(Boolean))).map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  ) : (
                    <input type="text" value={editForm.method} onChange={set('method')} className={input} />
                  )}
                </div>
                <div>
                  <label className={label}>{L.bank}</label>
                  <input type="text" value={editForm.bank} onChange={set('bank')} className={input} />
                </div>
                {L.ref && (
                  <div>
                    <label className={label}>{L.ref}</label>
                    <input type="text" value={editForm.reference} onChange={set('reference')} className={input} />
                  </div>
                )}
                <div>
                  <label className={label}>{L.purpose}</label>
                  <input type="text" value={editForm.purpose} onChange={set('purpose')} className={input} />
                </div>
                <div>
                  <label className={label}>Status</label>
                  <select value={editForm.status} onChange={set('status')} className={input}>
                    {Array.from(new Set([...STATUS_OPTIONS[t], editForm.status].filter(Boolean))).map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className={label}>Remarks</label>
                  <textarea rows={2} value={editForm.remarks} onChange={set('remarks')} className={`${input} resize-none`} />
                </div>
                {editError && (
                  <div className="sm:col-span-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{editError}</div>
                )}
              </div>
              <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-100 bg-slate-50 shrink-0">
                <button type="button" onClick={() => setEditForm(null)} className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100 cursor-pointer">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0b4da2] hover:bg-[#083a7c] text-white text-xs font-bold cursor-pointer border-0 disabled:opacity-60"
                >
                  <Save size={13} />
                  {isSavingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {editNotice && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl border bg-emerald-50 border-emerald-300 text-emerald-900 text-xs font-semibold">
          {editNotice}
        </div>
      )}

      {/* Slip Document Preview Modal */}
      {previewDocument && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <span className="text-xs font-bold truncate max-w-md">{previewDocument.title}</span>
              <button
                type="button"
                onClick={() => setPreviewDocument(null)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer border-0"
              >
                <X size={15} />
              </button>
            </div>
            <div className="flex-1 p-4 overflow-y-auto flex items-center justify-center bg-slate-50 min-h-[300px]">
              {previewDocument.url.startsWith('data:application/pdf') || previewDocument.url.endsWith('.pdf') ? (
                <iframe
                  src={previewDocument.url.startsWith('data:') ? previewDocument.url : getFileUrl(previewDocument.url)}
                  className="w-full h-[500px] border-0 rounded-lg shadow-xs"
                  title="PDF Preview"
                />
              ) : (
                <img
                  src={getFileUrl(previewDocument.url)}
                  alt="Receipt Document"
                  className="max-w-full max-h-[550px] object-contain rounded-lg shadow-sm border border-slate-200"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CustomerFinancialLedgerPage(props: CustomerFinancialLedgerPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-600 font-semibold text-sm">
          Loading Customer Financial Wallets &amp; Ledger...
        </div>
      }
    >
      <CustomerFinancialLedgerContent {...props} />
    </Suspense>
  );
}
