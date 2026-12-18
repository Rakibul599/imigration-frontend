/**
 * Editable content of the public "Our Services" and "Contact" pages.
 * Saved from Super Admin → Website Pages; the website falls back to the
 * defaults below for anything that has not been filled in.
 */
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarCheck,
  ClipboardList,
  FileStack,
  Globe2,
  Handshake,
  HeartPulse,
  LineChart,
  Lock,
  Network,
  Plane,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';

export type PageContentKey = 'our_services' | 'contact';

export interface ServiceItem {
  icon: string;
  title: string;
  text: string;
  points: string[];
}

export interface SimpleItem {
  icon: string;
  title: string;
  text: string;
}

export interface OurServicesContent {
  hero_kicker: string;
  hero_title: string;
  hero_subtitle: string;
  services_title: string;
  services_subtitle: string;
  services: ServiceItem[];
  steps_title: string;
  steps: SimpleItem[];
  reasons_title: string;
  reasons_subtitle: string;
  reasons: SimpleItem[];
  cta_title: string;
  cta_text: string;
}

export interface SocialLink {
  label: string;
  url: string;
}

export interface ContactContent {
  heading: string;
  intro: string;
  company_name: string;
  address: string;
  phones: string[];
  emails: string[];
  whatsapp: string;
  office_hours: string;
  map_url: string;
  socials: SocialLink[];
}

/** Icons the editor can choose from (stored by name). */
export const PAGE_ICONS: Record<string, any> = {
  users: Users,
  building: Building2,
  wallet: Wallet,
  documents: FileStack,
  calendar: CalendarCheck,
  network: Network,
  search: Search,
  clipboard: ClipboardList,
  handshake: Handshake,
  chart: LineChart,
  shield: ShieldCheck,
  badge: BadgeCheck,
  globe: Globe2,
  lock: Lock,
  briefcase: Briefcase,
  medical: HeartPulse,
  travel: Plane,
};

export const PAGE_ICON_NAMES = Object.keys(PAGE_ICONS);

export function getPageIcon(name?: string) {
  return (name && PAGE_ICONS[name]) || BadgeCheck;
}

export const DEFAULT_OUR_SERVICES: OurServicesContent = {
  hero_kicker: 'Our Services',
  hero_title: 'Everything your company needs for foreign workers, in one place.',
  hero_subtitle:
    'ACCO helps Malaysian employers with worker management, accounting, documents and workforce administration, with every record available online through a secure portal.',
  services_title: 'Company services',
  services_subtitle:
    'From the first worker registration to the final statement, our services cover every step of managing a foreign workforce.',
  services: [
    {
      icon: 'users',
      title: 'Foreign Worker Management',
      text: 'Complete worker profiles in one place: passport details, medical status, programs and day-to-day status from registration to completion.',
      points: ['Worker registration & profiles', 'Passport and medical records', 'Active, inactive & status tracking'],
    },
    {
      icon: 'building',
      title: 'Employer & Company Services',
      text: 'We look after registered employers and their workforce needs, organised by company, sector and program.',
      points: ['Company records & sectors', 'Recruitment programs', 'Quotations and invoices'],
    },
    {
      icon: 'wallet',
      title: 'Accounting & Finance',
      text: 'Clear records for every customer payment, so employers always know what has been paid, what is pending and what was refunded.',
      points: ['Target, deposit & pending amounts', 'Refunds with vouchers', 'Cost and profit statements'],
    },
    {
      icon: 'documents',
      title: 'Document Management',
      text: 'Secure online storage for important documents, with expiry dates tracked so nothing is missed.',
      points: ['Secure uploads & downloads', 'Expiry date tracking', 'Full document history'],
    },
    {
      icon: 'calendar',
      title: 'Workforce & Payroll',
      text: 'Tools for staff attendance, leave and salary, including Malaysian statutory contributions.',
      points: ['Face attendance', 'Leave & holiday requests', 'Salary, EPF and SOCSO'],
    },
    {
      icon: 'network',
      title: 'Agent Network',
      text: 'Work with our registered agents, with every customer linked to the agent who brought them in.',
      points: ['Registered agents', 'Agent-wise customer lists', 'Transparent records'],
    },
  ],
  steps_title: 'Simple steps from start to finish',
  steps: [
    { icon: 'search', title: 'Consultation', text: 'Tell us about your company and the workers or services you need.' },
    { icon: 'clipboard', title: 'Registration', text: 'We register your company and workers and collect the required documents.' },
    { icon: 'handshake', title: 'Processing', text: 'Our team handles the paperwork, payments and follow-ups for you.' },
    { icon: 'chart', title: 'Online tracking', text: 'Follow progress, documents and payments any time through your secure portal.' },
  ],
  reasons_title: 'A partner you can rely on',
  reasons_subtitle:
    'We combine hands-on service with a secure online portal, so employers spend less time on paperwork and always know where things stand.',
  reasons: [
    { icon: 'shield', title: 'Secure records', text: 'Every account is protected and each user only sees what they are allowed to.' },
    { icon: 'badge', title: 'Verified employers', text: 'We work with registered Malaysian companies and their authorised staff.' },
    { icon: 'globe', title: 'Online, any time', text: 'Employers, staff and workers can sign in from anywhere to check their records.' },
    { icon: 'lock', title: 'Clear finances', text: 'Deposits, refunds and costs are recorded and can be exported at any time.' },
  ],
  cta_title: 'Ready to get started?',
  cta_text: "Talk to our team about your company's needs, or sign in to your account to check your records.",
};

export const DEFAULT_CONTACT: ContactContent = {
  heading: 'Contact us',
  intro: 'Have a question about our services or your account? Reach out and our team will get back to you.',
  company_name: 'ACCO',
  address: '',
  phones: [],
  emails: [],
  whatsapp: '',
  office_hours: '',
  map_url: '',
  socials: [],
};

const DEFAULTS = {
  our_services: DEFAULT_OUR_SERVICES,
  contact: DEFAULT_CONTACT,
};

function apiBase(): string {
  return process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api';
}

/** Saved values win; empty or missing fields keep the default. */
export function mergeWithDefaults<K extends PageContentKey>(
  key: K,
  saved: Partial<(typeof DEFAULTS)[K]> | null | undefined
): (typeof DEFAULTS)[K] {
  const base = DEFAULTS[key] as any;
  const result: any = { ...base };
  if (saved && typeof saved === 'object') {
    Object.entries(saved).forEach(([field, value]) => {
      if (value === null || value === undefined) return;
      if (typeof value === 'string' && value.trim() === '' && typeof base[field] === 'string' && base[field] !== '') return;
      result[field] = value;
    });
  }
  return result;
}

export async function fetchPageContent<K extends PageContentKey>(key: K): Promise<(typeof DEFAULTS)[K]> {
  try {
    const res = await fetch(`${apiBase()}/page-contents/${key}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = await res.json();
      return mergeWithDefaults(key, data?.content);
    }
  } catch {
    // Backend unreachable: show the built-in text.
  }
  return mergeWithDefaults(key, null);
}

export async function savePageContent<K extends PageContentKey>(
  key: K,
  content: (typeof DEFAULTS)[K]
): Promise<{ ok: boolean; message?: string }> {
  try {
    const res = await fetch(`${apiBase()}/page-contents/${key}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ content }),
    });
    if (res.ok) return { ok: true };
    const data = await res.json().catch(() => null);
    const firstError = data?.errors ? (Object.values(data.errors)[0] as string[])?.[0] : undefined;
    return { ok: false, message: firstError || data?.message || 'Could not save. Please try again.' };
  } catch {
    return { ok: false, message: 'Cannot reach the server. Please try again.' };
  }
}
