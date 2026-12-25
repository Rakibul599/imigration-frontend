'use client';

import { ReactNode, useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx-js-style';
import { ChevronLeft, ChevronRight, Download, ExternalLink, FileText, RotateCcw, Search } from 'lucide-react';
import { CustomerDocument, CustomerRecord, getFileUrl } from '@/lib/customerStorage';
import { Company } from '@/lib/companies';
import { ServiceCard, isCoreServiceCard } from '@/lib/serviceStorage';
import { ProgramRecord, fetchPrograms, getStoredPrograms } from '@/lib/programStorage';

export interface CustomerDocumentRow {
  key: string;
  customer: CustomerRecord;
  doc: CustomerDocument;
}

interface CustomerDocumentsTableProps {
  customers: CustomerRecord[];
  companies: Company[];
  services: ServiceCard[];
  title: string;
  subtitle?: string;
  pageSize: number;
  /** Extra buttons in the card header (e.g. a History link). */
  headerActions?: ReactNode;
  /** Show the Excel export button. */
  showExport?: boolean;
  /** Hide the customer / company columns and filters (used for a single customer's documents). */
  singleCustomer?: boolean;
  emptyText?: string;
}

/** Flatten every customer's documents into table rows, newest upload first. */
export function collectDocumentRows(customers: CustomerRecord[]): CustomerDocumentRow[] {
  const rows: CustomerDocumentRow[] = [];
  customers.forEach((customer) => {
    (customer.documents || []).forEach((doc, idx) => {
      rows.push({ key: `${customer.id}_${idx}`, customer, doc });
    });
  });
  return rows.sort((a, b) =>
    String(b.doc.uploaded_at || b.customer.updated_at || '').localeCompare(
      String(a.doc.uploaded_at || a.customer.updated_at || '')
    )
  );
}

function fileExtension(doc: CustomerDocument, fileUrl: string): string {
  const type = doc.type || '';
  if (type.includes('png') || fileUrl.startsWith('data:image/png')) return 'png';
  if (type.includes('jpeg') || type.includes('jpg') || fileUrl.startsWith('data:image/jpeg')) return 'jpg';
  if (type.includes('webp')) return 'webp';
  if (type.includes('word') || type.includes('doc')) return 'docx';
  const fromUrl = fileUrl.split('?')[0].split('.').pop();
  return fromUrl && fromUrl.length <= 5 && !fromUrl.includes('/') ? fromUrl : 'pdf';
}

/** Download one document file with a readable file name. */
export async function downloadCustomerDocument(doc: CustomerDocument, customerName?: string) {
  const fileUrl = getFileUrl(doc.url || doc.dataUrl);
  if (!fileUrl) return;
  const clean = (value: string) => value.trim().replace(/[^a-zA-Z0-9_\-\s]/g, '');
  const filename = `${customerName ? `${clean(customerName)}_` : ''}${clean(doc.name || 'document') || 'document'}.${fileExtension(doc, fileUrl)}`;

  const clickLink = (href: string, newTab = false) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    if (newTab) a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (fileUrl.startsWith('data:') || fileUrl.startsWith('blob:')) {
    clickLink(fileUrl);
    return;
  }
  try {
    const res = await fetch(fileUrl);
    const blobUrl = URL.createObjectURL(await res.blob());
    clickLink(blobUrl);
    URL.revokeObjectURL(blobUrl);
  } catch {
    clickLink(fileUrl, true);
  }
}

function expiryStatus(expireDate?: string): { label: string; className: string } {
  if (!expireDate) return { label: 'No Expiry', className: 'bg-slate-100 text-slate-600 border-slate-200' };
  const days = Math.ceil((new Date(expireDate).getTime() - Date.now()) / 86400000);
  if (Number.isNaN(days)) return { label: 'No Expiry', className: 'bg-slate-100 text-slate-600 border-slate-200' };
  if (days < 0) return { label: 'Expired', className: 'bg-rose-50 text-rose-700 border-rose-200' };
  if (days <= 30) return { label: 'Expiring Soon', className: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { label: 'Valid', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
}

const formatDateTime = (value?: string) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

/**
 * Read-only list of uploaded customer documents with filters, pagination, download and optional export.
 */
export default function CustomerDocumentsTable({
  customers,
  companies,
  services,
  title,
  subtitle,
  pageSize,
  headerActions,
  showExport = false,
  singleCustomer = false,
  emptyText = 'No documents found.',
}: CustomerDocumentsTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [companyFilter, setCompanyFilter] = useState('ALL');
  const [programFilter, setProgramFilter] = useState('ALL');
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);

  useEffect(() => {
    setPrograms(getStoredPrograms());
    fetchPrograms()
      .then((list) => Array.isArray(list) && list.length > 0 && setPrograms(list))
      .catch(() => {});
  }, []);
  const [expiryFilter, setExpiryFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const getCompanyName = (companyId?: string | null) => {
    if (!companyId) return 'Individual';
    const match = companies.find(
      (c) =>
        String(c.id).toLowerCase() === String(companyId).toLowerCase() ||
        String(c.name).toLowerCase() === String(companyId).toLowerCase()
    );
    return match ? match.name : companyId;
  };

  const serviceTitle = (doc: CustomerDocument) =>
    doc.service_name || services.find((s) => s.id === doc.service_id)?.title || '—';

  /** A document's program is its service card's program; core / unknown cards use the customer's program. */
  const documentProgramId = (customer: CustomerRecord, doc: CustomerDocument): string => {
    const card = services.find((s) => s.id === doc.service_id);
    if (card && !isCoreServiceCard(card) && card.program_id != null) return String(card.program_id);
    return customer.program_id ? String(customer.program_id) : '';
  };

  const allRows = useMemo(() => collectDocumentRows(customers), [customers]);

  const programOptions = useMemo(() => {
    const ids = new Set<string>();
    allRows.forEach((r) => {
      const id = documentProgramId(r.customer, r.doc);
      if (id) ids.add(id);
    });
    return Array.from(ids)
      .map((id) => ({ id, name: programs.find((p) => String(p.id) === id)?.name || `Program #${id}` }))
      .sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allRows, services, programs]);

  const companyOptions = useMemo(() => {
    const ids = Array.from(new Set(allRows.map((r) => r.customer.company_id).filter(Boolean))) as string[];
    return ids.map((id) => ({ id, name: getCompanyName(id) })).sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allRows, companies]);

  const serviceOptions = useMemo(() => {
    const titles = new Set<string>();
    allRows.forEach((r) => {
      if (programFilter !== 'ALL' && documentProgramId(r.customer, r.doc) !== programFilter) return;
      const t = serviceTitle(r.doc);
      if (t !== '—') titles.add(t);
    });
    return Array.from(titles).sort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allRows, services, programFilter]);

  // A service card that is not in the chosen program would show nothing, so clear it
  useEffect(() => {
    if (serviceFilter !== 'ALL' && !serviceOptions.includes(serviceFilter)) setServiceFilter('ALL');
  }, [serviceOptions, serviceFilter]);

  const filteredRows = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return allRows.filter(({ customer, doc }) => {
      if (term) {
        const haystack = [customer.full_name, customer.passport_no, customer.nid_no, customer.phone, doc.name, serviceTitle(doc)]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      if (companyFilter !== 'ALL' && String(customer.company_id || '') !== companyFilter) return false;
      if (programFilter !== 'ALL' && documentProgramId(customer, doc) !== programFilter) return false;
      if (serviceFilter !== 'ALL' && serviceTitle(doc) !== serviceFilter) return false;
      if (expiryFilter !== 'ALL' && expiryStatus(doc.expire_date).label !== expiryFilter) return false;
      const uploaded = String(doc.uploaded_at || '').slice(0, 10);
      if (dateFrom && (!uploaded || uploaded < dateFrom)) return false;
      if (dateTo && (!uploaded || uploaded > dateTo)) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allRows, searchTerm, companyFilter, programFilter, serviceFilter, expiryFilter, dateFrom, dateTo, services]);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, companyFilter, programFilter, serviceFilter, expiryFilter, dateFrom, dateTo, customers]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const hasActiveFilters =
    Boolean(searchTerm) || companyFilter !== 'ALL' || programFilter !== 'ALL' || serviceFilter !== 'ALL' || expiryFilter !== 'ALL' || Boolean(dateFrom) || Boolean(dateTo);

  const resetFilters = () => {
    setSearchTerm('');
    setCompanyFilter('ALL');
    setProgramFilter('ALL');
    setServiceFilter('ALL');
    setExpiryFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  const handleExport = () => {
    if (filteredRows.length === 0) {
      alert('No documents to export.');
      return;
    }
    const rows = filteredRows.map(({ customer, doc }, idx) => ({
      SL: idx + 1,
      'Uploaded At': formatDateTime(doc.uploaded_at),
      'Customer Name': customer.full_name,
      'Passport / NID': customer.passport_no || customer.nid_no || '—',
      'Phone No': customer.phone || '—',
      Company: getCompanyName(customer.company_id),
      'Document Name': doc.name || '—',
      'Service Card': serviceTitle(doc),
      'Date of Issue': doc.issue_date || '—',
      'Date of Expire': doc.expire_date || '—',
      'Expiry Status': expiryStatus(doc.expire_date).label,
      'File Size': doc.size || '—',
      'File Link': getFileUrl(doc.url) || '—',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Document History');
    XLSX.writeFile(wb, `customer_document_history_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const inputClass =
    'w-full h-[36px] px-3 text-xs border border-slate-300 rounded-xl bg-white focus:border-[#0b4da2] focus:outline-hidden';
  const columnCount = singleCustomer ? 8 : 10;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 m-0">
            {title} ({filteredRows.length})
          </h3>
          {subtitle && <p className="text-xs text-slate-500 m-0">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {showExport && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer transition-colors"
            >
              <Download size={13} />
              <span>Export Excel</span>
            </button>
          )}
          {headerActions}
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-2">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={singleCustomer ? 'Search document name or service card...' : 'Search customer, passport, phone, document...'}
            className={`${inputClass} pl-9`}
          />
        </div>
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${singleCustomer ? 'lg:grid-cols-6' : 'lg:grid-cols-7'} gap-2 items-end`}>
          {!singleCustomer && (
            <label className="block">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Company</span>
              <select value={companyFilter} onChange={(e) => setCompanyFilter(e.target.value)} className={inputClass}>
                <option value="ALL">All Companies</option>
                {companyOptions.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Program</span>
            <select value={programFilter} onChange={(e) => setProgramFilter(e.target.value)} className={inputClass}>
              <option value="ALL">All Programs</option>
              {programOptions.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Service Card</span>
            <select value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)} className={inputClass}>
              <option value="ALL">All Service Cards</option>
              {serviceOptions.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Expiry</span>
            <select value={expiryFilter} onChange={(e) => setExpiryFilter(e.target.value)} className={inputClass}>
              <option value="ALL">All</option>
              <option value="Valid">Valid</option>
              <option value="Expiring Soon">Expiring Soon</option>
              <option value="Expired">Expired</option>
              <option value="No Expiry">No Expiry</option>
            </select>
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Uploaded From</span>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={inputClass} />
          </label>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Uploaded To</span>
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
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider whitespace-nowrap">
              <th className="py-3 px-4 w-12 text-center">SL</th>
              {!singleCustomer && <th className="py-3 px-4 min-w-[170px]">Customer</th>}
              {!singleCustomer && <th className="py-3 px-4 min-w-[150px]">Company</th>}
              <th className="py-3 px-4 min-w-[170px]">Document Name</th>
              <th className="py-3 px-4 min-w-[150px]">Service Card</th>
              <th className="py-3 px-4 min-w-[110px]">Date of Issue</th>
              <th className="py-3 px-4 min-w-[110px]">Date of Expire</th>
              <th className="py-3 px-4 min-w-[150px]">Uploaded At</th>
              <th className="py-3 px-4 text-center">Status</th>
              <th className="py-3 px-4 text-right">File</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="py-10 text-center text-slate-400">
                  <FileText size={28} className="mx-auto text-slate-300 mb-2" />
                  {hasActiveFilters ? 'No documents match these filters.' : emptyText}
                </td>
              </tr>
            ) : (
              pageRows.map(({ key, customer, doc }, idx) => {
                const status = expiryStatus(doc.expire_date);
                const fileUrl = getFileUrl(doc.url || doc.dataUrl);
                return (
                  <tr key={key} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 text-center font-mono text-slate-400">
                      {(currentPage - 1) * pageSize + idx + 1}
                    </td>
                    {!singleCustomer && (
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{customer.full_name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{customer.passport_no || customer.nid_no || '—'}</div>
                      </td>
                    )}
                    {!singleCustomer && <td className="py-3 px-4 text-slate-700">{getCompanyName(customer.company_id)}</td>}
                    <td className="py-3 px-4 font-semibold text-slate-800">
                      {doc.name || '—'}
                      {doc.size && <div className="text-[10px] text-slate-400 font-normal">{doc.size}</div>}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{serviceTitle(doc)}</td>
                    <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">{doc.issue_date || '—'}</td>
                    <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">{doc.expire_date || '—'}</td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{formatDateTime(doc.uploaded_at)}</td>
                    <td className="py-3 px-4 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${status.className}`}>
                        {status.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {fileUrl ? (
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="View file"
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 inline-flex"
                          >
                            <ExternalLink size={13} />
                          </a>
                          <button
                            type="button"
                            onClick={() => downloadCustomerDocument(doc, customer.full_name)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-white bg-[#0b4da2] hover:bg-[#083b7d] border-0 cursor-pointer"
                          >
                            <Download size={12} />
                            <span>Download</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">No file</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {filteredRows.length > pageSize && (
        <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredRows.length)} of {filteredRows.length}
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
  );
}
