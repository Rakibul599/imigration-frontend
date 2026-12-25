'use client';

import CustomerDashboardContent from '@/components/CustomerDashboardContent';

export default function EmployeeCustomerDashboardPage() {
  return <CustomerDashboardContent portalType="employee" baseRoute="/employee/customers" />;
}
