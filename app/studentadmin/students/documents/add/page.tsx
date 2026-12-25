'use client';

import CustomerDocumentAddView from '@/components/CustomerDocumentAddView';

export default function MasterAdminAddCustomerDocumentsPage() {
  return <CustomerDocumentAddView portalType="masteradmin" documentsPageRoute="/studentadmin/students/documents" />;
}
