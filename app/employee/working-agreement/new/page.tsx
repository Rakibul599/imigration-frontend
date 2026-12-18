'use client';

import { useEffect, useState } from 'react';
import AdminAssignWorkingAgreementSubpage from '@/components/AdminAssignWorkingAgreementSubpage';
import { getCurrentUser } from '@/lib/auth';

export default function EmployeeNewWorkingAgreementPage() {
  const [scope, setScope] = useState<string[] | null>(null);

  useEffect(() => {
    const user = getCurrentUser();
    setScope(Array.isArray(user?.assigned_companies) ? user!.assigned_companies : []);
  }, []);

  if (scope === null) return null;

  return (
    <AdminAssignWorkingAgreementSubpage
      portalType="employee"
      adminName="Employee"
      assignedScope={scope.includes('*') ? [] : scope}
    />
  );
}
