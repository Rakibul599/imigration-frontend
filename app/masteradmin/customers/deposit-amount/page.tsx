'use client';

import CustomerDepositAmountView from '@/components/CustomerDepositAmountView';

export default function MasterAdminCustomerDepositAmountPage() {
  return (
    <CustomerDepositAmountView
      portalType="masteradmin"
      baseRoute="/masteradmin/customers"
    />
  );
}
