'use client';

import ForeignCustomerWalletView from '@/components/ForeignCustomerWalletView';

export default function EmployeeForeignCustomerWalletPage() {
  return (
    <ForeignCustomerWalletView
      portalType="employee"
      baseRoute="/employee/customers"
    />
  );
}
