'use client';

import { getEmployeePanelAccess } from '@/lib/employeePanelAccess';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, History } from 'lucide-react';
import CustomerDocumentsTable from '@/components/CustomerDocumentsTable';
import { AuthUser, getCurrentUser, getMasterAdminUser } from '@/lib/auth';
import { Company } from '@/lib/companies';
import { fetchCompaniesFromBackend, getStoredCompanies } from '@/lib/companyStorage';
import { CustomerRecord, fetchCustomersFromBackend, getStoredCustomers } from '@/lib/customerStorage';
import { ServiceCard, fetchServiceCards, getStoredServices } from '@/lib/serviceStorage';

interface CustomerDocumentHistoryViewProps {
  portalType: 'masteradmin' | 'employee' | 'superadmin';
  /** Route of the documents upload page, used by the back button. */
  uploadPageRoute: string;
}

/**
 * Full history of uploaded customer documents: filters, pagination, download and Excel export.
 */
export default function CustomerDocumentHistoryView({ portalType, uploadPageRoute }: CustomerDocumentHistoryViewProps) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [services, setServices] = useState<ServiceCard[]>([]);
  // ?customerId=... limits the history to one customer (opened from that customer's History button)
  const [customerId, setCustomerId] = useState('');

  useEffect(() => {
    setCustomerId(new URLSearchParams(window.location.search).get('customerId') || '');
    setCurrentUser(portalType === 'masteradmin' ? getMasterAdminUser() || getCurrentUser() : getCurrentUser());
    setCustomers(getStoredCustomers());
    setCompanies(getStoredCompanies());
    setServices(getStoredServices());

    fetchCustomersFromBackend().then((list) => Array.isArray(list) && list.length > 0 && setCustomers(list)).catch(() => {});
    fetchCompaniesFromBackend().then((list) => Array.isArray(list) && list.length > 0 && setCompanies(list)).catch(() => {});
    fetchServiceCards().then((list) => Array.isArray(list) && list.length > 0 && setServices(list)).catch(() => {});
  }, [portalType]);

  // Same company scoping as the Documents Upload page
  const scopedCustomers = useMemo(() => {
    if (portalType === 'superadmin') return customers;
    const assigned = currentUser?.assigned_companies || [];
    if (assigned.length === 0 || assigned.includes('*')) return customers;
    const allowed = assigned.map((id) => String(id).toLowerCase().trim());
    return customers.filter((c) => allowed.includes(String(c.company_id || '').toLowerCase().trim()));
  }, [customers, currentUser, portalType]);

  const historyCustomers = useMemo(
    () => (customerId ? scopedCustomers.filter((c) => String(c.id) === customerId) : scopedCustomers),
    [scopedCustomers, customerId]
  );
  const focusedCustomer = customerId ? historyCustomers[0] : undefined;
  const backHref = customerId ? `${uploadPageRoute}?customerId=${customerId}` : uploadPageRoute;

  if (portalType === 'employee' && currentUser && !getEmployeePanelAccess(currentUser, 'documents').view) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-xs max-w-lg mx-auto my-12">
        <h2 className="text-base font-bold text-slate-800 m-0">Access Restricted</h2>
        <p className="text-xs text-slate-500 mt-2 mb-0">You do not have permission to view customer documents.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-full min-w-0 pb-12">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0 border border-indigo-100">
            <History size={22} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-black text-slate-900 m-0">
              {focusedCustomer ? `${focusedCustomer.full_name} - Document History` : 'Customer Document History'}
            </h1>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              {focusedCustomer
                ? `Passport: ${focusedCustomer.passport_no || 'N/A'} | Every document uploaded for this customer. Filter, download and export.`
                : 'Every uploaded customer document. Filter, download and export.'}
            </p>
          </div>
        </div>
        <Link
          href={backHref}
          className="self-start md:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083b7d] no-underline transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Back to Documents Upload</span>
        </Link>
      </div>

      <CustomerDocumentsTable
        customers={historyCustomers}
        companies={companies}
        services={services}
        title="Document History"
        subtitle="Newest uploads first."
        pageSize={10}
        showExport
        singleCustomer={Boolean(customerId)}
        emptyText={customerId ? 'No documents uploaded for this customer yet.' : 'No customer documents uploaded yet.'}
      />
    </div>
  );
}
