'use client';

import { companies as defaultCompanies, Company } from './companies';

const STORAGE_KEY = 'agency_companies_data';
const STORAGE_EVENT = 'agency_companies_updated';
const API_BASE = process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api/student';

/**
 * Fetch companies directly from the Laravel backend database,
 * merging with localStorage so local custom directors, files, and contact info are preserved.
 */
export async function fetchCompaniesFromBackend(): Promise<Company[]> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const res = await fetch(`${API_BASE}/companies`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        if (typeof window !== 'undefined') {
          if (data.length === 0) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
            window.dispatchEvent(new Event(STORAGE_EVENT));
            return [];
          }
          const current = getStoredCompanies();
          const merged = data.map((bComp: Company) => {
            const local = current.find((c) => c.id === bComp.id);
            if (local) {
              return {
                ...local,
                ...bComp,
                directors: bComp.directors && bComp.directors.length > 0 ? bComp.directors : (local.directors || []),
                address: bComp.address || local.address,
                phone: bComp.phone || local.phone,
                telephone: bComp.telephone || local.telephone,
                email: bComp.email || local.email,
                currency: bComp.currency || local.currency,
                wallet_balance: typeof bComp.wallet_balance === 'number' ? bComp.wallet_balance : (local.wallet_balance ?? 0),
                wallet_account_no: bComp.wallet_account_no || local.wallet_account_no,
                language: bComp.language || local.language,
                bankName: bComp.bankName || local.bankName,
                bankAccountName: bComp.bankAccountName || local.bankAccountName,
                bankAccountNo: bComp.bankAccountNo || local.bankAccountNo,
                bankAccounts: bComp.bankAccounts && bComp.bankAccounts.length > 0 ? bComp.bankAccounts : (local.bankAccounts || []),
              };
            }
            return bComp;
          });
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          window.dispatchEvent(new Event(STORAGE_EVENT));
          return merged;
        }
        return data;
      }
    }
  } catch (err) {
    console.warn('Backend API not reachable, using cached data:', err);
  }
  return getStoredCompanies();
}

/**
 * Retrieve the current company list synchronously from localStorage,
 * returning empty array if no companies are stored or backend has 0 records.
 */
export function getStoredCompanies(): Company[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) {
        return [];
      }
      // Auto-check for companies whose auto_deactivate_at timer has passed
      const now = Date.now();
      let changed = false;
      const checked = parsed.map((comp: Company) => {
        if (
          comp.status !== 'inactive' &&
          comp.auto_deactivate_at &&
          new Date(comp.auto_deactivate_at).getTime() <= now
        ) {
          changed = true;
          return {
            ...comp,
            status: 'inactive' as const,
            deactivated_at: new Date().toISOString(),
          };
        }
        return comp;
      });

      if (changed) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
        window.dispatchEvent(new Event(STORAGE_EVENT));
      }
      return checked;
    }
    return [];
  } catch (err) {
    console.error('Error reading stored companies:', err);
    return [];
  }
}

/**
 * Find a single company by ID or ROC from localStorage.
 */
export function getCompanyById(id: string): Company | null {
  if (!id) return null;
  const list = getStoredCompanies();
  const normalized = decodeURIComponent(id).trim().toLowerCase();
  return (
    list.find(
      (c) =>
        c.id.toLowerCase() === normalized ||
        c.roc.toLowerCase() === normalized ||
        c.id === id ||
        c.roc === id
    ) || null
  );
}

/**
 * Convert any File (Image, PDF, Document) to Base64 with metadata for local storage.
 */
export function fileToBase64(file: File): Promise<{
  fileName: string;
  fileSize: string;
  fileType: string;
  fileData: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const sizeInKb = Math.round(file.size / 1024);
      const sizeStr = sizeInKb > 1024 ? `${(sizeInKb / 1024).toFixed(1)} MB` : `${sizeInKb} KB`;
      resolve({
        fileName: file.name,
        fileSize: sizeStr,
        fileType: file.type || 'application/octet-stream',
        fileData: reader.result as string,
      });
    };
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
}

/**
 * Save a new company to local storage and optionally backend API.
 */
export async function saveStoredCompany(newCompany: Company): Promise<Company[]> {
  const current = getStoredCompanies();
  const sanitizedId = newCompany.id || newCompany.name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
  const companyToSave: Company = {
    ...newCompany,
    id: sanitizedId,
    createdAt: newCompany.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const existingIdx = current.findIndex((c) => c.id === companyToSave.id);
  let updated: Company[];
  if (existingIdx >= 0) {
    updated = [...current];
    updated[existingIdx] = companyToSave;
  } else {
    updated = [companyToSave, ...current];
  }

  // Update localStorage immediately for fast UI response
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch (storageErr) {
      console.error('LocalStorage quota exceeded or error saving company:', storageErr);
    }
  }

  // Persist to Laravel backend MySQL and Disk Storage
  try {
    const res = await fetch(`${API_BASE}/companies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        id: companyToSave.id,
        name: companyToSave.name,
        roc: companyToSave.roc,
        sector: companyToSave.sector,
        sectors: companyToSave.sectors,
        program_id: companyToSave.program_ids?.[0] ?? companyToSave.program_id ?? null,
        program_name: companyToSave.program_names?.[0] ?? companyToSave.program_name ?? null,
        program_ids: companyToSave.program_ids ?? (companyToSave.program_id ? [String(companyToSave.program_id)] : []),
        program_names: companyToSave.program_names ?? (companyToSave.program_id ? [companyToSave.program_name || ''] : []),
        description: companyToSave.description,
        logo: companyToSave.logo,
        tag: companyToSave.tag,
        totalWorkers: companyToSave.totalWorkers,
        address: companyToSave.address,
        phone: companyToSave.phone,
        telephone: companyToSave.telephone,
        email: companyToSave.email,
        currency: companyToSave.currency,
        language: companyToSave.language,
        bankName: companyToSave.bankName,
        bankAccountName: companyToSave.bankAccountName,
        bankAccountNo: companyToSave.bankAccountNo,
        bankAccounts: companyToSave.bankAccounts,
        directors: companyToSave.directors,
        status: companyToSave.status,
        subscription_plan_key: companyToSave.subscription_plan_key,
        subscription_starts_at: companyToSave.subscription_starts_at,
        subscription_expires_at: companyToSave.subscription_expires_at,
        subscription_status: companyToSave.subscription_status,
        subscription_trial_days: companyToSave.subscription_trial_days,
        subscription_notes: companyToSave.subscription_notes,
      }),
    });
    if (res.ok) {
      const saved = await res.json();
      // Update with server disk paths returned by backend
      const finalUpdated = updated.map((c) =>
        c.id === companyToSave.id ? { ...companyToSave, ...saved, db_id: saved.db_id } : c
      );
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(finalUpdated));
        window.dispatchEvent(new Event(STORAGE_EVENT));
      }
      return finalUpdated;
    }
  } catch (err) {
    console.warn('Backend save failed, saved to local cache:', err);
  }

  return updated;
}

/**
 * Update an existing company in local storage and backend API.
 */
export async function updateStoredCompany(company: Company): Promise<Company[]> {
  const current = getStoredCompanies();
  const companyToSave = {
    ...company,
    updatedAt: new Date().toISOString(),
  };
  const updated = current.map((c) => (c.id === companyToSave.id ? companyToSave : c));

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch (storageErr) {
      console.error('LocalStorage error updating company:', storageErr);
    }
  }

  try {
    const res = await fetch(`${API_BASE}/companies/${encodeURIComponent(companyToSave.id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        name: companyToSave.name,
        roc: companyToSave.roc,
        sector: companyToSave.sector,
        sectors: companyToSave.sectors,
        program_id: companyToSave.program_ids?.[0] ?? companyToSave.program_id ?? null,
        program_name: companyToSave.program_names?.[0] ?? companyToSave.program_name ?? null,
        program_ids: companyToSave.program_ids ?? (companyToSave.program_id ? [String(companyToSave.program_id)] : []),
        program_names: companyToSave.program_names ?? (companyToSave.program_id ? [companyToSave.program_name || ''] : []),
        description: companyToSave.description,
        logo: companyToSave.logo,
        tag: companyToSave.tag,
        totalWorkers: companyToSave.totalWorkers,
        address: companyToSave.address,
        phone: companyToSave.phone,
        telephone: companyToSave.telephone,
        email: companyToSave.email,
        currency: companyToSave.currency,
        language: companyToSave.language,
        bankName: companyToSave.bankName,
        bankAccountName: companyToSave.bankAccountName,
        bankAccountNo: companyToSave.bankAccountNo,
        bankAccounts: companyToSave.bankAccounts,
        directors: companyToSave.directors,
        status: companyToSave.status,
        subscription_plan_key: companyToSave.subscription_plan_key,
        subscription_starts_at: companyToSave.subscription_starts_at,
        subscription_expires_at: companyToSave.subscription_expires_at,
        subscription_status: companyToSave.subscription_status,
        subscription_trial_days: companyToSave.subscription_trial_days,
        subscription_notes: companyToSave.subscription_notes,
      }),
    });
    if (res.ok) {
      const saved = await res.json();
      const finalUpdated = updated.map((c) =>
        c.id === companyToSave.id ? { ...companyToSave, ...saved, db_id: saved.db_id } : c
      );
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(finalUpdated));
        window.dispatchEvent(new Event(STORAGE_EVENT));
      }
      return finalUpdated;
    }
  } catch (err) {
    console.warn('Backend update failed, updated in local cache:', err);
  }

  return updated;
}

/**
 * Update company active/inactive status and optional auto-deactivation timer.
 */
export async function updateCompanyStatus(
  companyId: string,
  status: 'active' | 'inactive' | 'suspended',
  autoDeactivateAt?: string | null,
  reason?: string | null,
  duration?: string | null
): Promise<Company[]> {
  const current = getStoredCompanies();
  const company = current.find((c) => c.id === companyId);
  if (!company) return current;

  const updatedCompany: Company = {
    ...company,
    status,
    auto_deactivate_at: autoDeactivateAt !== undefined ? autoDeactivateAt : company.auto_deactivate_at,
    deactivated_at: status === 'inactive' ? new Date().toISOString() : null,
    deactivation_reason: reason !== undefined ? reason : company.deactivation_reason,
    deactivation_duration: duration !== undefined ? duration : company.deactivation_duration,
    updatedAt: new Date().toISOString(),
  };

  const updatedList = current.map((c) => (c.id === companyId ? updatedCompany : c));

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch (err) {
      console.error('LocalStorage error updating company status:', err);
    }
  }

  try {
    const res = await fetch(`${API_BASE}/companies/${encodeURIComponent(companyId)}/status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        status,
        auto_deactivate_at: autoDeactivateAt,
        deactivation_reason: reason,
        deactivation_duration: duration,
      }),
    });
    if (res.ok) {
      const result = await res.json();
      if (result.company) {
        const synced = updatedList.map((c) =>
          c.id === companyId ? { ...updatedCompany, ...result.company } : c
        );
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(synced));
          window.dispatchEvent(new Event(STORAGE_EVENT));
        }
        return synced;
      }
    }
  } catch (err) {
    console.warn('Backend updateStatus failed, saved in local cache:', err);
  }

  return updatedList;
}

/**
 * Toggle auto renewal for a company.
 * Calls backend API /companies/{id}/auto-renewal and synchronizes local storage.
 */
export async function toggleCompanyAutoRenewal(
  companyId: string,
  autoRenewal?: boolean
): Promise<{ success: boolean; company?: Company; message?: string }> {
  const current = getStoredCompanies();
  const company = current.find((c) => c.id === companyId || (c.db_id && String(c.db_id) === String(companyId)));
  const nextVal = autoRenewal !== undefined ? autoRenewal : !(company?.auto_renewal ?? false);

  if (company) {
    const updatedCompany: Company = {
      ...company,
      auto_renewal: nextVal,
      updatedAt: new Date().toISOString(),
    };
    const updatedList = current.map((c) => (c.id === company.id ? updatedCompany : c));
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
        window.dispatchEvent(new Event(STORAGE_EVENT));
      } catch (err) {
        console.error('LocalStorage error updating auto renewal:', err);
      }
    }
  }

  try {
    const targetId = company?.db_id ? String(company.db_id) : companyId;
    const res = await fetch(`${API_BASE}/companies/${encodeURIComponent(targetId)}/auto-renewal`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        auto_renewal: nextVal,
      }),
    });

    if (res.ok) {
      const result = await res.json();
      if (result.company) {
        const latest = getStoredCompanies();
        const synced = latest.map((c) =>
          c.id === companyId || (c.db_id && String(c.db_id) === String(companyId))
            ? { ...c, ...result.company }
            : c
        );
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(synced));
          window.dispatchEvent(new Event(STORAGE_EVENT));
        }
        return { success: true, company: result.company, message: result.message };
      }
    }
  } catch (err) {
    console.warn('Backend toggleAutoRenewal failed, using local optimistic state:', err);
  }

  const latest = getStoredCompanies();
  const updated = latest.find((c) => c.id === companyId || (c.db_id && String(c.db_id) === String(companyId)));
  return { success: true, company: updated, message: nextVal ? 'Auto-renewal enabled' : 'Auto-renewal disabled' };
}

/**
 * Delete a company by ID from backend API and local storage.
 */
export async function deleteStoredCompany(companyId: string): Promise<Company[]> {
  const current = getStoredCompanies();
  const updated = current.filter((c) => c.id !== companyId);

  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event(STORAGE_EVENT));
  }

  try {
    await fetch(`${API_BASE}/companies/${encodeURIComponent(companyId)}`, {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    console.warn('Backend delete failed, deleted from local cache:', err);
  }

  return updated;
}

/**
 * Reset stored companies back to defaults via backend API and local storage.
 */
export async function resetStoredCompanies(): Promise<Company[]> {
  try {
    const res = await fetch(`${API_BASE}/companies/reset`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = await res.json();
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        window.dispatchEvent(new Event(STORAGE_EVENT));
      }
      return data;
    }
  } catch (err) {
    console.warn('Backend reset failed, resetting local cache:', err);
  }

  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultCompanies));
    window.dispatchEvent(new Event(STORAGE_EVENT));
  }
  return defaultCompanies;
}

export type AddWalletBalancePayload = {
  amount: number;
  payment_method?: string;
  reference?: string;
  notes?: string;
  mode?: 'request' | 'direct';
  requested_by?: string;
  payment_slip?: string | null;
  payment_slip_name?: string | null;
};

/**
 * Add / Top up wallet balance (or submit top-up request for Super Admin approval).
 */
export async function addCompanyWalletBalance(
  companyId: string,
  payload: AddWalletBalancePayload
): Promise<{
  success: boolean;
  is_pending_request?: boolean;
  message?: string;
  wallet_balance: number;
  company?: Company;
  transaction?: any;
  error?: string;
}> {
  const current = getStoredCompanies();
  const target = current.find((c) => c.id === companyId);
  const currentBal = Number(target?.wallet_balance) || 0;
  const isDirect = payload.mode === 'direct';
  const newBal = isDirect ? currentBal + Number(payload.amount) : currentBal;

  try {
    const res = await fetch(`${API_BASE}/companies/${encodeURIComponent(companyId)}/wallet/add-balance`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        ...payload,
        mode: payload.mode || 'request',
      }),
    });

    const data = await res.json();
    if (res.ok && data.success) {
      if (data.company) {
        const finalUpdated = current.map((c) => (c.id === companyId ? { ...c, ...data.company } : c));
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(finalUpdated));
          window.dispatchEvent(new Event(STORAGE_EVENT));
          window.dispatchEvent(new Event('acco_wallet_updated'));
        }
      }
      return {
        success: true,
        is_pending_request: Boolean(data.is_pending_request),
        message: data.message,
        wallet_balance: data.wallet_balance ?? newBal,
        company: data.company,
        transaction: data.transaction,
      };
    }
    throw new Error(data.message || 'Failed to submit wallet top-up.');
  } catch (err: any) {
    console.error('Backend add-balance failed:', err);
    throw err;
  }
}

/**
 * Helper to subscribe to company list changes across tabs/windows.
 */
export function subscribeToCompanyChanges(callback: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const handler = () => callback();
  window.addEventListener(STORAGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(STORAGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}
