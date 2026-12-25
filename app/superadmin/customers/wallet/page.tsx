'use client';

import ForeignCustomerWalletView from '@/components/ForeignCustomerWalletView';

export default function SuperAdminForeignCustomerWalletPage() {
  return (
    <ForeignCustomerWalletView
      portalType="superadmin"
      baseRoute="/superadmin/customers"
    />
  );
}
