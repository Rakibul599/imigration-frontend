'use client';

import CustomerDepositHistoryView from '@/components/CustomerDepositHistoryView';

export default function MasterAdminCustomerDepositHistoryPage() {
  return (
    <CustomerDepositHistoryView
      portalType="masteradmin"
      baseRoute="/masteradmin/customers"
    />
  );
}
