'use client';

import CustomerDepositAmountView from '@/components/CustomerDepositAmountView';

export default function EmployeeCustomerDepositAmountPage() {
  return (
    <CustomerDepositAmountView
      portalType="employee"
      baseRoute="/employee/customers"
    />
  );
}
