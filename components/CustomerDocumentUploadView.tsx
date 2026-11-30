'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FileText,
  Upload,
  Download,
  Plus,
  Trash2,
  Check,
  Eye,
  CheckCircle2,
  AlertCircle,
  Building2,
  Users,
  Search,
  Save,
  RefreshCw,
  FolderUp,
  FileCheck2,
  X,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import Select2Search, { Select2Option } from '@/components/Select2Search';
import { getCurrentUser, getMasterAdminUser, AuthUser } from '@/lib/auth';
import { Company, resolveFileUrl } from '@/lib/companies';
import {
  getStoredCompanies,
  fetchCompaniesFromBackend,
} from '@/lib/companyStorage';
import {
  CustomerRecord,
  CustomerDocument,
  getStoredCustomers,
  fetchCustomersFromBackend,
  updateCustomer,
  getFileUrl,
} from '@/lib/customerStorage';
import { ServiceCard, getStoredServices, fetchServiceCards } from '@/lib/serviceStorage';

interface CustomerDocumentUploadViewProps {
  portalType: 'masteradmin' | 'employee' | 'superadmin';
  baseRoute: string; // e.g. /customers, /masteradmin/customers, or /employee/customers
}

export default function CustomerDocumentUploadView({
  portalType,
  baseRoute,
}: CustomerDocumentUploadViewProps) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [availableServices, setAvailableServices] = useState<ServiceCard[]>([]);

  // Selected customer ID
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');

  // Documents list for selected customer
  const [documents, setDocuments] = useState<CustomerDocument[]>([]);

  // State
  const [isSaving, setIsSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const showNotification = (type: 'success' | 'error' | 'info', text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const refreshData = () => {
    setCompanies(getStoredCompanies());
    setCustomers(getStoredCustomers());
    setAvailableServices(getStoredServices());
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
        if (Array.isArray(list) && list.length > 0) {
          setCustomers(list);
          // Check query params if customerId was provided
          if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const cid = params.get('customerId');
            if (cid && list.some((c) => String(c.id) === String(cid))) {
              setSelectedCustomerId(cid);
            }
          }
        }
      })
      .catch(() => {});

    fetchServiceCards()
      .then((svcList) => {
        if (Array.isArray(svcList) && svcList.length > 0) setAvailableServices(svcList);
      })
      .catch(() => {});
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
    if (assignedCompanies.length === 0) return customers;
    if (assignedCompanies.includes('*')) return customers;

    return customers.filter((c) => {
      const cCompId = String(c.company_id || '').toLowerCase().trim();
      return assignedCompanies.some((assigned) => {
        const clean = String(assigned).toLowerCase().trim();
        return clean === cCompId;
      });
    });
  }, [customers, assignedCompanies, portalType]);

  // Selected customer object
  const selectedCustomer = useMemo(() => {
    if (!selectedCustomerId) return null;
    return scopedCustomers.find((c) => String(c.id) === String(selectedCustomerId)) || null;
  }, [scopedCustomers, selectedCustomerId]);

  // Selected customer company info
  const companyInfo = useMemo(() => {
    if (!selectedCustomer || !selectedCustomer.company_id) return null;
    const compId = selectedCustomer.company_id;
    return (
      companies.find(
        (c) => String(c.id) === String(compId) || c.name.toLowerCase() === compId.toLowerCase()
      ) || null
    );
  }, [companies, selectedCustomer]);

  // Load customer documents when selectedCustomer changes
  useEffect(() => {
    if (selectedCustomer) {
      setDocuments(Array.isArray(selectedCustomer.documents) ? [...selectedCustomer.documents] : []);
    } else {
      setDocuments([]);
    }
  }, [selectedCustomerId]);

  // Customer options for Select2Search
  const customerOptions: Select2Option[] = useMemo(() => {
    return scopedCustomers.map((c) => ({
      value: String(c.id),
      label: c.full_name,
      subLabel: `${c.passport_no || 'No Passport'} • ${getCompanyName(c.company_id) || 'Individual'}`,
      badge: c.working_sector || c.status,
    }));
  }, [scopedCustomers, companies]);

  // Selectable services for document purpose
  const selectableServices = useMemo(() => {
    return availableServices.filter(
      (s) => s.id !== 'customer' && s.id !== 'document-download' && !s.zero_cost
    );
  }, [availableServices]);

  // Convert File to Base64 Data URL
  const readFileAsDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  // Add Document row
  const handleAddDocumentRow = () => {
    setDocuments((prev) => [
      ...prev,
      {
        name: '',
        issue_date: '',
        expire_date: '',
        url: '',
        dataUrl: '',
        size: '',
        type: 'application/pdf',
        service_id: '',
        service_name: '',
      },
    ]);
  };

  // Field change
  const handleDocumentFieldChange = (
    index: number,
    field: keyof CustomerDocument,
    value: string
  ) => {
    setDocuments((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  // Service change
  const handleDocumentServiceChange = (index: number, serviceId: string) => {
    const matched = availableServices.find((s) => s.id === serviceId);
    setDocuments((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        service_id: serviceId,
        service_name: matched ? matched.title : '',
      };
      return copy;
    });
  };

  // File upload change
  const handleDocumentFileChange = async (index: number, file: File) => {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const sizeStr =
        file.size < 1024 * 1024
          ? `${Math.round(file.size / 1024)} KB`
          : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

      setDocuments((prev) => {
        const copy = [...prev];
        copy[index] = {
          ...copy[index],
          url: dataUrl,
          dataUrl,
          size: sizeStr,
          type: file.type || 'application/pdf',
          name: copy[index].name || file.name.replace(/\.[^/.]+$/, ''),
        };
        return copy;
      });
    } catch {
      showNotification('error', 'Failed to read document attachment.');
    }
  };

  // Remove row
  const handleRemoveDocumentRow = (index: number) => {
    setDocuments((prev) => prev.filter((_, i) => i !== index));
  };

  // Download document attachment
  const handleDownload = async (doc: CustomerDocument) => {
    const fileUrl = getFileUrl(doc.url || doc.dataUrl);
    if (!fileUrl) return;

    let ext = 'pdf';
    if (doc.type) {
      if (doc.type.includes('png')) ext = 'png';
      else if (doc.type.includes('jpeg') || doc.type.includes('jpg')) ext = 'jpg';
      else if (doc.type.includes('word') || doc.type.includes('doc')) ext = 'docx';
    } else if (fileUrl.startsWith('data:image/png')) {
      ext = 'png';
    } else if (fileUrl.startsWith('data:image/jpeg')) {
      ext = 'jpg';
    }
    const cleanDocName = doc.name ? doc.name.trim().replace(/[^a-zA-Z0-9_\-\s]/g, '') : 'document';
    const customerPrefix = selectedCustomer ? `${selectedCustomer.full_name.trim().replace(/[^a-zA-Z0-9_\-\s]/g, '')}_` : '';
    const filename = `${customerPrefix}${cleanDocName}.${ext}`;

    if (fileUrl.startsWith('data:') || fileUrl.startsWith('blob:')) {
      const a = document.createElement('a');
      a.href = fileUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    try {
      const res = await fetch(fileUrl);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
      const a = document.createElement('a');
      a.href = fileUrl;
      a.target = '_blank';
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  // Save documents for selected customer
  const handleSaveDocuments = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || !selectedCustomer) {
      showNotification('error', 'Please select a customer first.');
      return;
    }

    // Validate that document rows have names
    for (let i = 0; i < documents.length; i++) {
      if (!documents[i].name.trim() && !documents[i].url && !documents[i].dataUrl) {
        showNotification('error', `Document #${i + 1} must have a name or an uploaded attachment.`);
        return;
      }
    }

    setIsSaving(true);
    try {
      // Clean documents before saving
      const cleanedDocs: CustomerDocument[] = documents.map((d) => ({
        name: d.name.trim() || 'Official Document',
        issue_date: d.issue_date || undefined,
        expire_date: d.expire_date || undefined,
        url: d.url || d.dataUrl || undefined,
        dataUrl: d.dataUrl || d.url || undefined,
        size: d.size || undefined,
        type: d.type || undefined,
        service_id: d.service_id || undefined,
        service_name: d.service_name || undefined,
      }));

      const updated = await updateCustomer(selectedCustomer.id, {
        documents: cleanedDocs,
      });

      const updatedDocs = (updated && Array.isArray(updated.documents)) ? updated.documents : cleanedDocs;

      // Update local state in customer list
      setCustomers((prev) =>
        prev.map((c) =>
          String(c.id) === String(selectedCustomer.id)
            ? { ...c, documents: updatedDocs }
            : c
        )
      );

      setDocuments(updatedDocs);

      showNotification(
        'success',
        `Successfully saved ${updatedDocs.length} documents for "${selectedCustomer.full_name}".`
      );
    } catch (err) {
      console.error('Failed to save documents:', err);
      showNotification('error', 'Failed to save customer documents. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (portalType === 'employee' && currentUser && currentUser.module_permissions?.customers?.documents === false) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs max-w-lg mx-auto my-12">
        <ShieldAlert size={48} className="mx-auto text-amber-500 mb-3" />
        <h2 className="text-base font-bold text-slate-800 m-0">Access Restricted</h2>
        <p className="text-xs text-slate-500 mt-2 mb-0">
          You do not have permission to access the Documents Upload portal. Please contact your Super Administrator or Master Administrator to grant access.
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
            <FileText className="w-5 h-5 text-blue-600 shrink-0" />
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

      {/* Header Bar */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#072d62] to-[#0b4da2] text-white flex items-center justify-center shadow-xs">
              <FolderUp size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 m-0">
                Foreign Customer Documents Upload
              </h1>
              <p className="text-xs text-slate-500 m-0 mt-0.5">
                Centralized document dossier repository &bull; Select customer using Select2 &bull; Upload passports, NID, visa, and certificates.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            href={baseRoute}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors no-underline"
          >
            <Users size={14} />
            <span>Customer List</span>
          </Link>

          <button
            type="button"
            onClick={refreshData}
            className="p-2 border border-slate-300 rounded-xl hover:bg-slate-50 text-slate-600 transition-colors shadow-2xs cursor-pointer bg-white"
            title="Refresh List"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* CUSTOMER SELECTION CARD */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="w-full sm:max-w-md">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Select Customer / Worker <span className="text-red-500">*</span>
            </label>
            <Select2Search
              options={customerOptions}
              value={selectedCustomerId}
              onChange={(val) => setSelectedCustomerId(val)}
              placeholder="Search and select a foreign customer..."
            />
          </div>

          <div className="text-xs text-slate-500 self-start sm:self-auto">
            {selectedCustomer ? (
              <span>
                Existing Documents: <strong className="text-emerald-700 font-mono font-bold">{documents.length}</strong>
              </span>
            ) : (
              <span>Total Customers: <strong className="text-slate-800 font-mono">{scopedCustomers.length}</strong></span>
            )}
          </div>
        </div>

        {/* Customer & Company Details Preview */}
        {selectedCustomer ? (
          <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-r from-slate-50/90 via-white to-blue-50/40 border border-slate-200/90 flex flex-col sm:flex-row items-center justify-around gap-4 sm:gap-6 shadow-2xs">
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
                {companyInfo?.name || getCompanyName(selectedCustomer.company_id) || selectedCustomer.other_company_name || 'Direct Employer'}
              </h3>
              <div className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-full mt-1">
                {companyInfo?.sector || selectedCustomer.working_sector || 'Corporate'}
              </div>
            </div>

            {/* Divider in between on larger screens */}
            <div className="hidden sm:block h-16 w-px bg-slate-200" />

            {/* Right side: Customer Pic on Top, Name Underneath */}
            <div className="flex flex-col items-center text-center max-w-[240px]">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-white border-2 border-blue-500/30 shadow-2xs flex items-center justify-center p-0.5 overflow-hidden transition-all hover:shadow-xs">
                {selectedCustomer.profile_image || selectedCustomer.profile_pic ? (
                  <img
                    src={getFileUrl(selectedCustomer.profile_image || selectedCustomer.profile_pic)}
                    alt={selectedCustomer.full_name}
                    className="w-full h-full object-cover rounded-lg"
                  />
                ) : (
                  <div className="w-full h-full rounded-lg bg-gradient-to-br from-[#072d62] to-[#0b4da2] text-white font-black text-xl sm:text-2xl flex items-center justify-center shadow-inner">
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
                <span>&bull;</span>
                <span>NID: {selectedCustomer.nid_no || 'N/A'}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
            Please search and select a foreign customer above to upload, review, or replace their official documents.
          </div>
        )}
      </div>

      {/* DOCUMENTS UPLOAD CARD: Only shown when customer is selected */}
      {selectedCustomer && (
        <form onSubmit={handleSaveDocuments} className="space-y-6 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <FileText size={15} className="text-[#0b4da2]" />
                  <span>Upload Documents (Passports, NID, Visa, Medical &amp; Certs)</span>
                </div>
                <p className="text-[11px] text-slate-500 m-0 mt-0.5">
                  Attach customer records with document name, date of issue, date of expire, and file attachment.
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddDocumentRow}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b4da2] hover:text-[#072a6b] bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl border border-blue-200 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
              >
                <Plus size={14} />
                <span>Add Document Attachment</span>
              </button>
            </div>

            {documents.length === 0 ? (
              <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center text-slate-400 bg-slate-50/50">
                <FileText size={32} className="mx-auto text-slate-300 mb-2" />
                <p className="text-xs font-semibold text-slate-600 m-0">
                  No document attachments uploaded for this worker yet.
                </p>
                <p className="text-[11px] text-slate-400 mt-1 mb-3">
                  Upload passport copy, national ID, visa, work permit, medical reports, or certificates.
                </p>
                <button
                  type="button"
                  onClick={handleAddDocumentRow}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083a7c] px-3.5 py-2 rounded-xl border-0 transition-colors cursor-pointer shadow-xs"
                >
                  <Plus size={13} />
                  <span>Add First Document</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {documents.map((doc, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-all"
                  >
                    {/* Top Row: Document # badge & Delete button */}
                    <div className="flex items-center justify-between mb-3 border-b border-slate-200/80 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-blue-100 text-[#0b4da2] text-[10px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-bold text-slate-800">
                          {doc.name ? doc.name : `Document #${idx + 1}`}
                        </span>
                        {doc.size && (
                          <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            {doc.size}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveDocumentRow(idx)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg transition-colors cursor-pointer border-0 bg-transparent"
                        title="Remove this document"
                      >
                        <Trash2 size={13} />
                        <span>Remove</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                      {/* 1. Document Name */}
                      <div className="lg:col-span-3">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                          Document Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={doc.name}
                          onChange={(e) => handleDocumentFieldChange(idx, 'name', e.target.value)}
                          placeholder="e.g. Passport Copy, Calling Visa"
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-medium focus:outline-hidden focus:border-[#0b4da2]"
                        />
                      </div>

                      {/* 2. Select Service Card */}
                      <div className="lg:col-span-2">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                          Service Card
                        </label>
                        <select
                          value={doc.service_id || ''}
                          onChange={(e) => handleDocumentServiceChange(idx, e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-900 font-medium focus:outline-hidden focus:border-[#0b4da2]"
                        >
                          <option value="">General Document</option>
                          {selectableServices.map((svc) => (
                            <option key={svc.id} value={svc.id}>
                              {svc.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* 3. Date of Issue */}
                      <div className="lg:col-span-2">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                          Date of Issue
                        </label>
                        <input
                          type="date"
                          value={doc.issue_date || ''}
                          onChange={(e) => handleDocumentFieldChange(idx, 'issue_date', e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-mono focus:outline-hidden focus:border-[#0b4da2]"
                        />
                      </div>

                      {/* 4. Date of Expire */}
                      <div className="lg:col-span-2">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                          Date of Expire
                        </label>
                        <input
                          type="date"
                          value={doc.expire_date || ''}
                          onChange={(e) => handleDocumentFieldChange(idx, 'expire_date', e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-mono focus:outline-hidden focus:border-[#0b4da2]"
                        />
                      </div>

                      {/* 5. Attachment & Action Buttons */}
                      <div className="lg:col-span-3">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                          Attachment File
                        </label>
                        <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap">
                          {/* Upload / Replace Button */}
                          <label className="inline-flex items-center gap-1 px-2.5 py-2 bg-white border border-slate-300 hover:border-[#0b4da2] text-slate-700 hover:text-[#0b4da2] text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0 shadow-2xs">
                            <Upload size={12} />
                            <span>{doc.url || doc.dataUrl ? 'Replace' : 'Upload'}</span>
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

                          {/* Download Button (Only visible when attachment exists) */}
                          {(doc.url || doc.dataUrl) && (
                            <button
                              type="button"
                              onClick={() => handleDownload(doc)}
                              className="p-2 bg-white border border-slate-300 hover:border-emerald-600 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 rounded-lg transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center shadow-2xs"
                              title="Download Attachment"
                            >
                              <Download size={13} className="text-emerald-600" />
                            </button>
                          )}

                          {/* View File Link (Only visible when attachment exists) */}
                          {doc.url || doc.dataUrl ? (
                            <a
                              href={getFileUrl(doc.url || doc.dataUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0b4da2] text-xs font-semibold rounded-lg transition-colors no-underline shrink-0 shadow-2xs"
                              title="Click to view file in new tab"
                            >
                              <Eye size={12} />
                              <span>View</span>
                            </a>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic px-1">No file</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Bottom Submit Action */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-100 flex-wrap gap-3">
              <div className="text-xs text-slate-500">
                Saving for: <strong className="text-slate-800">{selectedCustomer.full_name}</strong> &bull; Total Documents: <span className="font-mono font-bold text-blue-700">{documents.length}</span>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 bg-[#0b4da2] hover:bg-[#072d62] text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer border-0 disabled:opacity-50"
              >
                <Save size={15} />
                <span>{isSaving ? 'Saving Documents...' : 'Save Customer Documents'}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
