'use client';

import CustomerDocumentHistoryView from '@/components/CustomerDocumentHistoryView';

export default function EmployeeCustomerDocumentHistoryPage() {
  return <CustomerDocumentHistoryView portalType="employee" uploadPageRoute="/employee/customers/documents" />;
}
