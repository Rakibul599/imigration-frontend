'use client';

import CustomerStatusListing from '@/components/CustomerStatusListing';

export default function EmployeeInactiveCustomersPage() {
  return <CustomerStatusListing status="inactive" portalType="masteradmin" baseRoute="/employee/customers" />;
}
