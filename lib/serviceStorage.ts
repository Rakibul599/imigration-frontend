'use client';

import { services as defaultServices, Service } from './services';

export interface ServiceCard {
  id: string; // slug / unique identifier
  title: string;
  description: string;
  image: string;
  tag?: string;
  is_core?: boolean;
  order_num?: number;
  db_id?: number;
  status?: string;
  zero_cost?: boolean;
  /** Program the card belongs to; null for the core cards every program shares. */
  program_id?: number | null;
}

const STORAGE_KEY = 'agency_service_cards_cache';
const API_BASE = process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api/student';

/** Customer and Document Download are shared by every program. */
export function isCoreServiceCard(card: Pick<ServiceCard, 'id' | 'is_core'>): boolean {
  return Boolean(card.is_core) || card.id === 'customer' || card.id === 'document-download';
}

/**
 * Cards to show for the given programs: the core cards plus the cards of those programs.
 * An empty program list gives only the core cards.
 */
export function filterCardsForPrograms(cards: ServiceCard[], programIds: Array<string | number>): ServiceCard[] {
  const wanted = new Set(programIds.map((id) => String(id)));
  return cards.filter(
    (card) => isCoreServiceCard(card) || (card.program_id != null && wanted.has(String(card.program_id)))
  );
}

/**
 * Put the shared core cards at their own rank (order_num, e.g. 1 = first) inside a list
 * of program cards. A core card has the same rank in every program.
 */
export function placeCoreCards(programCards: ServiceCard[], coreCards: ServiceCard[]): ServiceCard[] {
  const result = [...programCards];
  sortCards(coreCards).forEach((card) => {
    const rank = typeof card.order_num === 'number' && !isNaN(card.order_num) ? card.order_num : result.length + 1;
    result.splice(Math.max(0, Math.min(result.length, rank - 1)), 0, card);
  });
  return result;
}

/**
 * Sort one program's cards: its own cards by the program's saved order when it has one,
 * otherwise (and for cards added after the last reorder) by their priority number; the
 * shared core cards keep their own rank.
 */
export function sortCardsForProgram(cards: ServiceCard[], savedOrder?: Array<number | string> | null): ServiceCard[] {
  const core = cards.filter((card) => isCoreServiceCard(card));
  const sorted = sortCards(cards.filter((card) => !isCoreServiceCard(card)));
  if (!Array.isArray(savedOrder) || savedOrder.length === 0) return placeCoreCards(sorted, core);

  const position = new Map(savedOrder.map((id, idx) => [String(id), idx]));
  const positionOf = (card: ServiceCard) => (card.db_id != null ? position.get(String(card.db_id)) : undefined);

  const ordered = sorted
    .map((card, idx) => ({ card, idx, pos: positionOf(card) }))
    .sort((a, b) => {
      if (a.pos !== undefined && b.pos !== undefined) return a.pos - b.pos;
      if (a.pos !== undefined) return -1;
      if (b.pos !== undefined) return 1;
      return a.idx - b.idx;
    })
    .map((entry) => entry.card);
  return placeCoreCards(ordered, core);
}

/**
 * Cards for one or more programs: each program's own cards in that program's order
 * (programs in the given order), with the shared core cards once, at their own rank.
 */
export function orderCardsForPrograms(
  cards: ServiceCard[],
  programs: Array<{ id: number | string; service_card_order?: Array<number | string> | null }>
): ServiceCard[] {
  const seen = new Set<string>();
  const programCards: ServiceCard[] = [];
  programs.forEach((program) => {
    sortCardsForProgram(filterCardsForPrograms(cards, [program.id]), program.service_card_order).forEach((card) => {
      if (isCoreServiceCard(card) || seen.has(card.id)) return;
      seen.add(card.id);
      programCards.push(card);
    });
  });
  return placeCoreCards(programCards, cards.filter((card) => isCoreServiceCard(card)));
}

/** Convert a backend service card row into the shape the UI uses. */
function mapBackendCard(item: any, idx: number): ServiceCard {
  return {
    id: item.slug || `service-${item.id}`,
    title: item.title,
    description: item.description || '',
    image: item.image || '/images/registration-document.svg',
    tag: item.tag || undefined,
    is_core: Boolean(item.is_core) || item.slug === 'customer' || item.slug === 'document-download',
    order_num: typeof item.order_num === 'number' ? item.order_num : (idx + 1),
    db_id: item.id,
    status: item.status || 'active',
    zero_cost: Boolean(item.zero_cost),
    program_id: item.program_id != null && item.program_id !== '' ? Number(item.program_id) : null,
  };
}

/**
 * Sorts service cards by priority order_num ascending
 */
export function sortCards(cards: ServiceCard[]): ServiceCard[] {
  return [...cards].sort((a, b) => {
    const orderA = typeof a.order_num === 'number' && !isNaN(a.order_num) ? a.order_num : 9999;
    const orderB = typeof b.order_num === 'number' && !isNaN(b.order_num) ? b.order_num : 9999;
    if (orderA !== orderB) return orderA - orderB;
    return (a.title || '').localeCompare(b.title || '');
  });
}

/**
 * Fallback list (used before the backend answers): only the shared core cards.
 * The old default cards were removed; every program now has its own cards.
 */
const initialDefaultCards: ServiceCard[] = defaultServices
  .filter((s) => s.id === 'customer' || s.id === 'document-download')
  .map((s, index) => ({
  id: s.id,
  title: s.title,
  description: s.description,
  image: s.image,
  tag: s.tag,
  is_core: s.id === 'customer' || s.id === 'document-download',
  order_num: index + 1,
  status: 'active',
  zero_cost: false,
}));

/**
 * Synchronously retrieves cached service cards or defaults, sorted by order_num
 */
export function getStoredServices(): ServiceCard[] {
  if (typeof window === 'undefined') {
    return sortCards(initialDefaultCards);
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Ensure core cards are always present and properly tagged
        const hasCustomer = parsed.some((c: ServiceCard) => c.id === 'customer');
        const hasDocDownload = parsed.some((c: ServiceCard) => c.id === 'document-download');
        
        let result = [...parsed];
        if (!hasCustomer) {
          result.unshift(initialDefaultCards[0]);
        }
        if (!hasDocDownload) {
          result.splice(1, 0, initialDefaultCards[1]);
        }
        return sortCards(result);
      }
    }
  } catch (err) {
    console.warn('Error reading stored service cards:', err);
  }

  return sortCards(initialDefaultCards);
}

/**
 * Saves service cards list to localStorage and triggers custom change event
 */
export function saveServicesToCache(cards: ServiceCard[]): void {
  if (typeof window === 'undefined') return;
  try {
    const sorted = sortCards(cards);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
    window.dispatchEvent(new Event('agency_services_updated'));
  } catch (err) {
    console.warn('Error caching service cards:', err);
  }
}

/**
 * Fetch service cards from backend API with fallback to local storage
 */
export async function fetchServiceCards(): Promise<ServiceCard[]> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const res = await fetch(`${API_BASE}/service-cards`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const formatted: ServiceCard[] = data.map(mapBackendCard);

        const sorted = sortCards(formatted);
        saveServicesToCache(sorted);
        return sorted;
      }
    }
  } catch (err) {
    console.warn('Backend service-cards API unavailable, using cached services:', err);
  }

  return getStoredServices();
}

/**
 * Create a new service card in backend and local cache
 */
export async function createServiceCard(
  cardData: Omit<ServiceCard, 'is_core'>
): Promise<ServiceCard> {
  const current = getStoredServices();

  const res = await fetch(`${API_BASE}/service-cards`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      title: cardData.title,
      slug: cardData.id,
      description: cardData.description,
      image: cardData.image,
      tag: cardData.tag,
      order_num: cardData.order_num ?? (current.length + 1),
      zero_cost: cardData.zero_cost ? 1 : 0,
      program_id: cardData.program_id ?? null,
    }),
  });

  if (!res.ok) {
    const errorJson = await res.json().catch(() => null);
    const msg =
      errorJson?.message ||
      (errorJson?.errors
        ? Object.values(errorJson.errors).flat().join(', ')
        : `Failed to create service card on server (HTTP ${res.status})`);
    throw new Error(msg);
  }

  const created = await res.json();
  const newCard: ServiceCard = {
    id: created.slug || cardData.id,
    title: created.title,
    description: created.description || '',
    image: created.image || cardData.image,
    tag: created.tag || cardData.tag,
    is_core: false,
    order_num: created.order_num ?? (cardData.order_num ?? (current.length + 1)),
    db_id: created.id,
    status: created.status || 'active',
    zero_cost: created.zero_cost !== undefined ? Boolean(created.zero_cost) : Boolean(cardData.zero_cost),
    program_id: created.program_id != null ? Number(created.program_id) : (cardData.program_id ?? null),
  };

  const updated = sortCards([...current.filter((c) => c.id !== newCard.id && (!newCard.db_id || c.db_id !== newCard.db_id)), newCard]);
  saveServicesToCache(updated);
  return newCard;
}

/**
 * Update an existing service card
 */
export async function updateServiceCard(
  idOrSlug: string,
  updates: Partial<ServiceCard>
): Promise<ServiceCard | null> {
  const current = getStoredServices();
  const index = current.findIndex((c) => c.id === idOrSlug || (c.db_id && String(c.db_id) === String(idOrSlug)));
  if (index === -1) return null;

  const target = current[index];
  const targetId = target.db_id || target.id;

  const res = await fetch(`${API_BASE}/service-cards/${targetId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      title: updates.title,
      description: updates.description,
      image: updates.image,
      tag: updates.tag,
      order_num: updates.order_num,
      zero_cost: updates.zero_cost !== undefined ? (updates.zero_cost ? 1 : 0) : (target.zero_cost ? 1 : 0),
      ...(updates.program_id != null ? { program_id: updates.program_id } : {}),
    }),
  });

  if (!res.ok) {
    const errorJson = await res.json().catch(() => null);
    const msg =
      errorJson?.message ||
      (errorJson?.errors
        ? Object.values(errorJson.errors).flat().join(', ')
        : `Failed to update service card on server (HTTP ${res.status})`);
    throw new Error(msg);
  }

  const updatedBackend = await res.json();
  const merged: ServiceCard = {
    ...target,
    title: updatedBackend.title ?? updates.title ?? target.title,
    description: updatedBackend.description ?? updates.description ?? target.description,
    image: updatedBackend.image ?? updates.image ?? target.image,
    tag: updatedBackend.tag ?? updates.tag ?? target.tag,
    order_num: typeof updatedBackend.order_num === 'number' ? updatedBackend.order_num : (updates.order_num ?? target.order_num),
    db_id: updatedBackend.id ?? target.db_id,
    id: updatedBackend.slug || target.id,
    zero_cost: updatedBackend.zero_cost !== undefined ? Boolean(updatedBackend.zero_cost) : (updates.zero_cost !== undefined ? Boolean(updates.zero_cost) : target.zero_cost),
    program_id: updatedBackend.program_id !== undefined
      ? (updatedBackend.program_id != null ? Number(updatedBackend.program_id) : null)
      : (updates.program_id ?? target.program_id ?? null),
  };

  current[index] = merged;
  const sorted = sortCards(current);
  saveServicesToCache(sorted);
  return merged;
}

/**
 * Bulk reorder service cards priority and sync with backend & local storage.
 * With a programId the list is that program's cards (core cards included): the order is
 * saved for that program, its own cards get new numbers and the shared core cards keep
 * theirs. Cards not in the list keep their place in the cache.
 */
export async function reorderServiceCards(
  newOrderList: ServiceCard[],
  programId?: number | string | null
): Promise<ServiceCard[]> {
  // Every card (core cards too) takes its rank in this list; a core card's rank is shared by all programs.
  const reordered: ServiceCard[] = newOrderList.map((card, idx) => ({ ...card, order_num: idx + 1 }));
  const reorderedById = new Map(reordered.map((card) => [card.id, card]));
  const others = getStoredServices().filter((card) => !reorderedById.has(card.id));
  const updatedList = sortCards([...others, ...reordered]);

  saveServicesToCache(updatedList);

  try {
    const payload = reordered.map((card, idx) => ({
      id: card.db_id || card.id,
      slug: card.id,
      order_num: idx + 1,
    }));

    const res = await fetch(`${API_BASE}/service-cards/reorder`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        orders: payload,
        ...(programId != null ? { program_id: Number(programId) } : {}),
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.cards) && data.cards.length > 0) {
        const backendFormatted: ServiceCard[] = data.cards.map(mapBackendCard);
        const sorted = sortCards(backendFormatted);
        saveServicesToCache(sorted);
        return sorted;
      }
    }
  } catch (err) {
    console.warn('Backend reorder service cards error, keeping local order:', err);
  }

  return updatedList;
}

/**
 * Delete a custom service card (Core cards 'customer' and 'document-download' are strictly protected)
 */
export async function deleteServiceCard(idOrSlug: string): Promise<boolean> {
  const current = getStoredServices();
  const target = current.find((c) => c.id === idOrSlug || (c.db_id && String(c.db_id) === String(idOrSlug)));

  if (!target) return false;

  // STRICT PROTECTION: Customer and Document Download cannot be deleted
  if (target.is_core || target.id === 'customer' || target.id === 'document-download') {
    throw new Error('Core system cards (Student and Document Download) cannot be deleted.');
  }

  const targetId = target.db_id || target.id;

  const res = await fetch(`${API_BASE}/service-cards/${targetId}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    const errorJson = await res.json().catch(() => null);
    const msg = errorJson?.message || `Failed to delete service card on server (HTTP ${res.status})`;
    throw new Error(msg);
  }

  const filtered = current.filter((c) => c.id !== target.id && (!target.db_id || c.db_id !== target.db_id));
  saveServicesToCache(filtered);
  return true;
}

/**
 * Subscribe to service card changes across browser tabs and components
 */
export function subscribeToServiceChanges(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleUpdate = () => callback();
  window.addEventListener('storage', handleUpdate);
  window.addEventListener('agency_services_updated', handleUpdate);

  return () => {
    window.removeEventListener('storage', handleUpdate);
    window.removeEventListener('agency_services_updated', handleUpdate);
  };
}

/**
 * Decide whether an uploaded document belongs to a service card.
 * A document tagged with a card id belongs only to that card; the title/name
 * fallbacks are used only for older documents saved without a card id.
 */
export function documentMatchesService(
  doc: { service_id?: string | null; service_name?: string | null },
  service: Pick<ServiceCard, 'id' | 'title'>,
  // Kept so existing callers do not change; matching no longer needs the other cards.
  _allServices: Pick<ServiceCard, 'id' | 'title'>[] = []
): boolean {
  const docSvcId = (doc.service_id || '').toLowerCase().trim();
  const docSvcName = (doc.service_name || '').toLowerCase().trim();
  const targetId = (service.id || '').toLowerCase().trim();
  const targetTitle = (service.title || '').toLowerCase().trim();

  if (!docSvcId && !docSvcName) return false;

  // A document tagged with a card id belongs only to that card. If that card was deleted the
  // document shows under no other card (it stays in the "All" lists), even when a title matches.
  if (docSvcId) {
    return docSvcId === targetId;
  }

  const compactTitle = (value: string) => value.replace(/[\s_-]+/g, '');

  return Boolean(
    (docSvcName && docSvcName === targetTitle) ||
      (docSvcId && docSvcId === targetTitle) ||
      (docSvcName && docSvcName === targetId) ||
      (docSvcId && compactTitle(docSvcId) === compactTitle(targetId)) ||
      (docSvcName && compactTitle(docSvcName) === compactTitle(targetTitle))
  );
}
