import { useEffect, useState } from 'react';
import { getCurrentUser } from '@/lib/auth';

/**
 * Employee panel access control.
 *
 * Every item in the employee sidebar has its own View / Add / Edit / Delete
 * permission. The map is stored on the employee as `module_permissions.panel`.
 */

export type PanelAction = 'view' | 'create' | 'edit' | 'delete';

export interface PanelAccess {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

export type EmployeePanelSectionKey =
  | 'add_customer'
  | 'programs'
  | 'sectors'
  | 'deposit'
  | 'cost'
  | 'refund'
  | 'documents'
  | 'agreement'
  | 'attendance';

export type EmployeePanelAccessMap = Record<EmployeePanelSectionKey, PanelAccess>;

export interface EmployeePanelSection {
  key: EmployeePanelSectionKey;
  label: string;
  description: string;
  href: string;
  /** Actions that exist on this page. Others are shown as "not available". */
  actions: PanelAction[];
}

export const PANEL_ACTION_LABELS: Record<PanelAction, string> = {
  view: 'View',
  create: 'Add',
  edit: 'Edit',
  delete: 'Delete',
};

export const EMPLOYEE_PANEL_SECTIONS: EmployeePanelSection[] = [
  {
    key: 'add_customer',
    label: 'Add Foreign Customer',
    description: 'Register new foreign customers',
    href: '/employee/customers/create',
    actions: ['view', 'create'],
  },
  {
    key: 'programs',
    label: 'Add Program',
    description: 'Create and manage programs',
    href: '/employee/programs',
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'sectors',
    label: 'Add Sector',
    description: 'Create and manage company sectors',
    href: '/employee/companies/sectors',
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'deposit',
    label: 'Customer Deposit',
    description: 'Record customer deposit amounts',
    href: '/employee/customers/deposit-amount',
    actions: ['view', 'create', 'edit'],
  },
  {
    key: 'cost',
    label: 'Customer Cost Amount',
    description: 'Record costs against customers',
    href: '/employee/customers/company-cost',
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'refund',
    label: 'Customer Refund Amount',
    description: 'Issue and manage customer refunds',
    href: '/employee/customers/refund-amount',
    actions: ['view', 'create', 'edit', 'delete'],
  },
  {
    key: 'documents',
    label: 'Upload Document',
    description: 'Upload and download customer documents',
    href: '/employee/customers/documents',
    actions: ['view', 'create'],
  },
  {
    key: 'agreement',
    label: 'Employee Agreement',
    description: 'Draft and update working agreements',
    href: '/employee/working-agreement',
    actions: ['view', 'create', 'edit'],
  },
  {
    key: 'attendance',
    label: 'Attendance Management',
    description: 'Own attendance, leave, holiday, resignation and wallet',
    href: '/employee/attendance',
    actions: ['view'],
  },
];

const NO_ACCESS: PanelAccess = { view: false, create: false, edit: false, delete: false };
const FULL_ACCESS: PanelAccess = { view: true, create: true, edit: true, delete: true };

/** Keep only the actions a section supports. */
function limitToSection(section: EmployeePanelSection, access: PanelAccess): PanelAccess {
  const result = { ...NO_ACCESS };
  section.actions.forEach((action) => {
    result[action] = Boolean(access[action]);
  });
  // Nothing can be done on a page that cannot be opened.
  if (!result.view) {
    return { ...NO_ACCESS };
  }
  return result;
}

export function buildPanelAccessPreset(preset: 'full' | 'standard' | 'view' | 'none'): EmployeePanelAccessMap {
  const map = {} as EmployeePanelAccessMap;
  EMPLOYEE_PANEL_SECTIONS.forEach((section) => {
    let access: PanelAccess;
    if (preset === 'full') access = FULL_ACCESS;
    else if (preset === 'standard') access = { view: true, create: true, edit: true, delete: false };
    else if (preset === 'view') access = { view: true, create: false, edit: false, delete: false };
    else access = NO_ACCESS;
    map[section.key] = limitToSection(section, access);
  });
  return map;
}

/** New employees start with the standard preset (no delete). */
export const DEFAULT_PANEL_ACCESS: EmployeePanelAccessMap = buildPanelAccessPreset('standard');

/**
 * Read the stored panel map. Employees saved before this map existed fall
 * back to their old customer permissions, so nobody loses access.
 */
export function normalizePanelAccess(modulePermissions: any): EmployeePanelAccessMap {
  const stored = modulePermissions?.panel;
  const legacy = modulePermissions?.customers || {};
  const map = {} as EmployeePanelAccessMap;

  EMPLOYEE_PANEL_SECTIONS.forEach((section) => {
    const raw = stored && typeof stored === 'object' ? stored[section.key] : undefined;
    if (raw && typeof raw === 'object') {
      map[section.key] = limitToSection(section, {
        view: Boolean(raw.view),
        create: Boolean(raw.create),
        edit: Boolean(raw.edit),
        delete: Boolean(raw.delete),
      });
      return;
    }

    const legacyView = legacy.view !== false;
    map[section.key] = limitToSection(section, {
      view: section.key === 'attendance' ? true : legacyView,
      create: legacy.create !== false,
      edit: legacy.edit !== false,
      delete: Boolean(legacy.delete),
    });
  });

  return map;
}

/**
 * Access for one section. Admin roles always have full access; only
 * employees are limited by the panel map.
 */
export function getEmployeePanelAccess(
  user: { role?: string; module_permissions?: any } | null | undefined,
  key: EmployeePanelSectionKey
): PanelAccess {
  if (!user) return { ...NO_ACCESS };
  if (user.role === 'SUPER_ADMIN' || user.role === 'Admin' || user.role === 'MasterAdmin') {
    return { ...FULL_ACCESS };
  }
  return normalizePanelAccess(user.module_permissions)[key];
}

/** Which section a URL inside /employee belongs to (null = always allowed). */
export function getPanelSectionForPath(pathname: string): EmployeePanelSectionKey | null {
  if (pathname.startsWith('/employee/customers/create')) return 'add_customer';
  if (pathname.startsWith('/employee/programs')) return 'programs';
  if (pathname.startsWith('/employee/companies/sectors')) return 'sectors';
  if (pathname.startsWith('/employee/customers/deposit-amount')) return 'deposit';
  if (pathname.startsWith('/employee/customers/company-cost')) return 'cost';
  if (pathname.startsWith('/employee/customers/refund-amount')) return 'refund';
  if (pathname.startsWith('/employee/customers/documents')) return 'documents';
  if (pathname.startsWith('/employee/working-agreement')) return 'agreement';
  if (pathname.startsWith('/employee/attendance') || pathname.startsWith('/employee/wallet')) return 'attendance';
  return null;
}

/** Action a URL needs beyond "view" (add pages need Add, edit pages need Edit). */
export function getPanelActionForPath(pathname: string): PanelAction {
  if (pathname.includes('/edit')) return 'edit';
  if (
    pathname.startsWith('/employee/customers/create') ||
    pathname.includes('/programs/create') ||
    pathname.includes('/documents/add')
  ) {
    return 'create';
  }
  return 'view';
}

/** True when the access map allows opening this URL. */
export function canOpenPanelPath(map: EmployeePanelAccessMap, pathname: string): boolean {
  const section = getPanelSectionForPath(pathname);
  if (!section) return true;
  const access = map[section];
  if (!access.view) return false;
  // Agreement form is used both to draft and to update.
  if (pathname.startsWith('/employee/working-agreement/new')) return access.create || access.edit;
  return access[getPanelActionForPath(pathname)];
}

/**
 * Access for a section inside a shared page. Pages outside /employee
 * (super admin, master admin) always get full access.
 */
export function useEmployeePanelAccess(key: EmployeePanelSectionKey, isEmployeePortal: boolean): PanelAccess {
  const [access, setAccess] = useState<PanelAccess>(
    isEmployeePortal ? { ...NO_ACCESS } : { ...FULL_ACCESS }
  );

  useEffect(() => {
    if (!isEmployeePortal) {
      setAccess({ ...FULL_ACCESS });
      return;
    }
    setAccess(getEmployeePanelAccess(getCurrentUser(), key));
  }, [isEmployeePortal, key]);

  return access;
}
