'use client';

import CustomerDocumentAddView from '@/components/CustomerDocumentAddView';

export default function EmployeeAddCustomerDocumentsPage() {
  return <CustomerDocumentAddView portalType="employee" documentsPageRoute="/employee/customers/documents" />;
}
