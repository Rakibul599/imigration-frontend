'use client';

import CustomerDocumentHistoryView from '@/components/CustomerDocumentHistoryView';

export default function MasterAdminCustomerDocumentHistoryPage() {
  return <CustomerDocumentHistoryView portalType="masteradmin" uploadPageRoute="/masteradmin/customers/documents" />;
}
