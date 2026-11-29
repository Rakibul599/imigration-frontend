'use client';

import CustomerStatusListing from '@/components/CustomerStatusListing';

export default function EmployeeActiveCustomersPage() {
  return <CustomerStatusListing status="active" portalType="masteradmin" baseRoute="/employee/customers" />;
}
