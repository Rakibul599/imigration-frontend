'use client';

import CustomerStatusListing from '@/components/CustomerStatusListing';

export default function EmployeeRunawayCustomersPage() {
  return <CustomerStatusListing status="runaway" portalType="masteradmin" baseRoute="/employee/customers" />;
}
