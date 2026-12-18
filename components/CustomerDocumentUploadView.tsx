'use client';

import { getEmployeePanelAccess } from '@/lib/employeePanelAccess';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import CustomerDocumentsTable from '@/components/CustomerDocumentsTable';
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
  History,
  Loader2,
} from 'lucide-react';
import Select2Search, { Select2Option } from '@/components/Select2Search';
import { ProgramRecord, fetchPrograms, getStoredPrograms } from '@/lib/programStorage';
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
  const pathname = usePathname();
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [availableServices, setAvailableServices] = useState<ServiceCard[]>([]);

  // Selected customer ID
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  // Program filter for the customer list ('ALL' = every program)
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [selectedProgramId, setSelectedProgramId] = useState<string>('ALL');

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

    fetchPrograms()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setPrograms(list);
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

  // Programs that the customers in scope belong to
  const programOptions: Select2Option[] = useMemo(() => {
    const counts: Record<string, number> = {};
    scopedCustomers.forEach((c) => {
      const id = c.program_id ? String(c.program_id) : '';
      if (id) counts[id] = (counts[id] || 0) + 1;
    });
    const options: Select2Option[] = [
      { value: 'ALL', label: 'All Programs', subLabel: 'Customers of every program', badge: `${scopedCustomers.length}` },
    ];
    Object.keys(counts)
      .map((id) => ({ id, program: programs.find((p) => String(p.id) === id) }))
      .sort((a, b) => (a.program?.name || '').localeCompare(b.program?.name || ''))
      .forEach(({ id, program }) => {
        options.push({
          value: id,
          label: program?.name || `Program #${id}`,
          subLabel: [program?.code, program?.year].filter(Boolean).join(' • ') || undefined,
          badge: `${counts[id]} customers`,
        });
      });
    return options;
  }, [scopedCustomers, programs]);

  const programCustomers = useMemo(
    () =>
      selectedProgramId === 'ALL'
        ? scopedCustomers
        : scopedCustomers.filter((c) => String(c.program_id || '') === selectedProgramId),
    [scopedCustomers, selectedProgramId]
  );

  const handleProgramFilter = (programId: string) => {
    setSelectedProgramId(programId);
    // A customer outside the chosen program is no longer in the list, so clear it
    if (
      programId !== 'ALL' &&
      selectedCustomer &&
      String(selectedCustomer.program_id || '') !== programId
    ) {
      setSelectedCustomerId('');
    }
  };

  // Customer options for Select2Search
  const customerOptions: Select2Option[] = useMemo(() => {
    return programCustomers.map((c) => ({
      value: String(c.id),
      label: c.full_name,
      subLabel: `${c.passport_no || 'No Passport'} • ${getCompanyName(c.company_id) || 'Individual'}`,
      badge: c.working_sector || c.status,
    }));
  }, [programCustomers, companies]);

  // Selectable services for document purpose
  const selectableServices = useMemo(() => {
    return availableServices.filter(
      (s) => s.id !== 'customer' && s.id !== 'document-download'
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

  const documentsPageRoute = (pathname || '').replace(/\/$/, '');

  // The selected customer with the documents currently shown (kept in sync after uploads)
  const selectedCustomerWithDocs = useMemo(
    () => (selectedCustomer ? [{ ...selectedCustomer, documents }] : []),
    [selectedCustomer, documents]
  );

  if (portalType === 'employee' && currentUser && !getEmployeePanelAccess(currentUser, 'documents').view) {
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
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:flex-1">
          <div className="w-full sm:max-w-[240px]">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Program</label>
            <Select2Search
              options={programOptions}
              value={selectedProgramId}
              onChange={(val) => handleProgramFilter(val)}
              placeholder="All Programs"
              searchPlaceholder="Search program..."
            />
          </div>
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
          </div>

          <div className="text-xs text-slate-500 self-start sm:self-auto">
            {selectedCustomer ? (
              <span>
                Existing Documents: <strong className="text-emerald-700 font-mono font-bold">{documents.length}</strong>
              </span>
            ) : (
              <span>Total Customers: <strong className="text-slate-800 font-mono">{programCustomers.length}</strong></span>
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

      {/* SELECTED CUSTOMER'S DOCUMENTS: read-only (download / view), new files via "Add Document" */}
      {selectedCustomer && (
        <CustomerDocumentsTable
          customers={selectedCustomerWithDocs}
          companies={companies}
          services={availableServices}
          title={`${selectedCustomer.full_name}'s Documents`}
          subtitle="Uploaded files can be viewed and downloaded here. Use Add Document to upload new ones."
          pageSize={5}
          singleCustomer
          emptyText="No documents uploaded for this customer yet."
          headerActions={
            <>
              {(portalType !== 'employee' || getEmployeePanelAccess(currentUser, 'documents').create) && (
              <Link
                href={`${documentsPageRoute}/add?customerId=${selectedCustomer.id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083b7d] no-underline transition-colors"
              >
                <Plus size={14} />
                <span>Add Document</span>
              </Link>
              )}
              <Link
                href={`${documentsPageRoute}/history?customerId=${selectedCustomer.id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 no-underline transition-colors"
              >
                <History size={13} />
                <span>History</span>
              </Link>
            </>
          }
        />
      )}

    </div>
  );
}
