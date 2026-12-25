'use client';

import CustomerDepositAmountView from '@/components/CustomerDepositAmountView';

export default function FrontendSuperAdminCustomerDepositAmountPage() {
  return (
    <CustomerDepositAmountView
      portalType="superadmin"
      baseRoute="/superadmin/customers"
    />
  );
}
