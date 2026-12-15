'use client';

import CustomerStatusListing from '@/components/CustomerStatusListing';

export default function MasterAdminAllCustomersPage() {
  return <CustomerStatusListing status="all" portalType="masteradmin" baseRoute="/masteradmin/customers" />;
}
