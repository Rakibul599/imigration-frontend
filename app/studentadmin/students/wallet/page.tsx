'use client';

import ForeignCustomerWalletView from '@/components/ForeignCustomerWalletView';

export default function MasterAdminForeignCustomerWalletPage() {
  return (
    <ForeignCustomerWalletView
      portalType="masteradmin"
      baseRoute="/studentadmin/students"
    />
  );
}
