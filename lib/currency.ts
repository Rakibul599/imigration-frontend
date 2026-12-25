/**
 * Website currency: visitors pick a currency in the navbar and prices
 * (stored in MYR) are shown converted with the rates set in
 * Super Admin → Currency Settings.
 */
import { useEffect, useState } from 'react';

export interface SiteCurrency {
  id: number;
  code: string;
  name: string;
  symbol: string | null;
  /** How much of this currency equals 1 MYR. */
  rate: number;
  is_active: boolean;
  sort_order: number;
}

export type SiteCurrencyInput = Omit<SiteCurrency, 'id'>;

export const BASE_CURRENCY: SiteCurrency = {
  id: 0,
  code: 'MYR',
  name: 'Malaysian Ringgit',
  symbol: 'RM',
  rate: 1,
  is_active: true,
  sort_order: 0,
};

const SELECTED_KEY = 'site_currency';
const CACHE_KEY = 'site_currencies_cache';
const CHANGE_EVENT = 'site_currency_changed';

function apiBase(): string {
  return process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api/student';
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    cache: 'no-store',
    ...init,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const firstError = data?.errors ? (Object.values(data.errors)[0] as string[])?.[0] : undefined;
    throw new Error(firstError || data?.message || 'Request failed. Please try again.');
  }
  return data as T;
}

export async function fetchCurrencies(activeOnly = true): Promise<SiteCurrency[]> {
  const list = await request<SiteCurrency[]>(`/currencies${activeOnly ? '' : '?all=1'}`);
  if (activeOnly && typeof window !== 'undefined') {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(list));
    } catch {}
  }
  return list;
}

export function getCachedCurrencies(): SiteCurrency[] {
  if (typeof window === 'undefined') return [BASE_CURRENCY];
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || '[]');
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {}
  return [BASE_CURRENCY];
}

export const createCurrency = (input: SiteCurrencyInput) =>
  request<SiteCurrency>('/currencies', { method: 'POST', body: JSON.stringify(input) });

export const updateCurrency = (id: number, input: SiteCurrencyInput) =>
  request<SiteCurrency>(`/currencies/${id}`, { method: 'PUT', body: JSON.stringify(input) });

export const deleteCurrency = (id: number) =>
  request<{ message: string }>(`/currencies/${id}`, { method: 'DELETE' });

export function getSelectedCurrencyCode(): string {
  if (typeof window === 'undefined') return BASE_CURRENCY.code;
  return localStorage.getItem(SELECTED_KEY) || BASE_CURRENCY.code;
}

export function setSelectedCurrencyCode(code: string): void {
  localStorage.setItem(SELECTED_KEY, code);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Is this stored currency label Ringgit (so it can be converted)? */
export function isRinggit(label?: string | null): boolean {
  const value = (label || '').trim().toUpperCase();
  return value === '' || value === 'RM' || value === 'MYR';
}

export function formatMoney(amountInMyr: number, currency: SiteCurrency): string {
  const converted = (Number(amountInMyr) || 0) * (Number(currency.rate) || 1);
  const formatted = converted.toLocaleString('en-US', {
    minimumFractionDigits: converted % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${currency.symbol || currency.code} ${formatted}`;
}

/**
 * Selected currency for display. Re-renders when the visitor picks a
 * different currency anywhere on the page.
 */
export function useSiteCurrency() {
  const [currencies, setCurrencies] = useState<SiteCurrency[]>([BASE_CURRENCY]);
  const [code, setCode] = useState<string>(BASE_CURRENCY.code);

  useEffect(() => {
    setCurrencies(getCachedCurrencies());
    setCode(getSelectedCurrencyCode());

    let cancelled = false;
    fetchCurrencies(true)
      .then((list) => {
        if (!cancelled && list.length > 0) setCurrencies(list);
      })
      .catch(() => {});

    const onChange = () => {
      setCode(getSelectedCurrencyCode());
      setCurrencies(getCachedCurrencies());
    };
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      cancelled = true;
      window.removeEventListener(CHANGE_EVENT, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, []);

  // A currency that was removed or hidden falls back to MYR.
  const currency = currencies.find((c) => c.code === code) || currencies.find((c) => c.code === 'MYR') || BASE_CURRENCY;

  return {
    currencies,
    currency,
    select: setSelectedCurrencyCode,
    /** Format a price. Prices in another currency than MYR are shown as they are. */
    format: (amount: number | string, storedCurrency?: string | null) =>
      isRinggit(storedCurrency)
        ? formatMoney(Number(amount), currency)
        : `${storedCurrency} ${amount}`,
  };
}
