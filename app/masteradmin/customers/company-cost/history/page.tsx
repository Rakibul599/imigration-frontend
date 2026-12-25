'use client';

import { useEffect, useState } from 'react';
import CostHistoryView from '@/components/CostHistoryView';
import { getMasterAdminUser } from '@/lib/auth';

export default function MasterAdminCustomerCostHistoryPage() {
  const [allowedCompanyIds, setAllowedCompanyIds] = useState<string[] | null | undefined>(undefined);

  useEffect(() => {
    const user = getMasterAdminUser();
    const assigned = Array.isArray(user?.assigned_companies) ? user!.assigned_companies : [];
    // '*' means every company; no assigned companies means no access (empty list).
    setAllowedCompanyIds(assigned.includes('*') ? null : assigned);
  }, []);

  if (allowedCompanyIds === undefined) {
    return null;
  }

  return <CostHistoryView costPageRoute="/masteradmin/customers/company-cost" allowedCompanyIds={allowedCompanyIds} />;
}
