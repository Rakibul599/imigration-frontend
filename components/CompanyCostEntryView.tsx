'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  History,
  CheckCircle2,
  Download,
  Edit2,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  X,
} from 'lucide-react';
import Select2Search, { Select2Option } from '@/components/Select2Search';
import CostPageFinanceCards from '@/components/CostPageFinanceCards';
import {
  CustomerRecord,
  getStoredCustomers,
  fetchCustomersFromBackend,
} from '@/lib/customerStorage';
import {
  CustomerCompanyCostRecord,
  CompanyCostDocument,
  getStoredCompanyCosts,
  fetchCustomerCompanyCosts,
  saveCompanyCost,
  getFileUrl,
} from '@/lib/customerFinanceStorage';
import {
  ServiceCard,
  getStoredServices,
  fetchServiceCards,
} from '@/lib/serviceStorage';
import { ProgramRecord, fetchPrograms, getStoredPrograms } from '@/lib/programStorage';
import { resolveCostProgram } from '@/lib/costProgram';

const EXPENSE_CATEGORIES = [
  'Immigration Levi (JIM Direct)',
  'FOMEMA Medical Examination',
  'Foreign Worker Insurance & Security Bond',
  'Calling Visa & Stamping Fees',
  'Airport Clearance & Logistics',
  'Worker Quarantine / Hostel Setup',
  'Agent Commission & Processing',
  'Corporate Employer Operational Expense',
];

export interface CompanyCostEntryViewProps {
  /** Companies whose customers may be used; null = every company (Super Admin). */
  allowedCompanyIds?: string[] | null;
}

/** Customer cost entry form + cost records list, shared by the Super Admin and Master Admin panels. */
export default function CompanyCostEntryView({ allowedCompanyIds = null }: CompanyCostEntryViewProps) {
  const pathname = usePathname();
  const [allCustomers, setCustomers] = useState<CustomerRecord[]>([]);
  const [allRecords, setRecords] = useState<CustomerCompanyCostRecord[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterProgram, setFilterProgram] = useState('ALL');

  const [availableServices, setAvailableServices] = useState<ServiceCard[]>(() => {
    return typeof window !== 'undefined' ? getStoredServices() : [];
  });

  // Service Tag options: exclude core cards and exclude cards with zero_cost ON
  const selectableServices = useMemo(() => {
    return availableServices.filter(
      (s) => s.id !== 'customer' && s.id !== 'document-download' && !s.zero_cost
    );
  }, [availableServices]);

  // Form states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formCategory, setFormCategory] = useState(''); // Cost Category: typed in manually
  const [formSector, setFormSector] = useState('');
  const [formDate, setFormDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [formSource, setFormSource] = useState('Company Treasury');
  const [formRefNo, setFormRefNo] = useState(`COST-${Date.now().toString().slice(-6)}`);
  const [formStatus, setFormStatus] = useState<'Paid' | 'Incurred' | 'Reconciled'>('Paid');
  const [formRemarks, setFormRemarks] = useState('');

  // Multiple Documents list (no expire_date)
  const [documents, setDocuments] = useState<CompanyCostDocument[]>([
    {
      id: `doc_1`,
      name: '',
      service_id: '',
      service_name: '',
      service_category: 'General Document',
      value: 1200,
      issue_date: new Date().toISOString().split('T')[0],
    },
  ]);

  const [notification, setNotification] = useState<{ type: 'success' | 'info'; message: string } | null>(null);
  const [previewRecord, setPreviewRecord] = useState<CustomerCompanyCostRecord | null>(null);

  useEffect(() => {
    setCustomers(getStoredCustomers());
    fetchCustomersFromBackend().then((list) => {
      if (Array.isArray(list) && list.length > 0) setCustomers(list);
    }).catch(() => {});

    // Master Admin pages get only their own programs (scoped inside fetchPrograms)
    setPrograms(getStoredPrograms());
    fetchPrograms().then((progList) => {
      if (Array.isArray(progList)) setPrograms(progList);
    }).catch(() => {});

    fetchServiceCards().then((svcList) => {
      if (Array.isArray(svcList) && svcList.length > 0) setAvailableServices(svcList);
    }).catch(() => {});

    setRecords(getStoredCompanyCosts());
    fetchCustomerCompanyCosts().then((list) => {
      if (Array.isArray(list) && list.length > 0) setRecords(list);
    }).catch(() => {});

    const handler = () => setRecords(getStoredCompanyCosts());
    window.addEventListener('companyCostsUpdated', handler);
    return () => window.removeEventListener('companyCostsUpdated', handler);
  }, []);

  const showToast = (type: 'success' | 'info', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3500);
  };

  // Master Admin: only customers / cost records of the assigned companies. null = everything.
  const allowedCompanyKeys = useMemo(
    () => (allowedCompanyIds ? allowedCompanyIds.map((id) => String(id).trim().toLowerCase()) : null),
    [allowedCompanyIds]
  );

  const customers = useMemo(() => {
    if (!allowedCompanyKeys) return allCustomers;
    return allCustomers.filter((c) => allowedCompanyKeys.includes(String(c.company_id || '').trim().toLowerCase()));
  }, [allCustomers, allowedCompanyKeys]);

  const scopedCustomerIds = useMemo(
    () => (allowedCompanyKeys ? new Set(customers.map((c) => String(c.id))) : null),
    [allowedCompanyKeys, customers]
  );

  const records = useMemo(() => {
    if (!allowedCompanyKeys || !scopedCustomerIds) return allRecords;
    return allRecords.filter(
      (r) =>
        scopedCustomerIds.has(String(r.customer_id)) ||
        allowedCompanyKeys.includes(String(r.company_id || '').trim().toLowerCase())
    );
  }, [allRecords, allowedCompanyKeys, scopedCustomerIds]);

  // Panel prefix (/masteradmin, /superadmin or '') for links back to customer pages.
  const panelPrefix = (pathname || '').replace(/\/customers\/company-cost.*$/, '');

  const selectedCustomer = useMemo(() => {
    if (!selectedCustomerId) return null;
    return customers.find((c) => String(c.id) === String(selectedCustomerId)) || null;
  }, [customers, selectedCustomerId]);

  // Auto-fill Sector when Customer is selected (Cost Category is typed in manually)
  useEffect(() => {
    if (selectedCustomer && !editingId) {
      setFormSector(selectedCustomer.working_sector || '');
    } else if (!selectedCustomer && !editingId) {
      setFormSector('');
    }
  }, [selectedCustomer, editingId]);

  const customerOptions: Select2Option[] = useMemo(() => {
    return customers.map((c) => ({
      value: String(c.id),
      label: c.full_name,
      subLabel: `${c.passport_no || 'No Passport'} • ${c.company_id || 'Individual'}`,
      badge: c.working_sector || c.status,
    }));
  }, [customers]);

  const handleAddDocumentRow = () => {
    setDocuments((prev) => [
      ...prev,
      {
        id: `doc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: '',
        service_id: '',
        service_name: '',
        service_category: 'General Document',
        value: 0,
        issue_date: new Date().toISOString().split('T')[0],
      },
    ]);
  };

  const handleDocumentFieldChange = (
    index: number,
    field: keyof CompanyCostDocument,
    val: any
  ) => {
    setDocuments((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  const handleDocumentServiceChange = (index: number, serviceId: string) => {
    const matched = selectableServices.find((s) => s.id === serviceId);
    setDocuments((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        service_id: serviceId,
        service_name: matched ? matched.title : '',
        service_category: matched ? matched.title : 'General Document',
      };
      return copy;
    });
  };

  const handleDocumentFileChange = (index: number, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const sizeStr =
        file.size < 1024 * 1024
          ? `${Math.round(file.size / 1024)} KB`
          : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;
      setDocuments((prev) => {
        const copy = [...prev];
        copy[index] = {
          ...copy[index],
          fileName: file.name,
          fileSize: sizeStr,
          fileType: file.type,
          fileUrl: dataUrl,
          dataUrl: dataUrl,
          url: dataUrl,
          size: sizeStr,
          type: file.type,
        };
        return copy;
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveDocumentRow = (index: number) => {
    setDocuments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleImportCustomerDocuments = () => {
    if (!selectedCustomer?.documents || selectedCustomer.documents.length === 0) {
      showToast('info', 'This customer does not have any profile documents to import.');
      return;
    }
    const imported: CompanyCostDocument[] = selectedCustomer.documents.map((d, i) => ({
      id: `doc_import_${Date.now()}_${i}`,
      name: d.name || `Document #${i + 1}`,
      service_id: d.service_id || '',
      service_name: d.service_name || '',
      service_category: d.service_name || 'General Document',
      value: 0,
      issue_date: d.issue_date || '',
      fileName: d.name || 'document',
      fileSize: d.size || '',
      fileType: d.type || '',
      fileUrl: d.dataUrl || d.url || '',
      url: d.url || d.dataUrl || '',
      dataUrl: d.dataUrl || d.url || '',
      size: d.size || '',
      type: d.type || '',
    }));
    setDocuments(imported);
    showToast(
      'success',
      `Imported ${imported.length} document(s) from "${selectedCustomer.full_name}".`
    );
  };

  const calculatedTotalCost = useMemo(() => {
    return documents.reduce((acc, doc) => acc + (Number(doc.value) || 0), 0);
  }, [documents]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || !selectedCustomer) {
      showToast('info', 'Please select a customer first.');
      return;
    }
    if (documents.length === 0) {
      showToast('info', 'Please add at least one document cost row.');
      return;
    }

    const newRecord: CustomerCompanyCostRecord = {
      id: editingId || `cost_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      customer_id: selectedCustomer.id,
      customer_name: selectedCustomer.full_name,
      passport_no: selectedCustomer.passport_no,
      nid_no: selectedCustomer.nid_no,
      company_id: selectedCustomer.company_id,
      company_name: selectedCustomer.company_id,
      total_cost_amount: calculatedTotalCost,
      expense_category: formCategory.trim() || 'General Cost',
      expense_date: formDate,
      payment_source: formSource,
      reference_no: formRefNo.trim(),
      documents: documents,
      status: formStatus,
      remarks: formRemarks.trim(),
      created_at: editingId
        ? records.find((r) => r.id === editingId)?.created_at || new Date().toISOString()
        : new Date().toISOString(),
    };

    await saveCompanyCost(newRecord);
    showToast(
      'success',
      editingId
        ? `Cost record for "${selectedCustomer.full_name}" updated successfully.`
        : `Cost record saved successfully.`
    );

    setEditingId(null);
    setFormCategory('');
    setFormRefNo(`COST-${Date.now().toString().slice(-6)}`);
    setFormRemarks('');
    setDocuments([
      {
        id: `doc_1`,
        name: '',
        service_id: '',
        service_name: '',
        service_category: 'General Document',
        value: 1200,
        issue_date: new Date().toISOString().split('T')[0],
      },
    ]);
  };

  // Opened from Cost History with ?edit=<id>: load that record into the form once it is available
  const [pendingEditId, setPendingEditId] = useState<string | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('edit');
    if (id) setPendingEditId(id);
  }, []);
  useEffect(() => {
    if (!pendingEditId) return;
    const rec = records.find((x) => String(x.id) === pendingEditId);
    if (!rec) return;
    setPendingEditId(null);
    handleEdit(rec);
    window.history.replaceState(null, '', window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingEditId, records, customers]);

  const handleEdit = (r: CustomerCompanyCostRecord) => {
    setEditingId(String(r.id));
    setSelectedCustomerId(String(r.customer_id));
    const cust = customers.find((c) => String(c.id) === String(r.customer_id));
    setFormSector(cust?.working_sector || '');
    setFormCategory(r.expense_category || '');
    setFormDate(r.expense_date);
    setFormSource(r.payment_source || 'Company Treasury');
    setFormRefNo(r.reference_no || '');
    setFormStatus(r.status);
    setFormRemarks(r.remarks || '');
    setDocuments(Array.isArray(r.documents) && r.documents.length > 0 ? r.documents : []);
    window.scrollTo({ top: 200, behavior: 'smooth' });
  };

  // Program of a cost record (customer program → service tag program → category = program name)
  const programOf = (r: CustomerCompanyCostRecord) =>
    resolveCostProgram(
      r,
      customers.find((c) => String(c.id) === String(r.customer_id)),
      programs,
      availableServices
    );

  const programFilterOptions = useMemo(
    () => [...programs].sort((a, b) => a.name.localeCompare(b.name)),
    [programs]
  );

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const matchSearch =
        !searchTerm ||
        r.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.passport_no?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.reference_no?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.expense_category?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.company_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (r.documents || []).some((d) => d.name?.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchStat = filterStatus === 'ALL' || r.status === filterStatus;
      const matchProgram = filterProgram === 'ALL' || String(programOf(r)?.id ?? '') === filterProgram;
      return matchSearch && matchStat && matchProgram;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records, searchTerm, filterStatus, filterProgram, customers, programs, availableServices]);

  // Distinct categories already used (filter dropdown + suggestions for the manual field)
  const categoryOptions = useMemo(() => {
    const seen = new Map<string, string>();
    records.forEach((r) => {
      const name = (r.expense_category || '').trim();
      if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
    });
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
  }, [records]);

  // One list row per cost document (a record with no documents still gets one row)
  const costRows = useMemo(
    () =>
      filteredRecords.flatMap((r) => {
        const docs = Array.isArray(r.documents) ? r.documents : [];
        if (docs.length === 0) return [{ key: `${r.id}`, record: r, doc: null as CompanyCostDocument | null }];
        return docs.map((d, i) => ({ key: `${r.id}-${d.id || i}`, record: r, doc: d as CompanyCostDocument | null }));
      }),
    [filteredRecords]
  );

  // List pagination: 10 rows per page
  const COST_PAGE_SIZE = 10;
  const [costPage, setCostPage] = useState(1);
  const costTotalPages = Math.max(1, Math.ceil(costRows.length / COST_PAGE_SIZE));
  const costCurrentPage = Math.min(costPage, costTotalPages);
  const pagedRows = costRows.slice(
    (costCurrentPage - 1) * COST_PAGE_SIZE,
    costCurrentPage * COST_PAGE_SIZE
  );
  useEffect(() => {
    setCostPage(1);
  }, [searchTerm, filterStatus, filterProgram]);

  const grandTotalCost = records.reduce((acc, r) => acc + (r.total_cost_amount || 0), 0);
  const totalDocumentsCount = records.reduce((acc, r) => acc + (r.documents?.length || 0), 0);
  const paidCount = records.filter((r) => r.status === 'Paid').length;

  return (
    <div className="space-y-6 max-w-full min-w-0">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-xl border flex items-center gap-3 text-xs animate-in slide-in-from-bottom-5 duration-200 ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-blue-50 border-blue-300 text-blue-900'
          }`}
        >
          <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
          <span className="font-semibold">{notification.message}</span>
          <button
            onClick={() => setNotification(null)}
            className="ml-3 text-slate-400 hover:text-slate-700 p-1 bg-transparent border-0 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Clean Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100">
                Customer Finance
              </span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight m-0">
              Customer Cost Amount
            </h1>
            <p className="text-xs text-slate-500 mt-1 m-0">
              Record and track company expenses and document costs per customer.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`${panelPrefix}/customers/pending-amount`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors no-underline"
            >
              <span>← Pending Amount</span>
            </Link>
            <Link
              href={`${panelPrefix}/customers`}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors no-underline"
            >
              <Users size={14} />
              <span>Customer List</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Finance summary cards */}
      <CostPageFinanceCards totalCost={grandTotalCost} customerIds={scopedCustomerIds} />

      {/* FORM: Record Cost Amount with Clean Document Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold">
              <Plus size={16} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 m-0">
                {editingId ? 'Edit Cost Record' : 'Add Customer Cost Record'}
              </h2>
              <p className="text-xs text-slate-500 m-0">
                Select customer, fill expense details, and attach cost documents.
              </p>
            </div>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setFormRemarks('');
              }}
              className="text-xs text-red-600 hover:text-red-700 font-semibold px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* General Information Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Customer Select */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Select Customer <span className="text-red-500">*</span>
              </label>
              <Select2Search
                options={customerOptions}
                value={selectedCustomerId}
                onChange={(val) => setSelectedCustomerId(val)}
                placeholder="Search by customer name, passport number, NID..."
              />
              {selectedCustomer && (
                <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-500 font-medium">
                  <span>Passport: <strong className="text-slate-700 font-mono">{selectedCustomer.passport_no || 'N/A'}</strong></span>
                  <span>•</span>
                  <span>Employer: <strong className="text-slate-700">{selectedCustomer.company_id || 'Individual'}</strong></span>
                </div>
              )}
            </div>

            {/* Cost Category (manual entry) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Cost Category <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                placeholder="e.g. Medical, Levy, Air Ticket"
                list="cost-category-suggestions"
                className="w-full h-[38px] px-3 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white font-medium text-slate-900"
              />
              <datalist id="cost-category-suggestions">
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            {/* Sector (Auto-filled on customer select) */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Sector <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formSector}
                onChange={(e) => setFormSector(e.target.value)}
                className="w-full h-[38px] px-3 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white font-medium text-slate-900"
              />
            </div>

            {/* Expense Date */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Expense Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full h-[38px] px-3 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white font-mono"
              />
            </div>

            {/* Reference No */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Reference No
              </label>
              <input
                type="text"
                value={formRefNo}
                onChange={(e) => setFormRefNo(e.target.value)}
                placeholder="e.g. COST-123456"
                className="w-full h-[38px] px-3 text-xs font-mono border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white"
              />
            </div>

            {/* Payment Source */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Payment Source
              </label>
              <input
                type="text"
                value={formSource}
                onChange={(e) => setFormSource(e.target.value)}
                placeholder="e.g. Company Treasury"
                className="w-full h-[38px] px-3 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white"
              />
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Status
              </label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as any)}
                className="w-full h-[38px] px-3 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden bg-white font-semibold"
              >
                <option value="Paid">Paid</option>
                <option value="Incurred">Incurred</option>
                <option value="Reconciled">Reconciled</option>
              </select>
            </div>

          </div>

          {/* Document Section: Compact Spreadsheet Table */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 m-0 flex items-center gap-2">
                  <FileText size={15} className="text-[#0b4da2]" />
                  <span>Cost Documents &amp; Receipts</span>
                </h3>
                <p className="text-[11px] text-slate-500 m-0 mt-0.5">
                  Itemize individual documents with their amount values.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {selectedCustomer?.documents && selectedCustomer.documents.length > 0 && (
                  <button
                    type="button"
                    onClick={handleImportCustomerDocuments}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg border border-indigo-200 transition-colors cursor-pointer"
                  >
                    <ArrowRight size={13} />
                    <span>Import Profile Docs ({selectedCustomer.documents.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleAddDocumentRow}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg border border-blue-200 transition-colors cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Add Document</span>
                </button>
              </div>
            </div>

            {documents.length === 0 ? (
              <div className="border border-dashed border-slate-300 rounded-xl p-6 text-center text-slate-400 bg-slate-50/50">
                <p className="text-xs font-semibold text-slate-600 m-0">No document attachments added yet.</p>
                <button
                  type="button"
                  onClick={handleAddDocumentRow}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083a7c] px-3 py-1.5 rounded-lg border-0 transition-colors cursor-pointer shadow-xs"
                >
                  <Plus size={13} />
                  <span>Add First Document</span>
                </button>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                        <th className="py-2.5 px-3 w-10 text-center">#</th>
                        <th className="py-2.5 px-3 min-w-[200px]">Expense Receiver Name <span className="text-red-500">*</span></th>
                        <th className="py-2.5 px-3 min-w-[180px]">Service Tag</th>
                        <th className="py-2.5 px-3 min-w-[130px]">Amount (RM) <span className="text-red-500">*</span></th>
                        <th className="py-2.5 px-3 min-w-[130px]">Issue Date</th>
                        <th className="py-2.5 px-3 min-w-[200px]">File Attachment</th>
                        <th className="py-2.5 px-3 w-12 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {documents.map((doc, idx) => (
                        <tr key={doc.id || idx} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2 px-3 text-center text-slate-400 font-mono text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              required
                              value={doc.name}
                              onChange={(e) => handleDocumentFieldChange(idx, 'name', e.target.value)}
                              placeholder="e.g. receiver / payee name"
                              className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:border-blue-500 focus:outline-hidden font-medium text-slate-800"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <select
                              value={doc.service_id || ''}
                              onChange={(e) => handleDocumentServiceChange(idx, e.target.value)}
                              className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-lg focus:border-blue-500 focus:outline-hidden font-medium text-slate-700"
                            >
                              <option value="">General Document</option>
                              {selectableServices.map((svc) => (
                                <option key={svc.id} value={svc.id}>
                                  {svc.title}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 px-3">
                            <div className="relative">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400 pointer-events-none">
                                RM
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                required
                                value={doc.value !== undefined ? doc.value : ''}
                                onChange={(e) =>
                                  handleDocumentFieldChange(
                                    idx,
                                    'value',
                                    e.target.value === '' ? 0 : Number(e.target.value)
                                  )
                                }
                                placeholder="0.00"
                                className="w-full h-8 pl-8 pr-2 text-xs font-bold font-mono text-indigo-950 bg-white border border-indigo-200 rounded-lg focus:border-indigo-600 focus:outline-hidden"
                              />
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="date"
                              value={doc.issue_date || ''}
                              onChange={(e) => handleDocumentFieldChange(idx, 'issue_date', e.target.value)}
                              className="w-full h-8 px-2 text-xs bg-white border border-slate-300 rounded-lg focus:border-blue-500 focus:outline-hidden text-slate-700 font-mono"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-1.5">
                              <label className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-[11px] font-medium rounded-md transition-colors cursor-pointer shrink-0">
                                <Upload size={11} />
                                <span>{doc.url || doc.dataUrl || doc.fileUrl ? 'Replace' : 'Upload'}</span>
                                <input
                                  type="file"
                                  className="hidden"
                                  accept="image/*,.pdf,.doc,.docx"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) handleDocumentFileChange(idx, f);
                                  }}
                                />
                              </label>

                              {doc.url || doc.dataUrl || doc.fileUrl ? (
                                <div
                                  className="flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 truncate max-w-[120px]"
                                  title={doc.fileName || 'Attached'}
                                >
                                  <CheckCircle2 size={11} className="shrink-0 text-emerald-600" />
                                  <span className="truncate">{doc.fileName || 'File'}</span>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400 italic">No file</span>
                              )}

                              {(doc.url || doc.dataUrl || doc.fileUrl) && (
                                <a
                                  href={getFileUrl(doc.fileUrl || doc.dataUrl || doc.url)}
                                  download={doc.fileName || `${doc.name}.pdf`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-blue-600 hover:text-blue-800 p-1"
                                  title="Preview / Download"
                                >
                                  <Download size={13} />
                                </a>
                              )}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveDocumentRow(idx)}
                              className="text-slate-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors cursor-pointer border-0 bg-transparent"
                              title="Remove row"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-3 bg-slate-50/80 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleAddDocumentRow}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 bg-white hover:bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-200 transition-colors cursor-pointer shadow-2xs"
                  >
                    <Plus size={13} />
                    <span>Add Row</span>
                  </button>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500 font-medium">Calculated Cost:</span>
                    <span className="font-mono font-black text-indigo-950 text-sm bg-indigo-50 px-2.5 py-0.5 rounded-md border border-indigo-200">
                      RM {calculatedTotalCost.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <div className="text-xs font-medium text-slate-500">
              Total Cost: <strong className="text-indigo-900 font-mono text-sm">RM {calculatedTotalCost.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong> ({documents.length} item{documents.length !== 1 ? 's' : ''})
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-[#22a34a] hover:bg-[#1b843c] text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer border-0"
            >
              <CheckCircle2 size={15} />
              <span>{editingId ? 'Update Cost Record' : 'Save Cost Record'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* DATA TABLE: Clean Single-Line Dedicated Columns */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 m-0">
              Cost Records ({costRows.length})
            </h3>
            <p className="text-xs text-slate-500 m-0">
              All company cost entries and document expenses.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search customer, passport, ref..."
                className="pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:border-blue-500 focus:outline-hidden w-48 sm:w-60"
              />
            </div>

            <select
              value={filterProgram}
              onChange={(e) => setFilterProgram(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white max-w-[200px]"
            >
              <option value="ALL">All Programs</option>
              {programFilterOptions.map((p) => (
                <option key={p.id} value={String(p.id)}>{p.name}</option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white"
            >
              <option value="ALL">All Status</option>
              <option value="Paid">Paid</option>
              <option value="Incurred">Incurred</option>
              <option value="Reconciled">Reconciled</option>
            </select>

            <Link
              href={`${(pathname || '').replace(/\/$/, '')}/history`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl text-white bg-[#0b4da2] hover:bg-[#083b7d] no-underline transition-colors"
              title="View full cost history"
            >
              <History size={13} />
              <span>History</span>
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4 min-w-[180px]">Customer Name</th>
                <th className="py-3 px-4 min-w-[130px]">Passport No</th>
                <th className="py-3 px-4 min-w-[160px]">Company / Employer</th>
                <th className="py-3 px-4 min-w-[150px]">Program</th>
                <th className="py-3 px-4 min-w-[150px]">Cost Category</th>
                <th className="py-3 px-4 min-w-[170px]">Expense Receiver Name</th>
                <th className="py-3 px-4 min-w-[120px]">Expense Date</th>
                <th className="py-3 px-4 min-w-[130px]">Reference No</th>
                <th className="py-3 px-4 min-w-[140px]">Payment Source</th>
                <th className="py-3 px-4 min-w-[100px] text-center">Attachment</th>
                <th className="py-3 px-4 min-w-[130px] text-right">Amount</th>
                <th className="py-3 px-4 min-w-[110px] text-center">Status</th>
                <th className="py-3 px-4 min-w-[80px] text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {costRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-8 text-center text-slate-400 italic">
                    No cost records found.
                  </td>
                </tr>
              ) : (
                pagedRows.map(({ key, record: r, doc }) => (
                  <tr key={key} className="hover:bg-indigo-50/30 transition-colors">
                    {/* Customer Name only - no subtitles */}
                    <td className="py-3.5 px-4 whitespace-nowrap font-bold text-slate-900">
                      {r.customer_name}
                    </td>

                    {/* Passport No */}
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-slate-700">
                      {r.passport_no || '—'}
                    </td>

                    {/* Company / Employer */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                      {r.company_id || 'Individual'}
                    </td>

                    {/* Program */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                      {programOf(r)?.name || '—'}
                    </td>

                    {/* Cost Category */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                      {r.expense_category || '—'}
                    </td>

                    {/* Expense Receiver Name (this document) */}
                    <td className="py-3.5 px-4 whitespace-nowrap font-semibold text-slate-800">
                      {doc?.name || '—'}
                    </td>

                    {/* Expense Date */}
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-slate-700">
                      {r.expense_date}
                    </td>

                    {/* Reference No */}
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-slate-600">
                      {r.reference_no || '—'}
                    </td>

                    {/* Payment Source */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-600">
                      {r.payment_source || '—'}
                    </td>

                    {/* Attachment of this document */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                      {doc ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewRecord({ ...r, documents: [doc], total_cost_amount: Number(doc.value) || 0 })
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs border border-indigo-200 cursor-pointer"
                        >
                          <Paperclip size={12} />
                          <span>View</span>
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>

                    {/* Amount of this document */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-right font-mono font-bold text-indigo-950 text-sm">
                      RM {Number(doc ? doc.value : r.total_cost_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          r.status === 'Paid'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : r.status === 'Reconciled'
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(r)}
                          className="p-1.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-slate-600 hover:text-blue-600 cursor-pointer"
                          title="Edit record"
                        >
                          <Edit2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {costRows.length > COST_PAGE_SIZE && (
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 pt-1">
            <span>
              Showing {(costCurrentPage - 1) * COST_PAGE_SIZE + 1}–
              {Math.min(costCurrentPage * COST_PAGE_SIZE, costRows.length)} of {costRows.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCostPage(costCurrentPage - 1)}
                disabled={costCurrentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Previous page"
              >
                <ChevronLeft size={14} />
              </button>
              {Array.from({ length: costTotalPages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCostPage(n)}
                  className={`min-w-[28px] h-7 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                    n === costCurrentPage
                      ? 'bg-[#0b4da2] border-[#0b4da2] text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCostPage(costCurrentPage + 1)}
                disabled={costCurrentPage === costTotalPages}
                className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="Next page"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: View Documents Breakdown */}
      {previewRecord && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 m-0">
                  Cost Documents — {previewRecord.customer_name}
                </h3>
                <p className="text-xs text-slate-500 m-0 font-mono mt-0.5">
                  Ref: {previewRecord.reference_no || 'N/A'} • Total: RM {previewRecord.total_cost_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRecord(null)}
                className="text-slate-400 hover:text-slate-700 p-1 bg-transparent border-0 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px]">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Expense Receiver Name</th>
                    <th className="py-2.5 px-3">Service Tag</th>
                    <th className="py-2.5 px-3 text-right">Amount (RM)</th>
                    <th className="py-2.5 px-3">Issue Date</th>
                    <th className="py-2.5 px-3 text-center">Attachment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRecord.documents?.map((d, i) => (
                    <tr key={d.id || i} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 text-slate-400 font-mono">{i + 1}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{d.name}</td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {d.service_name ? (
                          <span className="font-semibold px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 text-[11px] border border-blue-200">
                            {d.service_name}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">
                            {d.service_category || 'General Document'}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-indigo-950">
                        RM {(Number(d.value) || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px]">{d.issue_date || '—'}</td>
                      <td className="py-2.5 px-3 text-center">
                        {d.fileUrl || d.dataUrl || d.url ? (
                          <a
                            href={getFileUrl(d.fileUrl || d.dataUrl || d.url)}
                            download={d.fileName || `${d.name}.pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200 no-underline hover:bg-indigo-100"
                          >
                            <Download size={11} />
                            <span>Download</span>
                          </a>
                        ) : (
                          <span className="text-slate-300 text-[11px]">None</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setPreviewRecord(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl cursor-pointer border-0"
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
