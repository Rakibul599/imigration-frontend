import type { CustomerCompanyCostRecord } from '@/lib/customerFinanceStorage';
import type { CustomerRecord } from '@/lib/customerStorage';
import type { ProgramRecord } from '@/lib/programStorage';
import type { ServiceCard } from '@/lib/serviceStorage';

/**
 * Work out which program a customer cost record belongs to.
 * Cost records carry no program of their own, so it is taken from, in order:
 *   1. the customer's program,
 *   2. the program of a document's service tag (service card),
 *   3. a cost category equal to a program name, or the start of exactly one program name
 *      (older records stored the program there).
 * Returns null when no program can be found.
 */
export function resolveCostProgram(
  record: CustomerCompanyCostRecord,
  customer: CustomerRecord | undefined,
  programs: ProgramRecord[],
  services: ServiceCard[]
): ProgramRecord | null {
  const byId = (id: unknown) =>
    id === null || id === undefined || id === '' ? undefined : programs.find((p) => String(p.id) === String(id));

  const fromCustomer =
    byId(customer?.program_id) ||
    (customer?.program_name
      ? programs.find((p) => p.name.trim().toLowerCase() === String(customer.program_name).trim().toLowerCase())
      : undefined);
  if (fromCustomer) return fromCustomer;

  for (const doc of record.documents || []) {
    const sid = String(doc.service_id || '').trim();
    if (!sid) continue;
    const card = services.find((s) => s.id === sid || String(s.db_id ?? '') === sid);
    const program = byId(card?.program_id);
    if (program) return program;
  }

  const category = String(record.expense_category || '').trim().toLowerCase();
  if (category) {
    const program = programs.find((p) => p.name.trim().toLowerCase() === category);
    if (program) return program;
    // Short form of a program name, e.g. "RTK 2.0" for "RTK 2.0 Malaysia 2022" (only when exactly one matches)
    if (category.length >= 3) {
      const starts = programs.filter((p) => p.name.trim().toLowerCase().startsWith(category));
      if (starts.length === 1) return starts[0];
    }
  }

  return null;
}
