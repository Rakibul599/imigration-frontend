'use client';

import { getEmployeePanelAccess } from '@/lib/employeePanelAccess';
import { useEffect, useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  ArrowDownCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  FileCheck,
  FileSpreadsheet,
  Lock,
  Plus,
  Printer,
  Receipt,
  ShieldAlert,
  TrendingUp,
  Upload,
  Users,
  X,
} from 'lucide-react';
import Select2Search, { Select2Option } from '@/components/Select2Search';
import {
  CustomerRecord,
  getStoredCustomers,
  fetchCustomersFromBackend,
} from '@/lib/customerStorage';
import {
  getStoredCompanies,
  fetchCompaniesFromBackend,
} from '@/lib/companyStorage';
import { Company, resolveFileUrl } from '@/lib/companies';
import {
  CustomerDepositAmountRecord,
  getStoredCustomerDeposits,
  fetchCustomerDeposits,
  saveCustomerDeposit,
  getCustomerFinanceBalance,
  CustomerFinanceBalance,
  getStoredCustomerTargets,
  getFileUrl,
  CustomerRefundAmountRecord,
  CustomerCompanyCostRecord,
  getStoredCustomerRefunds,
  getStoredCompanyCosts,
  fetchCustomerRefunds,
  fetchCustomerCompanyCosts,
} from '@/lib/customerFinanceStorage';
import { ProgramRecord, fetchPrograms, getStoredPrograms } from '@/lib/programStorage';
import { AgentRecord, fetchAgents, getStoredAgents } from '@/lib/agentStorage';
import {
  ServiceCard,
  getStoredServices,
  fetchServiceCards,
} from '@/lib/serviceStorage';
import { getCurrentUser, getMasterAdminUser, AuthUser } from '@/lib/auth';

const PAYMENT_METHODS = [
  'Bank Transfer',
  'Cash',
  'CDM',
  'Cheque',
  'Online FPX',
  'Direct Debit',
] as const;

interface CustomerDepositAmountViewProps {
  portalType: 'superadmin' | 'masteradmin' | 'employee';
  baseRoute: string; // e.g. '/superadmin/customers', '/masteradmin/customers', '/employee/customers', or '/customers'
}

export default function CustomerDepositAmountView({
  portalType,
  baseRoute,
}: CustomerDepositAmountViewProps) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [agents, setAgents] = useState<AgentRecord[]>([]);
  const [records, setRecords] = useState<CustomerDepositAmountRecord[]>([]);
  const [availableServices, setAvailableServices] = useState<ServiceCard[]>(() => {
    return typeof window !== 'undefined' ? getStoredServices() : [];
  });

  // Selected customer
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const lastAutoFilledCustomerRef = useRef<string>('');

  // Service cards filtered: exclude core cards and exclude cards with zero_cost ON
  const selectableServices = useMemo(() => {
    return availableServices.filter(
      (s) => s.id !== 'customer' && s.id !== 'document-download' && !s.zero_cost
    );
  }, [availableServices]);

  // Form states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formAmount, setFormAmount] = useState<number | ''>('');
  const [formDate, setFormDate] = useState<string>('');
  const [formProgram, setFormProgram] = useState<string>('');
  const [formSector, setFormSector] = useState<string>('');
  const [formMethod, setFormMethod] = useState<string>('');
  const [formBank, setFormBank] = useState<string>('');
  const [formDepositedBy, setFormDepositedBy] = useState('');
  const [formReceiptNo, setFormReceiptNo] = useState('');
  const [formPurpose, setFormPurpose] = useState('');
  const [formReceiptUrl, setFormReceiptUrl] = useState<string | null>(null);
  const [formReceiptFilename, setFormReceiptFilename] = useState<string>('');
  const [formStatus, setFormStatus] = useState<'Payment Success' | 'Payment Pending'>('Payment Success');
  const [formRemarks, setFormRemarks] = useState('');

  const [notification, setNotification] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  // Refunds and costs are needed for the Total Profit card (Deposit − Refund − Cost)
  const [refundRecords, setRefundRecords] = useState<CustomerRefundAmountRecord[]>([]);
  const [costRecords, setCostRecords] = useState<CustomerCompanyCostRecord[]>([]);

  useEffect(() => {
    setRefundRecords(getStoredCustomerRefunds());
    setCostRecords(getStoredCompanyCosts());
    fetchCustomerRefunds()
      .then((list) => {
        if (Array.isArray(list)) setRefundRecords(list);
      })
      .catch(() => {});
    fetchCustomerCompanyCosts()
      .then((list) => {
        if (Array.isArray(list)) setCostRecords(list);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const user =
      portalType === 'masteradmin'
        ? getMasterAdminUser() || getCurrentUser()
        : getCurrentUser();
    setCurrentUser(user);

    setCustomers(getStoredCustomers());
    fetchCustomersFromBackend()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setCustomers(list);
      })
      .catch(() => {});

    setCompanies(getStoredCompanies());
    fetchCompaniesFromBackend()
      .then((compList) => {
        if (Array.isArray(compList) && compList.length > 0) setCompanies(compList);
      })
      .catch(() => {});

    setPrograms(getStoredPrograms());
    fetchPrograms()
      .then((progList) => {
        if (Array.isArray(progList) && progList.length > 0) setPrograms(progList);
      })
      .catch(() => {});

    setAgents(getStoredAgents());
    fetchAgents()
      .then((agentList) => {
        if (Array.isArray(agentList) && agentList.length > 0) setAgents(agentList);
      })
      .catch(() => {});

    fetchServiceCards()
      .then((svcList) => {
        if (Array.isArray(svcList) && svcList.length > 0) setAvailableServices(svcList);
      })
      .catch(() => {});

    const applyEditRecord = (matchRec: CustomerDepositAmountRecord) => {
      setEditingId(String(matchRec.id));
      setSelectedCustomerId(String(matchRec.customer_id));
      setFormAmount(matchRec.deposit_amount);
      setFormDate(matchRec.deposit_date || '');
      setFormProgram(matchRec.program_name || '');
      setFormSector(matchRec.working_sector || matchRec.sector || '');
      setFormMethod(matchRec.payment_method || '');
      setFormBank(matchRec.bank_name || '');
      setFormDepositedBy(matchRec.deposited_by || '');
      setFormReceiptNo(matchRec.receipt_no || '');
      setFormPurpose(matchRec.purpose || '');
      setFormReceiptUrl(matchRec.receipt_url || null);
      setFormReceiptFilename(matchRec.receipt_filename || '');
      setFormStatus(
        matchRec.verification_status === 'Payment Pending' ||
          matchRec.verification_status === 'Pending Verification'
          ? 'Payment Pending'
          : 'Payment Success'
      );
      setFormRemarks(matchRec.remarks || '');
    };

    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const cid = params?.get('customerId');
    const amt = params?.get('amount');
    const editParam = params?.get('editId');

    if (cid) setSelectedCustomerId(cid);
    if (amt && Number(amt) > 0) setFormAmount(Number(amt));

    const storedDeposits = getStoredCustomerDeposits();
    setRecords(storedDeposits);
    if (editParam) {
      const matchRec = storedDeposits.find((r) => String(r.id) === String(editParam));
      if (matchRec) applyEditRecord(matchRec);
    }

    fetchCustomerDeposits()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setRecords(list);
          if (editParam) {
            const matchRec = list.find((r) => String(r.id) === String(editParam));
            if (matchRec) applyEditRecord(matchRec);
          }
        }
      })
      .catch(() => {});

    const handler = () => {
      setRecords(getStoredCustomerDeposits());
    };
    window.addEventListener('customerDepositsUpdated', handler);
    window.addEventListener('customerTargetsUpdated', handler);
    window.addEventListener('customerPendingsUpdated', handler);

    return () => {
      window.removeEventListener('customerDepositsUpdated', handler);
      window.removeEventListener('customerTargetsUpdated', handler);
      window.removeEventListener('customerPendingsUpdated', handler);
    };
  }, [portalType]);

  const showToast = (type: 'success' | 'info' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3500);
  };

  // Employee panel permissions (View / Add / Edit) for Customer Deposit
  const depositAccess = useMemo(
    () =>
      currentUser
        ? getEmployeePanelAccess(currentUser, 'deposit')
        : { view: true, create: false, edit: false, delete: false },
    [currentUser]
  );

  const hasViewAccess = portalType !== 'employee' || depositAccess.view;
  const canCreate = portalType !== 'employee' || depositAccess.create;
  const canEdit = portalType !== 'employee' || depositAccess.edit;

  // Company scoping for MasterAdmin & Employee
  const assignedList = useMemo(() => {
    return currentUser && Array.isArray(currentUser.assigned_companies)
      ? currentUser.assigned_companies
      : [];
  }, [currentUser]);

  const isCompanyPermitted = (compIdentifier?: string | null) => {
    if (portalType === 'superadmin') return true;
    if (assignedList.length === 0) return false;
    if (assignedList.includes('*')) return true;
    if (!compIdentifier) return false;

    const cleanTarget = String(compIdentifier).trim().toLowerCase();
    if (assignedList.some((id) => String(id).trim().toLowerCase() === cleanTarget)) {
      return true;
    }

    const matchedComp = companies.find(
      (c) =>
        String(c.id).trim().toLowerCase() === cleanTarget ||
        String(c.name).trim().toLowerCase() === cleanTarget
    );
    if (matchedComp) {
      return assignedList.some((id) => {
        const cleanAssigned = String(id).trim().toLowerCase();
        return (
          cleanAssigned === String(matchedComp.id).trim().toLowerCase() ||
          cleanAssigned === String(matchedComp.name).trim().toLowerCase()
        );
      });
    }
    return false;
  };

  const scopedCustomers = useMemo(() => {
    if (portalType === 'superadmin') return customers;
    if (assignedList.includes('*')) return customers;
    if (assignedList.length === 0) return [];
    return customers.filter((c) => isCompanyPermitted(c.company_id));
  }, [customers, assignedList, portalType, companies]);

  const customerIdSet = useMemo(() => {
    return new Set(scopedCustomers.map((c) => String(c.id)));
  }, [scopedCustomers]);

  const scopedRecords = useMemo(() => {
    if (portalType === 'superadmin') return records;
    if (assignedList.includes('*')) return records;
    return records.filter(
      (r) =>
        customerIdSet.has(String(r.customer_id)) ||
        isCompanyPermitted(r.company_id) ||
        isCompanyPermitted(r.company_name)
    );
  }, [records, assignedList, portalType, customerIdSet, companies]);

  const selectedCustomer = useMemo(() => {
    if (!selectedCustomerId) return null;
    return scopedCustomers.find((c) => String(c.id) === String(selectedCustomerId)) || null;
  }, [scopedCustomers, selectedCustomerId]);

  // Find company of selected customer
  const companyInfo = useMemo(() => {
    if (!selectedCustomer) return null;
    const compId = selectedCustomer.company_id;
    if (!compId) return null;
    return (
      companies.find(
        (c) =>
          String(c.id) === String(compId) ||
          c.name.toLowerCase() === compId.toLowerCase()
      ) || null
    );
  }, [companies, selectedCustomer]);

  // Resolve agent name helper
  const resolveCustomerAgentName = (cust: CustomerRecord | null) => {
    if (!cust) return '';
    const matched = agents.find(
      (a) =>
        (cust.agent_id && String(a.id) === String(cust.agent_id)) ||
        (cust.agent_name && a.name.toLowerCase() === cust.agent_name.toLowerCase())
    );
    return matched?.name || cust.agent_name || (cust.agent_id ? String(cust.agent_id) : '');
  };

  // Resolve program name helper
  const resolveCustomerProgramName = (cust: CustomerRecord | null) => {
    if (!cust) return '';
    return (
      cust.program_name ||
      programs.find((p) => String(p.id) === String(cust.program_id))?.name ||
      ''
    );
  };

  // Auto-fill Program & Sector (locked), plus Agent Reference & Deposited By when Customer is selected
  useEffect(() => {
    if (selectedCustomer) {
      const pName = resolveCustomerProgramName(selectedCustomer);
      const sName = selectedCustomer.working_sector || '';
      setFormProgram(pName);
      setFormSector(sName);

      if (!editingId && lastAutoFilledCustomerRef.current !== String(selectedCustomer.id)) {
        lastAutoFilledCustomerRef.current = String(selectedCustomer.id);
        setFormReceiptNo(resolveCustomerAgentName(selectedCustomer));
        setFormDepositedBy(selectedCustomer.full_name);
      } else if (!editingId && !formReceiptNo) {
        const resolvedAgent = resolveCustomerAgentName(selectedCustomer);
        if (resolvedAgent) setFormReceiptNo(resolvedAgent);
      }
    } else if (!editingId) {
      lastAutoFilledCustomerRef.current = '';
      setFormProgram('');
      setFormSector('');
      setFormReceiptNo('');
      setFormDepositedBy('');
    }
  }, [selectedCustomer, programs, agents, editingId]);

  const customerOptions: Select2Option[] = useMemo(() => {
    return scopedCustomers.map((c) => ({
      value: String(c.id),
      label: c.full_name,
      subLabel: `${c.passport_no || 'No Passport'} • ${c.company_id || 'Individual'}`,
      badge: c.working_sector || c.status,
    }));
  }, [scopedCustomers]);

  // Deduplicated Agent dropdown options (all registered agents + any existing pre-filled/saved agent name)
  const agentDropdownOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string }>();
    agents.forEach((a) => {
      if (a.name && a.name.trim()) {
        const cleanName = a.name.trim();
        map.set(cleanName.toLowerCase(), {
          value: cleanName,
          label: a.phone ? `${cleanName} (${a.phone})` : cleanName,
        });
      }
    });
    if (formReceiptNo && formReceiptNo.trim()) {
      const cleanCur = formReceiptNo.trim();
      if (!map.has(cleanCur.toLowerCase())) {
        map.set(cleanCur.toLowerCase(), {
          value: cleanCur,
          label: cleanCur,
        });
      }
    }
    return Array.from(map.values());
  }, [agents, formReceiptNo]);

  // Customer Financial Balance calculation
  const customerBalance: CustomerFinanceBalance | null = useMemo(() => {
    if (!selectedCustomerId) return null;
    return getCustomerFinanceBalance(selectedCustomerId);
  }, [selectedCustomerId, records]);

  // Overall financial totals (scoped for non-superadmin)
  const overallTotals = useMemo(() => {
    const inScope = (customerId: number | string) =>
      portalType === 'superadmin' || assignedList.includes('*') || customerIdSet.has(String(customerId));
    const scopedTargets = getStoredCustomerTargets().filter((t) => inScope(t.customer_id));
    const allTargets = scopedTargets.reduce((acc, t) => acc + (Number(t.target_amount) || 0), 0);
    const allDeposits = scopedRecords.reduce((acc, r) => acc + (Number(r.deposit_amount) || 0), 0);

    // Remaining is worked out per customer (target − deposit, never below 0) and then added up,
    // exactly like the backend pending records. A deposit from a customer without a target
    // cannot reduce another customer's due amount.
    const balanceByCustomer = new Map<string, number>();
    scopedTargets.forEach((t) => {
      const key = String(t.customer_id);
      balanceByCustomer.set(key, (balanceByCustomer.get(key) || 0) + (Number(t.target_amount) || 0));
    });
    scopedRecords.forEach((r) => {
      const key = String(r.customer_id);
      balanceByCustomer.set(key, (balanceByCustomer.get(key) || 0) - (Number(r.deposit_amount) || 0));
    });
    const allRemaining = Array.from(balanceByCustomer.values()).reduce((acc, balance) => acc + Math.max(0, balance), 0);
    const allRefunds = refundRecords
      .filter((r) => inScope(r.customer_id))
      .reduce((acc, r) => acc + (Number(r.refund_amount) || 0), 0);
    const allCosts = costRecords
      .filter((c) => inScope(c.customer_id))
      .reduce((acc, c) => acc + (Number(c.total_cost_amount) || 0), 0);
    return {
      target: allTargets,
      deposited: allDeposits,
      // Same formula as the Foreign Customer Wallet: Deposit − Refund − Cost
      profit: allDeposits - allRefunds - allCosts,
      remaining: allRemaining,
    };
  }, [scopedRecords, portalType, assignedList, customerIdSet, refundRecords, costRecords]);

  // Top 4 KPI values (either for selected customer or all)
  const kpiData = useMemo(() => {
    if (customerBalance && selectedCustomer) {
      const customerKey = String(selectedCustomer.id);
      const customerRefunds = refundRecords
        .filter((r) => String(r.customer_id) === customerKey)
        .reduce((acc, r) => acc + (Number(r.refund_amount) || 0), 0);
      const customerCosts = costRecords
        .filter((c) => String(c.customer_id) === customerKey)
        .reduce((acc, c) => acc + (Number(c.total_cost_amount) || 0), 0);
      return {
        target: customerBalance.total_target,
        deposited: customerBalance.total_deposited,
        profit: customerBalance.total_deposited - customerRefunds - customerCosts,
        remaining: customerBalance.net_pending,
      };
    }
    return overallTotals;
  }, [customerBalance, selectedCustomer, overallTotals, refundRecords, costRecords]);

  // Deposit calculation preview during typing
  const depositCalculationPreview = useMemo(() => {
    if (!customerBalance) return null;
    const inputAmount = Number(formAmount) || 0;
    const targetAmount = customerBalance.total_target;
    const editingRecord = editingId ? records.find((r) => String(r.id) === String(editingId)) : null;
    const oldAmount = editingRecord ? Number(editingRecord.deposit_amount) || 0 : 0;
    const baseDeposited = Math.max(0, customerBalance.total_deposited - oldAmount);
    const newTotalDeposited = baseDeposited + inputAmount;
    const remainingPending = Math.max(0, targetAmount - newTotalDeposited);

    return {
      targetAmount,
      baseDeposited,
      inputAmount,
      newTotalDeposited,
      remainingPending,
      hasTarget: targetAmount > 0,
    };
  }, [customerBalance, formAmount, editingId, records]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormReceiptFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setFormReceiptUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate && !editingId) {
      showToast('error', 'You do not have permission to create deposit records.');
      return;
    }
    if (!canEdit && editingId) {
      showToast('error', 'You do not have permission to edit deposit records.');
      return;
    }
    if (!selectedCustomerId || !selectedCustomer) {
      showToast('info', 'Please select a customer.');
      return;
    }
    if (!formAmount || Number(formAmount) <= 0) {
      showToast('info', 'Please enter a valid deposit amount.');
      return;
    }
    if (!formDate) {
      showToast('info', 'Please enter deposit date.');
      return;
    }
    if (!formBank.trim()) {
      showToast('info', 'Please enter a bank name.');
      return;
    }
    if (!formDepositedBy.trim()) {
      showToast('info', 'Please specify who deposited the payment.');
      return;
    }

    const lockedProgram = resolveCustomerProgramName(selectedCustomer) || formProgram.trim();
    const lockedSector = (selectedCustomer.working_sector || formSector).trim();

    const targetSnapshot = depositCalculationPreview?.targetAmount || 0;
    const remainingPendingSnapshot =
      depositCalculationPreview?.remainingPending !== undefined
        ? depositCalculationPreview.remainingPending
        : Math.max(0, targetSnapshot - Number(formAmount));

    const newRecord: CustomerDepositAmountRecord = {
      id: editingId || `dep_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      customer_id: selectedCustomer.id,
      customer_name: selectedCustomer.full_name,
      passport_no: selectedCustomer.passport_no,
      nid_no: selectedCustomer.nid_no,
      company_id: selectedCustomer.company_id,
      company_name: companyInfo?.name || selectedCustomer.company_id,
      program_id: selectedCustomer.program_id,
      program_name: lockedProgram,
      sector: lockedSector,
      working_sector: lockedSector,
      deposit_amount: Number(formAmount),
      target_amount: targetSnapshot,
      remaining_pending: remainingPendingSnapshot,
      deposit_date: formDate,
      payment_method: (formMethod || 'Bank Transfer') as any,
      bank_name: formBank.trim(),
      receipt_no: formReceiptNo.trim(),
      deposited_by: formDepositedBy.trim(),
      purpose: formPurpose || 'Deposit Payment',
      receipt_url: formReceiptUrl || undefined,
      receipt_filename: formReceiptFilename || undefined,
      verification_status: formStatus,
      remarks: formRemarks.trim(),
      created_at: editingId
        ? records.find((r) => String(r.id) === String(editingId))?.created_at ||
          new Date().toISOString()
        : new Date().toISOString(),
    };

    await saveCustomerDeposit(newRecord);
    showToast(
      'success',
      editingId
        ? `Deposit record for "${selectedCustomer.full_name}" updated successfully.`
        : `Deposit of RM ${Number(formAmount).toLocaleString()} recorded successfully.`
    );

    setEditingId(null);
    setFormAmount('');
    setFormDate('');
    setFormProgram(lockedProgram);
    setFormSector(lockedSector);
    setFormBank('');
    setFormPurpose('');
    setFormMethod('');
    setFormReceiptNo(resolveCustomerAgentName(selectedCustomer));
    setFormDepositedBy(selectedCustomer.full_name);
    setFormReceiptUrl(null);
    setFormReceiptFilename('');
    setFormRemarks('');
  };

  /** Deposit records shown in print / export: the selected customer's, or all visible ones. */
  const reportRecords = useMemo(() => {
    const list = selectedCustomerId
      ? scopedRecords.filter((r) => String(r.customer_id) === String(selectedCustomerId))
      : scopedRecords;
    return [...list].sort((a, b) => String(b.deposit_date || '').localeCompare(String(a.deposit_date || '')));
  }, [scopedRecords, selectedCustomerId]);

  const formatRM = (value: number | string | undefined | null) =>
    `RM ${(Number(value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const escapeHtml = (value: unknown) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const getReportRowCompany = (r: CustomerDepositAmountRecord) => {
    if (r.company_name) return r.company_name;
    const comp = companies.find((c) => String(c.id).toLowerCase() === String(r.company_id || '').toLowerCase());
    return comp?.name || r.company_id || '—';
  };

  const handleExportExcel = () => {
    if (reportRecords.length === 0) {
      showToast('error', 'No deposit records to export.');
      return;
    }
    const rows = reportRecords.map((r, idx) => ({
      'SL': idx + 1,
      'Deposit Date': r.deposit_date || '',
      'Customer': r.customer_name || '',
      'Passport No': r.passport_no || '',
      'Company': getReportRowCompany(r),
      'Program': r.program_name || '',
      'Purpose': r.purpose || '',
      'Payment Method': r.payment_method || '',
      'Bank': r.bank_name || '',
      'Reference No': r.receipt_no || '',
      'Deposited By': r.deposited_by || '',
      'Status': r.verification_status || '',
      'Amount (RM)': Number(r.deposit_amount) || 0,
      'Remarks': r.remarks || '',
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.sheet_add_aoa(
      worksheet,
      [
        [],
        ['Summary'],
        ['Total Target Amount (RM)', kpiData.target],
        ['Total Deposit Amount (RM)', kpiData.deposited],
        ['Total Remaining Amount (RM)', kpiData.remaining],
        ['Total Profit (RM)', kpiData.profit],
      ],
      { origin: -1 }
    );
    worksheet['!cols'] = [
      { wch: 5 }, { wch: 13 }, { wch: 24 }, { wch: 14 }, { wch: 28 }, { wch: 16 }, { wch: 22 },
      { wch: 16 }, { wch: 20 }, { wch: 16 }, { wch: 20 }, { wch: 16 }, { wch: 14 }, { wch: 28 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Deposits');
    const namePart = selectedCustomer
      ? selectedCustomer.full_name.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '')
      : 'all_customers';
    XLSX.writeFile(workbook, `customer_deposits_${namePart}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handlePrint = () => {
    if (reportRecords.length === 0 && !selectedCustomer) {
      showToast('error', 'No deposit records to print.');
      return;
    }
    const printedOn = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const rowsHtml = reportRecords.length
      ? reportRecords
          .map(
            (r, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>${escapeHtml(r.deposit_date)}</td>
            ${selectedCustomer ? '' : `<td>${escapeHtml(r.customer_name)}</td>`}
            <td>${escapeHtml(r.purpose)}</td>
            <td>${escapeHtml(r.payment_method)}${r.bank_name ? `<br/><small>${escapeHtml(r.bank_name)}</small>` : ''}</td>
            <td>${escapeHtml(r.receipt_no)}</td>
            <td>${escapeHtml(r.verification_status)}</td>
            <td class="num">${formatRM(r.deposit_amount)}</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="${selectedCustomer ? 7 : 8}" class="empty">No deposit records yet.</td></tr>`;

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Customer Deposit Report - ${escapeHtml(selectedCustomer?.full_name || 'All Customers')}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 24px; font-size: 12px; }
    h1 { font-size: 18px; margin: 0 0 4px; color: #0b4da2; }
    .muted { color: #64748b; font-size: 11px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0b4da2; padding-bottom: 10px; margin-bottom: 14px; gap: 16px; }
    .info { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; margin-bottom: 14px; }
    .info div span { color: #64748b; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; }
    .kpi .label { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: bold; }
    .kpi .value { font-size: 15px; font-weight: bold; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    td.empty { text-align: center; color: #64748b; padding: 16px; }
    tfoot td { font-weight: bold; background: #f8fafc; }
    @media print { body { margin: 10mm; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Customer Deposit Report</h1>
      <div class="muted">Printed on ${printedOn}</div>
    </div>
    <div class="muted" style="text-align:right">${reportRecords.length} deposit record(s)</div>
  </div>
  ${
    selectedCustomer
      ? `<div class="info">
    <div><span>Customer:</span> <strong>${escapeHtml(selectedCustomer.full_name)}</strong></div>
    <div><span>Company:</span> <strong>${escapeHtml(companyInfo?.name || selectedCustomer.company_id || '—')}</strong></div>
    <div><span>Passport No:</span> ${escapeHtml(selectedCustomer.passport_no || '—')}</div>
    <div><span>Program:</span> ${escapeHtml(resolveCustomerProgramName(selectedCustomer) || '—')}</div>
    <div><span>NID No:</span> ${escapeHtml(selectedCustomer.nid_no || '—')}</div>
    <div><span>Sector:</span> ${escapeHtml(selectedCustomer.working_sector || '—')}</div>
  </div>`
      : `<div class="info"><div><span>Scope:</span> <strong>All customers</strong></div></div>`
  }
  <div class="kpis">
    <div class="kpi"><div class="label">Total Target</div><div class="value">${formatRM(kpiData.target)}</div></div>
    <div class="kpi"><div class="label">Total Deposit</div><div class="value" style="color:#047857">${formatRM(kpiData.deposited)}</div></div>
    <div class="kpi"><div class="label">Total Remaining</div><div class="value" style="color:#b45309">${formatRM(kpiData.remaining)}</div></div>
    <div class="kpi"><div class="label">Total Profit</div><div class="value" style="color:${kpiData.profit < 0 ? '#e11d48' : '#0b4da2'}">${formatRM(kpiData.profit)}</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>SL</th>
        <th>Date</th>
        ${selectedCustomer ? '' : '<th>Customer</th>'}
        <th>Purpose</th>
        <th>Method / Bank</th>
        <th>Reference</th>
        <th>Status</th>
        <th class="num">Amount</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr>
        <td colspan="${selectedCustomer ? 6 : 7}" style="text-align:right">Total Deposited</td>
        <td class="num">${formatRM(reportRecords.reduce((sum, r) => sum + (Number(r.deposit_amount) || 0), 0))}</td>
      </tr>
    </tfoot>
  </table>
  <script>window.onload = function () { window.print(); };</script>
</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showToast('error', 'Please allow pop-ups to print the report.');
      return;
    }
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const customerSpecificHistoryCount = useMemo(() => {
    if (!selectedCustomerId) return scopedRecords.length;
    return scopedRecords.filter((r) => String(r.customer_id) === String(selectedCustomerId)).length;
  }, [scopedRecords, selectedCustomerId]);

  if (!hasViewAccess) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4 border border-red-200">
          <Lock size={32} />
        </div>
        <h2 className="text-lg font-bold text-slate-800 m-0">Access Denied: Deposit Amount Module</h2>
        <p className="text-xs text-slate-500 max-w-md mt-1 mb-4">
          Your employee role has not been granted authorization to access the Customer Deposit Amount module. Please contact your Master Admin or Super Administrator.
        </p>
        <Link
          href={baseRoute}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083c80] px-4 py-2 rounded-xl transition-all no-underline"
        >
          <ArrowLeft size={14} />
          <span>Back to Customers</span>
        </Link>
      </div>
    );
  }

  /** Customer picker, shown at the top of the deposit form (or in the header when the form is hidden). */
  const renderCustomerSelect = () => (
    <div>
      <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
        <Users size={14} className="text-emerald-600" />
        <span>Select Customer <span className="text-red-500">*</span></span>
      </label>
      <Select2Search
        options={customerOptions}
        value={selectedCustomerId}
        onChange={(val) => {
          setSelectedCustomerId(val);
          lastAutoFilledCustomerRef.current = '';
          const cust = scopedCustomers.find((c) => String(c.id) === String(val)) || null;
          if (cust) {
            setFormProgram(resolveCustomerProgramName(cust));
            setFormSector(cust.working_sector || '');
            setFormReceiptNo(resolveCustomerAgentName(cust));
            setFormDepositedBy(cust.full_name);
          } else {
            setFormProgram('');
            setFormSector('');
            setFormReceiptNo('');
            setFormDepositedBy('');
          }
        }}
        placeholder=""
      />
    </div>
  );

  return (
    <div className="space-y-6 max-w-full min-w-0">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-xl border flex items-center gap-3 text-xs animate-in slide-in-from-bottom-5 duration-200 ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : notification.type === 'error'
              ? 'bg-red-50 border-red-300 text-red-900'
              : 'bg-blue-50 border-blue-300 text-blue-900'
          }`}
        >
          {notification.type === 'error' ? (
            <ShieldAlert size={18} className="text-red-600 shrink-0" />
          ) : (
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
          )}
          <span className="font-semibold">{notification.message}</span>
          <button
            onClick={() => setNotification(null)}
            className="ml-3 text-slate-400 hover:text-slate-700 p-1 bg-transparent border-0 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* 1. TOP CUSTOMER SELECTION & COMPANY/CUSTOMER IDENTITY BAR */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {!(canCreate || editingId) && <div className="w-full md:w-96">{renderCustomerSelect()}</div>}

          <div className="flex items-center gap-2 flex-wrap md:ml-auto">
            <Link
              href={
                selectedCustomerId
                  ? `${baseRoute}/deposit-amount/history?customerId=${selectedCustomerId}`
                  : `${baseRoute}/deposit-amount/history`
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors no-underline"
            >
              <Receipt size={14} />
              <span>Previous Payment History ({customerSpecificHistoryCount})</span>
            </Link>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
              title={selectedCustomer ? `Print deposit report for ${selectedCustomer.full_name}` : 'Print deposit report'}
            >
              <Printer size={14} className="text-[#0b4da2]" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-700 transition-colors cursor-pointer"
              title="Export deposit records to Excel"
            >
              <FileSpreadsheet size={14} />
              <span>Export</span>
            </button>

            <Link
              href={baseRoute}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors no-underline"
            >
              <Users size={14} />
              <span>Customer List</span>
            </Link>
          </div>
        </div>

        {/* Left Side: Company Name & Logo | Right Side: Customer Pic & Name */}
        {selectedCustomer ? (
          <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-r from-slate-50/90 via-white to-emerald-50/40 border border-slate-200/90 flex flex-col sm:flex-row items-center justify-around gap-4 sm:gap-6 shadow-2xs">
            {/* Left side: Company Logo on Top, Name Underneath */}
            <div className="flex flex-col items-center text-center max-w-[240px]">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center justify-center p-2 overflow-hidden transition-all hover:shadow-xs">
                {companyInfo?.logo ? (
                  <img
                    src={resolveFileUrl(companyInfo.logo)}
                    alt={companyInfo.name || 'Company'}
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
                {companyInfo?.name || selectedCustomer.company_id || selectedCustomer.other_company_name || 'Direct Employer'}
              </h3>
              <div className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-full mt-1">
                {companyInfo?.sector || selectedCustomer.working_sector || 'Corporate'}
              </div>
            </div>

            {/* Divider in between on larger screens */}
            <div className="hidden sm:block h-16 w-px bg-slate-200" />

            {/* Right side: Customer Pic on Top, Name Underneath */}
            <div className="flex flex-col items-center text-center max-w-[240px]">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white border-2 border-emerald-500/30 shadow-2xs flex items-center justify-center p-0.5 overflow-hidden transition-all hover:shadow-xs">
                {selectedCustomer.profile_image || selectedCustomer.profile_pic ? (
                  <img
                    src={getFileUrl(selectedCustomer.profile_image || selectedCustomer.profile_pic)}
                    alt={selectedCustomer.full_name}
                    className="w-full h-full object-cover rounded-lg"
                  />
                ) : (
                  <div className="w-full h-full rounded-lg bg-gradient-to-br from-emerald-500 to-teal-700 text-white font-black text-xl sm:text-2xl flex items-center justify-center shadow-inner">
                    {selectedCustomer.full_name.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-2 block">
                Customer / Worker
              </span>
              <h3 className="text-sm sm:text-base font-black text-slate-900 m-0 mt-0.5 leading-snug">
                {selectedCustomer.full_name}
              </h3>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                <span>Passport: {selectedCustomer.passport_no || 'N/A'}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-400">
            Select a customer above to view company details and customer profile.
          </div>
        )}
      </div>

      {/* 2. TOP 4 KPI CARDS: Total Target, Total Deposit, Total Remaining, Total Profit */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Target Amount */}
        <div className="admin-stat-card bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider leading-snug">
              Total Target Amount
            </span>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0b4da2] flex items-center justify-center shrink-0 border border-blue-100">
              <DollarSign size={20} />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xl 2xl:text-2xl font-black text-blue-900 font-mono whitespace-nowrap truncate">
              RM {kpiData.target.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-blue-600 font-medium">Agreed target goal</div>
          </div>
        </div>

        {/* Card 2: Total Deposit Amount */}
        <div className="admin-stat-card bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider leading-snug">
              Total Deposit Amount
            </span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <ArrowDownCircle size={20} />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xl 2xl:text-2xl font-black text-emerald-700 font-mono whitespace-nowrap truncate">
              RM {kpiData.deposited.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-emerald-600 font-semibold">Total received</div>
          </div>
        </div>

        {/* Card 3: Total Remaining Amount */}
        <div className="admin-stat-card bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider leading-snug">
              Total Remaining Amount
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
              <Clock size={20} />
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-xl 2xl:text-2xl font-black text-amber-800 font-mono whitespace-nowrap truncate">
              RM {kpiData.remaining.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-amber-600 font-medium">Pending dues left</div>
          </div>
        </div>

        {/* Card 4: Total Profit (Deposit − Refund − Cost) */}
        <div className="admin-stat-card bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider leading-snug">
              Total Profit
            </span>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${kpiData.profit < 0 ? 'bg-rose-50 text-rose-600 border-rose-100' : 'bg-indigo-50 text-indigo-600 border-indigo-100'}`}>
              <TrendingUp size={20} />
            </div>
          </div>
          <div className="min-w-0">
            <div className={`text-xl 2xl:text-2xl font-black font-mono ${kpiData.profit < 0 ? 'text-rose-600' : 'text-indigo-900'} whitespace-nowrap truncate`}>
              RM {kpiData.profit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </div>
            <div className={`text-[10px] font-medium ${kpiData.profit < 0 ? 'text-rose-600' : 'text-indigo-600'}`}>Deposit − Refund − Cost</div>
          </div>
        </div>
      </div>

      {/* 3. PREVIOUS PAYMENT HISTORY CARD (Clicking opens dedicated history page) */}
      <div className="bg-gradient-to-r from-indigo-50/70 via-white to-slate-50/70 border border-indigo-100 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Receipt size={24} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 m-0">Previous Payment History</h3>
              {customerSpecificHistoryCount > 0 && (
                <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2.5 py-0.5 rounded-full border border-indigo-200">
                  {customerSpecificHistoryCount} records
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              {selectedCustomer
                ? `Click to view all past payment receipts, ledger records, and statement archives for ${selectedCustomer.full_name}`
                : 'Click to open the separate payment history page with full search and multi-criteria filters'}
            </p>
          </div>
        </div>

        <Link
          href={
            selectedCustomerId
              ? `${baseRoute}/deposit-amount/history?customerId=${selectedCustomerId}`
              : `${baseRoute}/deposit-amount/history`
          }
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer shrink-0 no-underline"
        >
          <Receipt size={14} />
          <span>View Payment History</span>
          <ArrowRight size={13} />
        </Link>
      </div>

      {/* 4. FORM: RECORD CUSTOMER DEPOSIT */}
      {(canCreate || editingId) && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                <Plus size={16} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  {editingId ? 'Edit Deposit Record' : 'Record Customer Deposit'}
                </h2>
                <p className="text-xs text-slate-500 m-0">
                  Enter deposit amount, bank name, payment document purpose, and voucher slip.
                </p>
              </div>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setFormAmount('');
                  setFormDate('');
                  setFormProgram(selectedCustomer ? resolveCustomerProgramName(selectedCustomer) : '');
                  setFormSector(selectedCustomer ? selectedCustomer.working_sector || '' : '');
                  setFormBank('');
                  setFormPurpose('');
                  setFormMethod('');
                  setFormReceiptNo(selectedCustomer ? resolveCustomerAgentName(selectedCustomer) : '');
                  setFormDepositedBy(selectedCustomer ? selectedCustomer.full_name : '');
                  setFormReceiptUrl(null);
                  setFormReceiptFilename('');
                  setFormRemarks('');
                }}
                className="text-xs text-red-600 hover:text-red-700 font-semibold px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* Customer selection sits directly above the deposit form fields */}
          <div className="mb-5 p-4 bg-emerald-50/40 border border-emerald-100 rounded-xl">
            <div className="w-full md:max-w-md">{renderCustomerSelect()}</div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Grid 1: Amount, Date, Program (Locked), Sector (Locked), Purpose, Method, Bank, Deposited By, Ref (Agent Dropdown), Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. Deposit Amount */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Deposit Amount (RM) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">RM</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full pl-10 pr-3 py-2 text-xs font-bold font-mono border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white"
                  />
                </div>
              </div>

              {/* 2. Deposit Date */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Deposit Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white font-mono"
                />
              </div>

              {/* 3. Program (Auto-selected & Disabled) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <span>Program</span>
                  <span className="text-[10px] font-semibold text-slate-400">(Auto)</span>
                </label>
                <input
                  type="text"
                  value={formProgram}
                  disabled
                  readOnly
                  placeholder="Auto-selected from customer"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-100 font-semibold text-slate-600 cursor-not-allowed select-none"
                />
              </div>

              {/* 4. Sector (Auto-selected & Disabled) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  <span>Sector</span>
                  <span className="text-[10px] font-semibold text-slate-400">(Auto)</span>
                </label>
                <input
                  type="text"
                  value={formSector}
                  disabled
                  readOnly
                  placeholder="Auto-selected from customer"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-100 font-semibold text-slate-600 cursor-not-allowed select-none"
                />
              </div>

              {/* 5. Payment Purpose: Service Cards & Documents Select */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Payment Purpose (Document) <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={formPurpose}
                  onChange={(e) => setFormPurpose(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white font-medium"
                >
                  <option value="">Select Purpose (Document)</option>
                  {selectableServices.length > 0 && (
                    <optgroup label="Service Cards">
                      {selectableServices.map((svc) => (
                        <option key={svc.id} value={svc.title}>
                          {svc.title}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {selectedCustomer?.documents && selectedCustomer.documents.length > 0 && (
                    <optgroup label="Customer Profile Documents">
                      {selectedCustomer.documents.map((d, i) => (
                        <option key={i} value={d.name}>
                          {d.name} {d.service_name ? `[${d.service_name}]` : ''}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              {/* 6. Payment Method */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Payment Method <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={formMethod}
                  onChange={(e) => setFormMethod(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white font-semibold"
                >
                  <option value="">Select Payment Method</option>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {/* 7. Deposit Bank Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Deposit Bank Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formBank}
                  onChange={(e) => setFormBank(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white font-medium text-slate-900"
                />
              </div>

              {/* 8. Deposited By (Name) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Deposited By (Name) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formDepositedBy}
                  onChange={(e) => setFormDepositedBy(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white"
                />
              </div>

              {/* 9. Reference No (Agent Name Dropdown) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Reference No (Agent Name)
                </label>
                <select
                  value={formReceiptNo}
                  onChange={(e) => setFormReceiptNo(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white font-medium text-slate-900"
                >
                  <option value="">Select Agent (Reference No)</option>
                  {agentDropdownOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* 10. Status: 2 Options (Payment Success, Payment Pending) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Payment Status <span className="text-red-500">*</span>
                </label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white font-semibold"
                >
                  <option value="Payment Success">Payment Success</option>
                  <option value="Payment Pending">Payment Pending</option>
                </select>
              </div>
            </div>

            {/* Grid 2: Bank Slip Upload (span 2) & Remarks / Notes (span 2) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              {/* Slip Upload */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-colors">
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Bank Slip / Voucher Upload
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs cursor-pointer transition-colors shrink-0">
                    <Upload size={13} className="text-emerald-600" />
                    <span>Choose File</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {formReceiptFilename ? (
                    <span className="text-xs text-emerald-700 font-semibold truncate flex items-center gap-1.5 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                      <FileCheck size={14} className="shrink-0 text-emerald-600" />
                      <span className="truncate">{formReceiptFilename}</span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400 italic">No voucher attached (optional)</span>
                  )}
                </div>
              </div>

              {/* Remarks / Notes - Cohesive & Aligned */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 transition-colors">
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Remarks / Notes
                </label>
                <input
                  type="text"
                  value={formRemarks}
                  onChange={(e) => setFormRemarks(e.target.value)}
                  className="w-full h-[38px] px-3 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white"
                />
              </div>
            </div>

            {/* Submit Action */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <div className="text-xs text-slate-500">
                {selectedCustomer && (
                  <span>
                    Customer: <strong className="text-slate-800">{selectedCustomer.full_name}</strong> |
                    Target:{' '}
                    <strong className="text-blue-900 font-mono">
                      RM {depositCalculationPreview?.targetAmount.toLocaleString()}
                    </strong>{' '}
                    | Pending Left:{' '}
                    <strong className="text-amber-800 font-mono">
                      RM {depositCalculationPreview?.remainingPending.toLocaleString()}
                    </strong>
                  </span>
                )}
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 bg-[#22a34a] hover:bg-[#1b843c] text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer border-0"
              >
                <CheckCircle2 size={15} />
                <span>{editingId ? 'Update Deposit Entry' : 'Record Customer Deposit'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
