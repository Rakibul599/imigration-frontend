/**
 * Bank Settings: bank accounts managed by the super admin and offered in payment forms.
 */
export interface BankAccount {
  id: number;
  bank_name: string;
  account_name?: string | null;
  account_no?: string | null;
  branch?: string | null;
  is_active: boolean;
  sort_order: number;
}

export type BankAccountInput = Omit<BankAccount, 'id'>;

const API_BASE = process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api/student';
const CACHE_KEY = 'agency_bank_accounts_cache';

/** Readable label for a bank in a select, e.g. "Maybank — 5140123 (ACCO Sdn Bhd)". */
export function bankLabel(bank: Pick<BankAccount, 'bank_name' | 'account_no' | 'account_name'>): string {
  const parts = [bank.bank_name];
  if (bank.account_no) parts.push(`— ${bank.account_no}`);
  if (bank.account_name) parts.push(`(${bank.account_name})`);
  return parts.join(' ');
}

export function getStoredBanks(): BankAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '[]');
  } catch {
    return [];
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(init?.headers || {}) },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      data?.message ||
      (data?.errors ? Object.values(data.errors).flat().join(', ') : `Request failed (HTTP ${res.status})`);
    throw new Error(message);
  }
  return data as T;
}

/** Banks from the backend. activeOnly=false returns hidden banks too (settings page). */
export async function fetchBanks(activeOnly = true): Promise<BankAccount[]> {
  const banks = await request<BankAccount[]>(`/banks${activeOnly ? '' : '?all=1'}`);
  if (activeOnly && typeof window !== 'undefined') {
    localStorage.setItem(CACHE_KEY, JSON.stringify(banks));
  }
  return banks;
}

export function createBank(data: BankAccountInput): Promise<BankAccount> {
  return request<BankAccount>('/banks', { method: 'POST', body: JSON.stringify(data) });
}

export function updateBank(id: number, data: BankAccountInput): Promise<BankAccount> {
  return request<BankAccount>(`/banks/${id}`, { method: 'PUT', body: JSON.stringify(data) });
}

export async function deleteBank(id: number): Promise<void> {
  await request(`/banks/${id}`, { method: 'DELETE' });
}
