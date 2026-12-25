'use client';

import CustomerDocumentUploadView from '@/components/CustomerDocumentUploadView';

export default function SuperAdminCustomerDocumentsPage() {
  return (
    <CustomerDocumentUploadView
      portalType="superadmin"
      baseRoute="/superadmin/customers"
    />
  );
}
