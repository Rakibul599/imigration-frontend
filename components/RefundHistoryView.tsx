'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx-js-style';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  History,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  CustomerRefundAmountRecord,
  fetchCustomerRefunds,
  getStoredCustomerRefunds,
} from '@/lib/customerFinanceStorage';
import { CustomerRecord, fetchCustomersFromBackend, getStoredCustomers } from '@/lib/customerStorage';
import { Company } from '@/lib/companies';
import { fetchCompaniesFromBackend, getStoredCompanies } from '@/lib/companyStorage';
import { ProgramRecord, fetchPrograms, getStoredPrograms } from '@/lib/programStorage';

const PAGE_SIZE = 10;

interface RefundHistoryViewProps {
  /** Route of the refund page, used by the back button (e.g. /customers/refund-amount). */
  refundPageRoute: string;
  /** Only show records of these company ids. null / omitted = all companies. */
  allowedCompanyIds?: string[] | null;
}

/**
 * Full history of customer refund records with filters, pagination and Excel export.
 */
export default function RefundHistoryView({ refundPageRoute, allowedCompanyIds = null }: RefundHistoryViewProps) {
  const [records, setRecords] = useState<CustomerRefundAmountRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [companyFilter, setCompanyFilter] = useState('ALL');
  const [programFilter, setProgramFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setRecords(getStoredCustomerRefunds());
    setCustomers(getStoredCustomers());
    setCompanies(getStoredCompanies());
    setPrograms(getStoredPrograms());

    Promise.allSettled([
      fetchCustomerRefunds().then((list) => Array.isArray(list) && setRecords(list)),
      fetchCustomersFromBackend().then((list) => Array.isArray(list) && list.length > 0 && setCustomers(list)),
      fetchCompaniesFromBackend().then((list) => Array.isArray(list) && list.length > 0 && setCompanies(list)),
      fetchPrograms().then((list) => Array.isArray(list) && list.length > 0 && setPrograms(list)),
    ]).finally(() => setIsLoading(false));

    const handler = () => setRecords(getStoredCustomerRefunds());
    window.addEventListener('customerRefundsUpdated', handler);
    return () => window.removeEventListener('customerRefundsUpdated', handler);
  }, []);

  const customerById = useMemo(() => {
    const map = new Map<string, CustomerRecord>();
    customers.forEach((c) => map.set(String(c.id), c));
    return map;
  }, [customers]);

  const getCompanyName = (companyId?: string | null) => {
    if (!companyId) return 'Individual';
    const match = companies.find(
      (c) => String(c.id).toLowerCase() === String(companyId).toLowerCase()
    );
    return match ? match.name : companyId;
  };

  const getProgramName = (record: CustomerRefundAmountRecord) => {
    if (record.program_name) return record.program_name;
    const customer = customerById.get(String(record.customer_id));
    if (customer?.program_name) return customer.program_name;
    const program = programs.find((p) => String(p.id) === String(customer?.program_id));
    return program?.name || '—';
  };

  const scopedRecords = useMemo(() => {
    if (!allowedCompanyIds) return records;
    const allowed = allowedCompanyIds.map((id) => id.trim().toLowerCase());
    return records.filter((r) => allowed.includes(String(r.company_id || '').trim().toLowerCase()));
  }, [records, allowedCompanyIds]);

  const companyOptions = useMemo(() => {
    const ids = Array.from(new Set(scopedRecords.map((r) => r.company_id).filter(Boolean))) as string[];
    return ids.map((id) => ({ id, name: getCompanyName(id) })).sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedRecords, companies]);

  const programOptions = useMemo(() => {
    const names = new Set<string>();
    scopedRecords.forEach((r) => {
      const name = getProgramName(r);
      if (name && name !== '—') names.add(name);
    });
    return Array.from(names).sort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedRecords, customerById, programs]);

  const categoryOptions = useMemo(
    () => Array.from(new Set(scopedRecords.map((r) => r.purpose).filter(Boolean))).sort(),
    [scopedRecords]
  );

  const statusOptions = useMemo(
    () => Array.from(new Set(scopedRecords.map((r) => r.status).filter(Boolean))).sort(),
    [scopedRecords]
  );

  const filteredRecords = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return scopedRecords
      .filter((r) => {
        if (term) {
          const phone = customerById.get(String(r.customer_id))?.phone || '';
          const haystack = [
            r.customer_name,
            r.passport_no,
            r.nid_no,
            phone,
            r.receipt_no,
            r.purpose,
            r.payment_method,
            r.bank_name,
            r.remarks,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(term)) return false;
        }
        if (companyFilter !== 'ALL' && String(r.company_id || '') !== companyFilter) return false;
        if (programFilter !== 'ALL' && getProgramName(r) !== programFilter) return false;
        if (categoryFilter !== 'ALL' && r.purpose !== categoryFilter) return false;
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        const date = String(r.refund_date || r.created_at || '').slice(0, 10);
        if (dateFrom && date < dateFrom) return false;
        if (dateTo && date > dateTo) return false;
        return true;
      })
      .sort((a, b) =>
        String(b.refund_date || b.created_at || '').localeCompare(String(a.refund_date || a.created_at || ''))
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedRecords, searchTerm, companyFilter, programFilter, categoryFilter, statusFilter, dateFrom, dateTo, customerById, programs]);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, companyFilter, programFilter, categoryFilter, statusFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRecords = filteredRecords.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const filteredTotal = filteredRecords.reduce((sum, r) => sum + (Number(r.refund_amount) || 0), 0);

  const hasActiveFilters =
    Boolean(searchTerm) ||
    companyFilter !== 'ALL' ||
    programFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const resetFilters = () => {
    setSearchTerm('');
    setCompanyFilter('ALL');
    setProgramFilter('ALL');
    setCategoryFilter('ALL');
    setStatusFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  const formatRM = (value: number) =>
    `RM ${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleExport = () => {
    if (filteredRecords.length === 0) {
      alert('No refund history to export.');
      return;
    }
    const rows: Record<string, string | number>[] = filteredRecords.map((r, idx) => ({
      SL: idx + 1,
      'Refund Date': r.refund_date || '—',
      'Voucher No': r.receipt_no || '—',
      'Customer Name': r.customer_name,
      'Passport / NID': r.passport_no || r.nid_no || '—',
      'Phone No': customerById.get(String(r.customer_id))?.phone || '—',
      Company: r.company_name || getCompanyName(r.company_id),
      Program: getProgramName(r),
      Purpose: r.purpose || '—',
      'Payment Method': r.payment_method || '—',
      Bank: [r.bank_name, r.bank_account_no].filter(Boolean).join(' / ') || '—',
      'Refund Amount (RM)': Number(r.refund_amount || 0).toFixed(2),
      Status: r.status || '—',
      Remarks: r.remarks || '',
      'Recorded At': r.created_at ? String(r.created_at).replace('T', ' ').slice(0, 16) : '—',
    }));
    rows.push({
      SL: '',
      'Payment Method': '',
      Bank: 'TOTAL',
      'Refund Amount (RM)': filteredTotal.toFixed(2),
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Refund History');
    XLSX.writeFile(wb, `customer_refund_history_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const inputClass =
    'w-full h-[36px] px-3 text-xs border border-slate-300 rounded-xl bg-white focus:border-[#0b4da2] focus:outline-hidden';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0 border border-indigo-100">
            <History size={22} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-black text-slate-900 m-0">Customer Refund History</h1>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Every refund record ever saved. Filter and export the history.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href={refundPageRoute}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083b7d] no-underline transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Back to Refund Amount</span>
          </Link>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer transition-colors"
          >
            <Download size={14} />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search customer, passport, phone, voucher, bank..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2 items-end">
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Company</span>
            <select value={companyFilter} onChange={(e) => setCompanyFilter(e.target.value)} className={inputClass}>
              <option value="ALL">All Companies</option>
              {companyOptions.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Program</span>
            <select value={programFilter} onChange={(e) => setProgramFilter(e.target.value)} className={inputClass}>
              <option value="ALL">All Programs</option>
              {programOptions.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Purpose</span>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={inputClass}>
              <option value="ALL">All Purposes</option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Status</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputClass}>
              <option value="ALL">All Status</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">From</span>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={inputClass} />
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">To</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={inputClass} />
          </label>
          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
            className="h-[36px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-bold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/50">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 m-0 flex items-center gap-2">
            <FileSpreadsheet size={15} className="text-purple-600" />
            Refund History ({filteredRecords.length})
          </h3>
          <span className="text-xs text-slate-600">
            Total: <strong className="font-mono text-indigo-900">{formatRM(filteredTotal)}</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 w-12 text-center">SL</th>
                <th className="py-3 px-4 min-w-[110px]">Refund Date</th>
                <th className="py-3 px-4 min-w-[120px]">Voucher No</th>
                <th className="py-3 px-4 min-w-[170px]">Customer</th>
                <th className="py-3 px-4 min-w-[130px]">Passport / NID</th>
                <th className="py-3 px-4 min-w-[120px]">Phone No</th>
                <th className="py-3 px-4 min-w-[160px]">Company</th>
                <th className="py-3 px-4 min-w-[130px]">Program</th>
                <th className="py-3 px-4 min-w-[170px]">Purpose</th>
                <th className="py-3 px-4 min-w-[170px]">Payment Method / Bank</th>
                <th className="py-3 px-4 min-w-[130px] text-right">Refund Amount</th>
                <th className="py-3 px-4 min-w-[100px] text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRecords.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-400">
                    {isLoading && records.length === 0 ? 'Loading refund history...' : 'No refund history found for these filters.'}
                  </td>
                </tr>
              ) : (
                pageRecords.map((r, idx) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition-colors align-top">
                    <td className="py-3 px-4 text-center font-mono text-slate-400">
                      {(currentPage - 1) * PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">{r.refund_date || '—'}</td>
                    <td className="py-3 px-4 font-mono text-indigo-700 font-semibold whitespace-nowrap">{r.receipt_no || '—'}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{r.customer_name}</td>
                    <td className="py-3 px-4 font-mono text-slate-700">{r.passport_no || r.nid_no || '—'}</td>
                    <td className="py-3 px-4 font-mono text-slate-700">{customerById.get(String(r.customer_id))?.phone || '—'}</td>
                    <td className="py-3 px-4 text-slate-700">{r.company_name || getCompanyName(r.company_id)}</td>
                    <td className="py-3 px-4 text-slate-700">{getProgramName(r)}</td>
                    <td className="py-3 px-4 text-slate-700">{r.purpose || '—'}</td>
                    <td className="py-3 px-4 text-slate-600">
                      <div className="font-semibold text-slate-800">{r.payment_method || '—'}</div>
                      {r.bank_name && <div className="text-[10px] text-slate-500">{r.bank_name}</div>}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-purple-700 whitespace-nowrap">
                      {formatRM(r.refund_amount)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          r.status === 'Completed' || r.status === 'Processed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : r.status === 'Rejected'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filteredRecords.length > PAGE_SIZE && (
          <div className="p-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filteredRecords.length)} of{' '}
              {filteredRecords.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage(currentPage - 1)}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Previous page"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="px-2 font-semibold">
                Page {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Next page"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
