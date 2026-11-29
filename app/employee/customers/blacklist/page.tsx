'use client';

import CustomerStatusListing from '@/components/CustomerStatusListing';

export default function EmployeeBlacklistCustomersPage() {
  return <CustomerStatusListing status="blacklist" portalType="masteradmin" baseRoute="/employee/customers" />;
}
