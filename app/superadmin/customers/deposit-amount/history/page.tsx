'use client';

import CustomerDepositHistoryView from '@/components/CustomerDepositHistoryView';

export default function FrontendSuperAdminCustomerDepositHistoryPage() {
  return (
    <CustomerDepositHistoryView
      portalType="superadmin"
      baseRoute="/superadmin/customers"
    />
  );
}
