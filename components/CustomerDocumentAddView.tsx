'use client';

import { getEmployeePanelAccess } from '@/lib/employeePanelAccess';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, FileText, Loader2, Plus, Trash2, Upload, X } from 'lucide-react';
import { AuthUser, getCurrentUser, getMasterAdminUser } from '@/lib/auth';
import { Company, resolveFileUrl } from '@/lib/companies';
import { fetchCompaniesFromBackend, getStoredCompanies } from '@/lib/companyStorage';
import {
  CustomerDocument,
  CustomerRecord,
  fetchCustomerById,
  getFileUrl,
  updateCustomer,
} from '@/lib/customerStorage';
import {
  ServiceCard,
  fetchServiceCards,
  getStoredServices,
  isCoreServiceCard,
  sortCardsForProgram,
} from '@/lib/serviceStorage';
import { ProgramRecord, fetchPrograms, getStoredPrograms } from '@/lib/programStorage';

interface CustomerDocumentAddViewProps {
  portalType: 'masteradmin' | 'employee' | 'superadmin';
  /** Route of the Documents Upload page (e.g. /customers/documents). */
  documentsPageRoute: string;
}

interface NewDocumentRow extends CustomerDocument {
  rowId: string;
  fileName: string;
  /** Program picked for this row; only used to list its service cards, not saved with the document. */
  program_id: string;
}

const newRow = (): NewDocumentRow => ({
  rowId: `row_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  fileName: '',
  program_id: '',
  name: '',
  issue_date: '',
  expire_date: '',
  dataUrl: '',
  size: '',
  type: 'application/pdf',
  service_id: '',
  service_name: '',
});

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

/**
 * Separate page to upload new documents for one customer: add rows one by one, then upload them together.
 * Existing documents are kept as they are.
 */
export default function CustomerDocumentAddView({ portalType, documentsPageRoute }: CustomerDocumentAddViewProps) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [customerId, setCustomerId] = useState<string>('');
  const [customer, setCustomer] = useState<CustomerRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [services, setServices] = useState<ServiceCard[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [rows, setRows] = useState<NewDocumentRow[]>([newRow()]);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    setCurrentUser(portalType === 'masteradmin' ? getMasterAdminUser() || getCurrentUser() : getCurrentUser());
    setCompanies(getStoredCompanies());
    setServices(getStoredServices());
    setPrograms(getStoredPrograms());
    fetchPrograms().then((list) => Array.isArray(list) && list.length > 0 && setPrograms(list)).catch(() => {});
    fetchCompaniesFromBackend().then((list) => Array.isArray(list) && list.length > 0 && setCompanies(list)).catch(() => {});
    fetchServiceCards().then((list) => Array.isArray(list) && list.length > 0 && setServices(list)).catch(() => {});

    const id = new URLSearchParams(window.location.search).get('customerId') || '';
    setCustomerId(id);
    if (!id) {
      setIsLoading(false);
      return;
    }
    fetchCustomerById(id)
      .then((record) => setCustomer(record))
      .catch(() => setCustomer(null))
      .finally(() => setIsLoading(false));
  }, [portalType]);

  const hasAccess = useMemo(() => {
    if (!customer || portalType === 'superadmin') return true;
    const assigned = currentUser?.assigned_companies || [];
    if (assigned.length === 0 || assigned.includes('*')) return true;
    return assigned.some((id) => String(id).toLowerCase().trim() === String(customer.company_id || '').toLowerCase().trim());
  }, [customer, currentUser, portalType]);

  const company = useMemo(() => {
    if (!customer?.company_id) return null;
    const id = String(customer.company_id).toLowerCase();
    return companies.find((c) => String(c.id).toLowerCase() === id || c.name.toLowerCase() === id) || null;
  }, [customer, companies]);

  /**
   * Programs a document can be filed under: the company's programs (a company without programs
   * uses the Default Program), so the file always shows on the company's dashboard. The customer's
   * own program is listed first.
   */
  const documentPrograms = useMemo(() => {
    const fromCompany = company
      ? (Array.isArray(company.program_ids) && company.program_ids.length > 0
          ? company.program_ids
          : company.program_id
            ? [company.program_id]
            : []
        ).map((id) => String(id).trim()).filter(Boolean)
      : [];
    const defaultProgram = programs.find((p) => (p.code || '').toUpperCase() === 'DEFAULT');
    const ids = fromCompany.length > 0 ? fromCompany : defaultProgram ? [String(defaultProgram.id)] : [];
    const customerProgram = customer?.program_id ? String(customer.program_id).trim() : '';
    const ordered = customerProgram && ids.includes(customerProgram)
      ? [customerProgram, ...ids.filter((id) => id !== customerProgram)]
      : ids;
    return ordered
      .map((id) => programs.find((p) => String(p.id) === id))
      .filter((p): p is ProgramRecord => Boolean(p));
  }, [programs, company, customer]);

  /**
   * Service cards of one program, in that program's order. The shared document card
   * (document-download) takes files in every program; the Customer card does not.
   */
  const cardsOfProgram = (programId: string): ServiceCard[] => {
    if (!programId) return [];
    const program = programs.find((p) => String(p.id) === programId);
    // Sort with every core card so ranks match the portal, then leave the Customer card out
    return sortCardsForProgram(
      services.filter((s) => isCoreServiceCard(s) || String(s.program_id ?? '') === programId),
      program?.service_card_order
    ).filter((s) => s.id === 'document-download' || !isCoreServiceCard(s));
  };

  const customerProgramId = customer?.program_id ? String(customer.program_id).trim() : '';

  const backHref = customerId ? `${documentsPageRoute}?customerId=${customerId}` : documentsPageRoute;

  const updateRow = (rowId: string, changes: Partial<NewDocumentRow>) =>
    setRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...changes } : r)));

  const handleProgram = (rowId: string, programId: string) => {
    // A new program means a new card list, so the card picked before is cleared
    updateRow(rowId, { program_id: programId, service_id: '', service_name: '' });
  };

  const handleService = (rowId: string, serviceId: string) => {
    const matched = services.find((s) => s.id === serviceId);
    updateRow(rowId, { service_id: serviceId, service_name: matched ? matched.title : '' });
  };

  const handleFile = async (row: NewDocumentRow, file: File) => {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const size =
        file.size < 1024 * 1024 ? `${Math.round(file.size / 1024)} KB` : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;
      updateRow(row.rowId, {
        dataUrl,
        size,
        type: file.type || 'application/pdf',
        fileName: file.name,
        name: row.name || file.name.replace(/\.[^/.]+$/, ''),
      });
    } catch {
      setMessage({ type: 'error', text: 'Failed to read the file.' });
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;

    for (let i = 0; i < rows.length; i++) {
      if (!rows[i].dataUrl) {
        setMessage({ type: 'error', text: `Document #${i + 1}: please choose a file.` });
        return;
      }
      if (!rows[i].name.trim()) {
        setMessage({ type: 'error', text: `Document #${i + 1}: please enter the document name.` });
        return;
      }
    }

    setIsSaving(true);
    setMessage(null);
    try {
      const existing: CustomerDocument[] = (customer.documents || []).map((d) => ({
        name: d.name,
        issue_date: d.issue_date || undefined,
        expire_date: d.expire_date || undefined,
        url: d.url || undefined,
        size: d.size || undefined,
        type: d.type || undefined,
        service_id: d.service_id || undefined,
        service_name: d.service_name || undefined,
        uploaded_at: d.uploaded_at || undefined,
      }));
      const uploadedAt = new Date().toISOString();
      const added: CustomerDocument[] = rows.map((r) => ({
        name: r.name.trim(),
        issue_date: r.issue_date || undefined,
        expire_date: r.expire_date || undefined,
        dataUrl: r.dataUrl,
        url: r.dataUrl,
        size: r.size || undefined,
        type: r.type || undefined,
        service_id: r.service_id || undefined,
        service_name: r.service_name || undefined,
        uploaded_at: uploadedAt,
      }));

      const updated = await updateCustomer(customer.id, { documents: [...existing, ...added] });
      // updateCustomer falls back to the browser cache when the server rejects the request.
      // The server stores every uploaded file under /storage, so a data: URL means nothing was saved.
      const savedDocs = Array.isArray(updated?.documents) ? updated.documents : [];
      const savedOnServer =
        savedDocs.length === existing.length + added.length &&
        savedDocs.every((d) => !String(d.url || '').startsWith('data:'));
      if (!savedOnServer) {
        throw new Error('The server did not save the documents.');
      }
      setMessage({ type: 'success', text: `${added.length} document(s) uploaded for ${customer.full_name}.` });
      setTimeout(() => router.push(backHref), 700);
    } catch (err) {
      console.error('Failed to upload documents:', err);
      setMessage({
        type: 'error',
        text: 'Upload failed on the server (file may be too large or the server is unreachable). Nothing was saved.',
      });
      setIsSaving(false);
    }
  };

  const inputClass =
    'w-full h-[38px] px-3 text-xs border border-slate-300 rounded-xl focus:border-[#0b4da2] focus:outline-hidden bg-white';

  if (portalType === 'employee' && currentUser && !getEmployeePanelAccess(currentUser, 'documents').create) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs max-w-lg mx-auto my-12">
        <h2 className="text-base font-bold text-slate-800 m-0">Access Restricted</h2>
        <p className="text-xs text-slate-500 mt-2 mb-0">You do not have permission to upload customer documents.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-full min-w-0 pb-12">
      {message && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl border text-xs font-semibold flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-rose-50 border-rose-300 text-rose-800'
          }`}
        >
          {message.type === 'success' && <CheckCircle2 size={15} />}
          <span>{message.text}</span>
          <button type="button" onClick={() => setMessage(null)} className="ml-2 bg-transparent border-0 cursor-pointer text-current">
            <X size={13} />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#072d62] to-[#0b4da2] text-white flex items-center justify-center shrink-0">
            <Upload size={20} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-black text-slate-900 m-0">Add Customer Documents</h1>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Add documents one by one, then upload them. Existing documents are kept.
            </p>
          </div>
        </div>
        <Link
          href={backHref}
          className="self-start md:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083b7d] no-underline transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Back to Documents</span>
        </Link>
      </div>

      {isLoading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
          <Loader2 size={20} className="mx-auto mb-2 animate-spin text-[#0b4da2]" />
          Loading customer...
        </div>
      ) : !customer || !hasAccess ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
          {customer ? 'You do not have access to this customer.' : 'Customer not found. Go back and select a customer first.'}
        </div>
      ) : (
        <>
          {/* Selected customer */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-14 h-14 rounded-xl border-2 border-blue-500/30 overflow-hidden flex items-center justify-center shrink-0 bg-white">
              {customer.profile_image || customer.profile_pic ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={getFileUrl(customer.profile_image || customer.profile_pic)}
                  alt={customer.full_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#072d62] to-[#0b4da2] text-white font-black text-xl flex items-center justify-center">
                  {customer.full_name.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Customer / Worker</div>
              <div className="text-base font-black text-slate-900">{customer.full_name}</div>
              <div className="text-[11px] font-mono text-slate-600">
                Passport: {customer.passport_no || 'N/A'} &bull; NID: {customer.nid_no || 'N/A'}
              </div>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              {company?.logo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={resolveFileUrl(company.logo)} alt={company.name} className="w-10 h-10 object-contain rounded-lg border border-slate-200 p-1" />
              )}
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Company</div>
                <div className="text-xs font-bold text-slate-800 truncate">
                  {company?.name || customer.other_company_name || customer.company_id || 'Individual'}
                </div>
                <div className="text-[10px] text-slate-500">Existing documents: {(customer.documents || []).length}</div>
              </div>
            </div>
          </div>

          {/* New document rows */}
          <form onSubmit={handleUpload} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <FileText size={15} className="text-[#0b4da2]" />
                <span>New Documents ({rows.length})</span>
              </div>
              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, newRow()])}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b4da2] bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl border border-blue-200 cursor-pointer"
              >
                <Plus size={14} />
                <span>Add Another Document</span>
              </button>
            </div>

            <div className="space-y-3">
              {rows.map((row, idx) => (
                <div key={row.rowId} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#0b4da2] bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-full">
                      Document #{idx + 1}
                    </span>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((r) => r.rowId !== row.rowId))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 border-0 bg-transparent cursor-pointer"
                        title="Remove this row"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                    <label className="block">
                      <span className="block text-xs font-bold text-slate-700 mb-1.5">
                        Document Name <span className="text-rose-500">*</span>
                      </span>
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => updateRow(row.rowId, { name: e.target.value })}
                        placeholder="e.g. Passport Copy"
                        className={inputClass}
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-bold text-slate-700 mb-1.5">Program</span>
                      <select
                        value={row.program_id}
                        onChange={(e) => handleProgram(row.rowId, e.target.value)}
                        className={inputClass}
                      >
                        <option value="">
                          {documentPrograms.length > 0 ? 'Select program...' : 'No program for this company'}
                        </option>
                        {documentPrograms.map((program) => (
                          <option key={program.id} value={String(program.id)}>
                            {program.name}
                            {String(program.id) === customerProgramId ? ' (customer)' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="block text-xs font-bold text-slate-700 mb-1.5">Service Card</span>
                      {(() => {
                        const rowCards = cardsOfProgram(row.program_id);
                        return (
                          <select
                            value={row.service_id || ''}
                            onChange={(e) => handleService(row.rowId, e.target.value)}
                            disabled={!row.program_id}
                            title={row.program_id ? undefined : 'Select a program first'}
                            className={`${inputClass} disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed`}
                          >
                            <option value="">
                              {!row.program_id
                                ? 'Select a program first'
                                : rowCards.length > 0
                                  ? 'Select service card...'
                                  : 'No service card in this program'}
                            </option>
                            {rowCards.map((svc) => (
                              <option key={svc.id} value={svc.id}>
                                {svc.title}
                              </option>
                            ))}
                          </select>
                        );
                      })()}
                    </label>
                    <label className="block">
                      <span className="block text-xs font-bold text-slate-700 mb-1.5">Date of Issue</span>
                      <input
                        type="date"
                        value={row.issue_date || ''}
                        onChange={(e) => updateRow(row.rowId, { issue_date: e.target.value })}
                        className={`${inputClass} font-mono`}
                      />
                    </label>
                    <label className="block">
                      <span className="block text-xs font-bold text-slate-700 mb-1.5">Date of Expire</span>
                      <input
                        type="date"
                        value={row.expire_date || ''}
                        onChange={(e) => updateRow(row.rowId, { expire_date: e.target.value })}
                        className={`${inputClass} font-mono`}
                      />
                    </label>
                    <div>
                      <span className="block text-xs font-bold text-slate-700 mb-1.5">
                        File <span className="text-rose-500">*</span>
                      </span>
                      <input
                        ref={(el) => {
                          fileInputs.current[row.rowId] = el;
                        }}
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFile(row, file);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputs.current[row.rowId]?.click()}
                        className={`w-full h-[38px] px-3 rounded-xl text-xs font-semibold border cursor-pointer inline-flex items-center justify-center gap-1.5 truncate ${
                          row.dataUrl
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-white border-dashed border-slate-300 text-slate-600 hover:border-[#0b4da2]'
                        }`}
                        title={row.fileName || 'Choose file'}
                      >
                        <Upload size={13} className="shrink-0" />
                        <span className="truncate">{row.fileName ? `${row.fileName} (${row.size})` : 'Choose file'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <span className="text-xs text-slate-500">
                Uploading for <strong className="text-slate-800">{customer.full_name}</strong>
              </span>
              <div className="flex items-center gap-2">
                <Link
                  href={backHref}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 no-underline"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083b7d] border-0 cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  <span>{isSaving ? 'Uploading...' : `Upload ${rows.length} Document${rows.length > 1 ? 's' : ''}`}</span>
                </button>
              </div>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
