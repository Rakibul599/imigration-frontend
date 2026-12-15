'use client';

import CustomerStatusListing from '@/components/CustomerStatusListing';

export default function EmployeeAllCustomersPage() {
  return <CustomerStatusListing status="all" portalType="masteradmin" baseRoute="/employee/customers" />;
}
