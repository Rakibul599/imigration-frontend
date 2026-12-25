'use client';

import CustomerFinancialLedgerPage from '@/components/CustomerFinancialLedgerPage';

export default function EmployeeCustomerStatementPage() {
  return (
    <CustomerFinancialLedgerPage
      portalType="masteradmin"
      backUrl="/employee/customers"
    />
  );
}
