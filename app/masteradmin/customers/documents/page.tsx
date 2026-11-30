'use client';

import CustomerDocumentUploadView from '@/components/CustomerDocumentUploadView';

export default function MasterAdminCustomerDocumentsPage() {
  return (
    <CustomerDocumentUploadView
      portalType="masteradmin"
      baseRoute="/masteradmin/customers"
    />
  );
}
