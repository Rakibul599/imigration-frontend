'use client';

import CustomerDepositHistoryView from '@/components/CustomerDepositHistoryView';

export default function EmployeeCustomerDepositHistoryPage() {
  return (
    <CustomerDepositHistoryView
      portalType="employee"
      baseRoute="/employee/customers"
    />
  );
}
