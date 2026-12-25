'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx-js-style';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit2,
  FileSpreadsheet,
  History,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  CompanyCostDocument,
  CustomerCompanyCostRecord,
  fetchCustomerCompanyCosts,
  getStoredCompanyCosts,
} from '@/lib/customerFinanceStorage';
import { CustomerRecord, fetchCustomersFromBackend, getStoredCustomers } from '@/lib/customerStorage';
import { Company } from '@/lib/companies';
import { fetchCompaniesFromBackend, getStoredCompanies } from '@/lib/companyStorage';
import { ProgramRecord, fetchPrograms, getStoredPrograms } from '@/lib/programStorage';
import { ServiceCard, fetchServiceCards, getStoredServices } from '@/lib/serviceStorage';
import { resolveCostProgram } from '@/lib/costProgram';

const PAGE_SIZE = 10;

interface CostHistoryViewProps {
  /** Route of the cost page, used by the back button (e.g. /customers/company-cost). */
  costPageRoute: string;
  /** Only show records of these company ids. null / omitted = all companies. */
  allowedCompanyIds?: string[] | null;
}

/**
 * Full history of customer cost records with filters, pagination and Excel export.
 */
export default function CostHistoryView({ costPageRoute, allowedCompanyIds = null }: CostHistoryViewProps) {
  const [records, setRecords] = useState<CustomerCompanyCostRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [services, setServices] = useState<ServiceCard[]>([]);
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
    setRecords(getStoredCompanyCosts());
    setCustomers(getStoredCustomers());
    setCompanies(getStoredCompanies());
    setPrograms(getStoredPrograms());
    setServices(getStoredServices());

    Promise.allSettled([
      fetchCustomerCompanyCosts().then((list) => Array.isArray(list) && setRecords(list)),
      fetchCustomersFromBackend().then((list) => Array.isArray(list) && list.length > 0 && setCustomers(list)),
      fetchCompaniesFromBackend().then((list) => Array.isArray(list) && list.length > 0 && setCompanies(list)),
      fetchPrograms().then((list) => Array.isArray(list) && setPrograms(list)),
      fetchServiceCards().then((list) => Array.isArray(list) && list.length > 0 && setServices(list)),
    ]).finally(() => setIsLoading(false));

    const handler = () => setRecords(getStoredCompanyCosts());
    window.addEventListener('companyCostsUpdated', handler);
    return () => window.removeEventListener('companyCostsUpdated', handler);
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

  const getProgramName = (record: CustomerCompanyCostRecord) =>
    resolveCostProgram(record, customerById.get(String(record.customer_id)), programs, services)?.name || '—';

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

  // Every program the user can see (Master Admin: scoped inside fetchPrograms), plus any found on records
  const programOptions = useMemo(() => {
    const names = new Set<string>(programs.map((p) => p.name));
    scopedRecords.forEach((r) => {
      const name = getProgramName(r);
      if (name && name !== '—') names.add(name);
    });
    return Array.from(names).sort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedRecords, customerById, programs, services]);

  const categoryOptions = useMemo(
    () => Array.from(new Set(scopedRecords.map((r) => r.expense_category).filter(Boolean))).sort(),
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
            r.reference_no,
            r.expense_category,
            r.payment_source,
            ...(r.documents || []).map((d) => d.name),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(term)) return false;
        }
        if (companyFilter !== 'ALL' && String(r.company_id || '') !== companyFilter) return false;
        if (programFilter !== 'ALL' && getProgramName(r) !== programFilter) return false;
        if (categoryFilter !== 'ALL' && r.expense_category !== categoryFilter) return false;
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        const date = String(r.expense_date || r.created_at || '').slice(0, 10);
        if (dateFrom && date < dateFrom) return false;
        if (dateTo && date > dateTo) return false;
        return true;
      })
      .sort((a, b) =>
        String(b.expense_date || b.created_at || '').localeCompare(String(a.expense_date || a.created_at || ''))
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopedRecords, searchTerm, companyFilter, programFilter, categoryFilter, statusFilter, dateFrom, dateTo, customerById, programs, services]);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, companyFilter, programFilter, categoryFilter, statusFilter, dateFrom, dateTo]);

  // One row per cost document (a record without documents still gets one row)
  const historyRows = useMemo(
    () =>
      filteredRecords.flatMap((r) => {
        const docs = Array.isArray(r.documents) ? r.documents : [];
        if (docs.length === 0) return [{ key: `${r.id}`, record: r, doc: null as CompanyCostDocument | null }];
        return docs.map((d, i) => ({ key: `${r.id}-${d.id || i}`, record: r, doc: d as CompanyCostDocument | null }));
      }),
    [filteredRecords]
  );
  const rowAmount = (row: { record: CustomerCompanyCostRecord; doc: CompanyCostDocument | null }) =>
    Number(row.doc ? row.doc.value : row.record.total_cost_amount) || 0;

  const totalPages = Math.max(1, Math.ceil(historyRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = historyRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const filteredTotal = filteredRecords.reduce((sum, r) => sum + (Number(r.total_cost_amount) || 0), 0);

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
    if (historyRows.length === 0) {
      alert('No cost history to export.');
      return;
    }
    const rows: Record<string, string | number>[] = historyRows.map(({ record: r, doc }, idx) => ({
      SL: idx + 1,
      'Expense Date': r.expense_date || '—',
      'Reference No': r.reference_no || '—',
      'Customer Name': r.customer_name,
      'Passport / NID': r.passport_no || r.nid_no || '—',
      'Phone No': customerById.get(String(r.customer_id))?.phone || '—',
      Company: getCompanyName(r.company_id),
      Program: getProgramName(r),
      'Cost Category': r.expense_category || '—',
      'Payment Source': r.payment_source || '—',
      'Expense Receiver Name': doc?.name || '—',
      'Amount (RM)': Number(doc ? doc.value : r.total_cost_amount || 0).toFixed(2),
      Status: r.status,
      'Recorded At': r.created_at ? String(r.created_at).replace('T', ' ').slice(0, 16) : '—',
    }));
    rows.push({
      SL: '',
      'Expense Date': '',
      'Reference No': '',
      'Customer Name': '',
      'Passport / NID': '',
      'Phone No': '',
      Company: '',
      Program: '',
      'Cost Category': '',
      'Payment Source': '',
      'Expense Receiver Name': 'TOTAL',
      'Amount (RM)': filteredTotal.toFixed(2),
      Status: '',
      'Recorded At': '',
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Cost History');
    XLSX.writeFile(wb, `customer_cost_history_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const inputClass =
    'w-full h-[36px] px-3 text-xs border border-slate-300 rounded-xl bg-white focus:border-[#0b4da2] focus:outline-hidden';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={costPageRoute}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083b7d] no-underline transition-colors shrink-0"
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </Link>
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0 border border-indigo-100">
            <History size={22} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-black text-slate-900 m-0">Customer Cost History</h1>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Every cost record ever saved. Filter and export the history.
            </p>
          </div>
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
            placeholder="Search customer, passport, phone, reference, document..."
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
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Category</span>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={inputClass}>
              <option value="ALL">All Categories</option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Status</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputClass}>
              <option value="ALL">All Status</option>
              <option value="Paid">Paid</option>
              <option value="Incurred">Incurred</option>
              <option value="Reconciled">Reconciled</option>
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
            <FileSpreadsheet size={15} className="text-indigo-600" />
            Cost History ({historyRows.length})
          </h3>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-600">
              Total: <strong className="font-mono text-indigo-900">{formatRM(filteredTotal)}</strong>
            </span>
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

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4 w-12 text-center">SL</th>
                <th className="py-3 px-4 min-w-[110px]">Expense Date</th>
                <th className="py-3 px-4 min-w-[120px]">Reference No</th>
                <th className="py-3 px-4 min-w-[170px]">Customer</th>
                <th className="py-3 px-4 min-w-[130px]">Passport / NID</th>
                <th className="py-3 px-4 min-w-[120px]">Phone No</th>
                <th className="py-3 px-4 min-w-[160px]">Company</th>
                <th className="py-3 px-4 min-w-[130px]">Program</th>
                <th className="py-3 px-4 min-w-[170px]">Category</th>
                <th className="py-3 px-4 min-w-[180px]">Expense Receiver Name</th>
                <th className="py-3 px-4 min-w-[130px] text-right">Amount</th>
                <th className="py-3 px-4 min-w-[100px] text-center">Status</th>
                <th className="py-3 px-4 min-w-[80px] text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-slate-400">
                    {isLoading && records.length === 0 ? 'Loading cost history...' : 'No cost history found for these filters.'}
                  </td>
                </tr>
              ) : (
                pageRows.map((row, idx) => {
                  const { record: r, doc } = row;
                  return (
                  <tr key={row.key} className="hover:bg-slate-50/70 transition-colors align-top">
                    <td className="py-3 px-4 text-center font-mono text-slate-400">
                      {(currentPage - 1) * PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 whitespace-nowrap">{r.expense_date || '—'}</td>
                    <td className="py-3 px-4 font-mono text-indigo-700 font-semibold whitespace-nowrap">{r.reference_no || '—'}</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{r.customer_name}</td>
                    <td className="py-3 px-4 font-mono text-slate-700">{r.passport_no || r.nid_no || '—'}</td>
                    <td className="py-3 px-4 font-mono text-slate-700">{customerById.get(String(r.customer_id))?.phone || '—'}</td>
                    <td className="py-3 px-4 text-slate-700">{getCompanyName(r.company_id)}</td>
                    <td className="py-3 px-4 text-slate-700">{getProgramName(r)}</td>
                    <td className="py-3 px-4 text-slate-700">{r.expense_category || '—'}</td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{doc?.name || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-indigo-950 whitespace-nowrap">
                      {formatRM(rowAmount(row))}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          r.status === 'Paid'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : r.status === 'Reconciled'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Link
                        href={`${costPageRoute}?edit=${encodeURIComponent(String(r.id))}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-slate-600 hover:text-blue-600 text-[11px] font-semibold no-underline"
                        title="Edit record"
                      >
                        <Edit2 size={12} />
                        <span>Edit</span>
                      </Link>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {historyRows.length > PAGE_SIZE && (
          <div className="p-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, historyRows.length)} of{' '}
              {historyRows.length}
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
