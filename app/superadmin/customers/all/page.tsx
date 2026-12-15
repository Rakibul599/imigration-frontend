'use client';

import CustomerStatusListing from '@/components/CustomerStatusListing';

export default function SuperAdminAllCustomersPage() {
  return <CustomerStatusListing status="all" portalType="superadmin" baseRoute="/superadmin/customers" />;
}
