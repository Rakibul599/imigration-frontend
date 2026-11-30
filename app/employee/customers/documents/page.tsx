'use client';

import CustomerDocumentUploadView from '@/components/CustomerDocumentUploadView';

export default function EmployeeCustomerDocumentsPage() {
  return (
    <CustomerDocumentUploadView
      portalType="employee"
      baseRoute="/employee/customers"
    />
  );
}
