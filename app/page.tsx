import { redirect } from 'next/navigation';

// This portal has no public site: everyone starts at the sign-in page.
export default function Page() {
  redirect('/studentadmin/login');
}
