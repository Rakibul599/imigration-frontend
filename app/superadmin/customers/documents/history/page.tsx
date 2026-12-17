'use client';

import CustomerDocumentHistoryView from '@/components/CustomerDocumentHistoryView';

export default function SuperAdminCustomerDocumentHistoryPage() {
  return <CustomerDocumentHistoryView portalType="superadmin" uploadPageRoute="/superadmin/customers/documents" />;
}
