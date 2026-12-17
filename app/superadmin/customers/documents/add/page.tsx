'use client';

import CustomerDocumentAddView from '@/components/CustomerDocumentAddView';

export default function SuperAdminAddCustomerDocumentsPage() {
  return <CustomerDocumentAddView portalType="superadmin" documentsPageRoute="/superadmin/customers/documents" />;
}
