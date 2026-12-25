'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  CheckSquare,
  CreditCard,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  FolderLock,
  Globe2,
  KeyRound,
  Lock,
  Mail,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  TrendingUp,
  Upload,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Company } from '@/lib/companies';
import { getStoredCompanies, fetchCompaniesFromBackend } from '@/lib/companyStorage';
import { ServiceCard, getStoredServices, fetchServiceCards } from '@/lib/serviceStorage';
import {
  MASTERADMIN_FOREIGN_CUSTOMER_CARDS,
  ForeignCustomerPermissionCard,
} from '@/lib/companyStatCards';
import { DynamicCardIcon } from '@/components/DynamicCardIcon';
import { getMasterAdminUser } from '@/lib/auth';
import EmployeePanelPermissionsCard from '@/components/EmployeePanelPermissionsCard';
import {
  DEFAULT_PANEL_ACCESS,
  EmployeePanelAccessMap,
  normalizePanelAccess,
} from '@/lib/employeePanelAccess';

export interface EmployeeDocument {
  name: string;
  issue_date?: string;
  expire_date?: string;
  url?: string;
  dataUrl?: string;
  size?: string;
  type?: string;
}

export interface ModuleAccessSettings {
  view: boolean;
  create?: boolean;
  edit?: boolean;
  delete?: boolean;
  statistics?: boolean;
  cards?: string[];
  [key: string]: any;
}

export interface EmployeeModulePermissions {
  companies: ModuleAccessSettings;
  customers: ModuleAccessSettings;
  services: ModuleAccessSettings;
  passwords: ModuleAccessSettings;
}

const DEFAULT_PERMISSIONS: EmployeeModulePermissions = {
  companies: { view: true, create: false, edit: true, delete: false, statistics: true, cards: ['*'] },
  customers: {
    view: true,
    create: true,
    edit: true,
    delete: false,
    dashboard: true,
    wallet: true,
    documents: true,
    total_customers: true,
    target_amount: true,
    deposit_amount: true,
    pending_amount: true,
    company_cost: true,
    refund_amount: true,
    statement: true,
    active_customers: true,
    inactive_customers: true,
    runaway_customers: true,
    blacklist_customers: true,
    future_customers: true,
  },
  services: { view: true, create: false, edit: false, delete: false },
  passwords: { view: false, create: false, edit: false, delete: false },
};

export const FOREIGN_CUSTOMER_SUBMODULES = [
  { key: 'dashboard', label: 'Foreign Customer Dashboard', description: 'Overview statistics and analytics dashboard access' },
  { key: 'wallet', label: 'Foreign Customer Wallet', description: 'Access foreign customer deposits, refund and target wallet' },
  { key: 'documents', label: 'Documents Upload', description: 'Upload, manage, view and replace foreign customer document dossiers' },
  { key: 'total_customers', label: 'Total Customer Card', description: 'Total foreign customer summary metric card' },
  { key: 'active_customers', label: 'Total Active Customers Card', description: 'Active customer metrics and card' },
  { key: 'inactive_customers', label: 'Total Inactive Customers Card', description: 'Inactive customer metrics and card' },
  { key: 'runaway_customers', label: 'Total Runaway Customers Card', description: 'Runaway / absconded customer card' },
  { key: 'blacklist_customers', label: 'Total Black List Records Card', description: 'Blacklisted customer metrics and card' },
  { key: 'future_customers', label: 'Total Future Candidates Card', description: 'Future / prospective customer card' },
  { key: 'target_amount', label: 'Total Target Amount Card & Ledger', description: 'Expected target amount metrics and card' },
  { key: 'deposit_amount', label: 'Total Deposit Amount Card & Ledger', description: 'Deposit metrics, collection ledger and card' },
  { key: 'pending_amount', label: 'Total Pending Amount Card & Ledger', description: 'Pending receivables, dues and card' },
  { key: 'company_cost', label: 'Total Company Cost Card & Ledger', description: 'Internal customer expenses, costs and card' },
  { key: 'refund_amount', label: 'Total Refund Amount Card & Ledger', description: 'Customer refund transactions and card' },
  { key: 'statement', label: 'Financial Statement Ledger', description: 'Complete financial statement ledger' },
];

interface MasterAdminItem {
  id: number;
  name: string;
  username: string;
  email: string;
}

interface EmployeeFormFullPageProps {
  editId?: string;
  backUrl?: string;
}

export default function EmployeeFormFullPage({
  editId,
  backUrl = '/superadmin/employees',
}: EmployeeFormFullPageProps) {
  const router = useRouter();
  const apiBase = process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api';

  const [isLoading, setIsLoading] = useState(Boolean(editId));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [masterAdminId, setMasterAdminId] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');

  // Assigned companies
  const [assignedCompanies, setAssignedCompanies] = useState<string[]>([]);
  const [companySearch, setCompanySearch] = useState('');
  const [companiesList, setCompaniesList] = useState<Company[]>([]);

  // Assigned service cards
  const [assignedServiceCards, setAssignedServiceCards] = useState<string[]>(['*']);
  const [serviceCardsList, setServiceCardsList] = useState<ServiceCard[]>([]);
  const [serviceCardSearch, setServiceCardSearch] = useState('');

  // Master admins list
  const [masterAdmins, setMasterAdmins] = useState<MasterAdminItem[]>([]);

  // Module permissions
  const [permissions, setPermissions] = useState<EmployeeModulePermissions>(DEFAULT_PERMISSIONS);
  // Employee panel sidebar access (View / Add / Edit / Delete per page)
  const [panelAccess, setPanelAccess] = useState<EmployeePanelAccessMap>(DEFAULT_PANEL_ACCESS);

  // Foreign Customer stat cards list for granular company card clearances
  const [companyStatCardsList, setCompanyStatCardsList] = useState<ForeignCustomerPermissionCard[]>(
    MASTERADMIN_FOREIGN_CUSTOMER_CARDS
  );

  // Employee documents state
  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);

  // Master Admin user identification
  const masterUser = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return getMasterAdminUser();
  }, []);

  const isMasterAdminActor = Boolean(
    masterUser && (backUrl.includes('masteradmin') || masterUser.role === 'MasterAdmin')
  );

  // Load companies, service cards, stat cards & master admins
  useEffect(() => {
    setCompaniesList(getStoredCompanies());
    fetchCompaniesFromBackend()
      .then((comps) => setCompaniesList(comps))
      .catch(() => { });

    setServiceCardsList(getStoredServices());
    fetchServiceCards()
      .then((cards) => {
        if (cards && cards.length > 0) setServiceCardsList(cards);
      })
      .catch(() => { });

    fetch(`${apiBase}/master-admins`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setMasterAdmins(data);
        }
      })
      .catch(() => { });
  }, [apiBase]);

  // Load employee for editing or generate random code for create
  useEffect(() => {
    if (editId) {
      setIsLoading(true);
      fetch(`${apiBase}/employees/${editId}`)
        .then((r) => r.json())
        .then((emp) => {
          if (emp && emp.id) {
            setName(emp.name || '');
            setEmployeeCode(emp.employee_code || '');
            setEmail(emp.email || '');
            setPassword(emp.plain_password || '');
            setMasterAdminId(emp.master_admin_id ? String(emp.master_admin_id) : '');
            setStatus(emp.status || 'active');
            setAssignedCompanies(Array.isArray(emp.assigned_companies) ? emp.assigned_companies : []);

            if (Array.isArray(emp.assigned_service_cards)) {
              setAssignedServiceCards(emp.assigned_service_cards);
            } else {
              setAssignedServiceCards(['*']);
            }

            if (Array.isArray(emp.documents)) {
              setDocuments(emp.documents);
            }

            setPanelAccess(normalizePanelAccess(emp.module_permissions));

            if (emp.module_permissions && typeof emp.module_permissions === 'object') {
              const compPerm = emp.module_permissions.companies || {};
              setPermissions({
                companies: {
                  ...DEFAULT_PERMISSIONS.companies,
                  ...compPerm,
                  statistics: compPerm.statistics !== undefined ? Boolean(compPerm.statistics) : true,
                  cards: Array.isArray(compPerm.cards)
                    ? compPerm.cards
                    : (Array.isArray(emp.assigned_company_cards) ? emp.assigned_company_cards : ['*']),
                },
                customers: { ...DEFAULT_PERMISSIONS.customers, ...(emp.module_permissions.customers || {}) },
                services: { ...DEFAULT_PERMISSIONS.services, ...(emp.module_permissions.services || {}) },
                passwords: { ...DEFAULT_PERMISSIONS.passwords, ...(emp.module_permissions.passwords || {}) },
              });
            }
          } else {
            setFeedback({ type: 'error', message: 'Employee profile not found.' });
          }
        })
        .catch((err) => {
          setFeedback({ type: 'error', message: 'Failed to load employee profile.' });
        })
        .finally(() => setIsLoading(false));
    } else {
      setEmployeeCode(`EMP-${Math.floor(1000 + Math.random() * 9000)}`);
      setPassword('password123');
      setAssignedServiceCards(['*']);
      if (isMasterAdminActor && masterUser) {
        setMasterAdminId(String(masterUser.id));
      }
    }
  }, [editId, apiBase, isMasterAdminActor, masterUser]);

  // Generate random password
  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let res = '';
    for (let i = 0; i < 10; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(res);
  };

  // Toggle company assignment
  const handleToggleCompany = (companyId: string) => {
    setAssignedCompanies((prev) =>
      prev.includes(companyId) ? prev.filter((id) => id !== companyId) : [...prev, companyId]
    );
  };

  // Filter companies available to this actor (scoped if Master Admin)
  const availableCompanies = useMemo(() => {
    if (!isMasterAdminActor || !masterUser) return companiesList;
    const assigned = Array.isArray(masterUser.assigned_companies) ? masterUser.assigned_companies : [];
    if (assigned.includes('*') || assigned.length === 0) return companiesList;
    return companiesList.filter((c) => {
      const cleanCompId = (c.id || '').trim().toLowerCase();
      const cleanCompName = (c.name || '').trim().toLowerCase();
      const cleanCompRoc = (c.roc || '').trim().toLowerCase();
      const cleanDbId = String(c.db_id || '');
      const cleanCompNormalized = cleanCompName.replace(/[^a-z0-9]/g, '');

      return assigned.some((raw) => {
        const id = (raw || '').trim().toLowerCase();
        if (!id) return false;
        const idNormalized = id.replace(/[^a-z0-9]/g, '');
        return (
          id === cleanCompId ||
          id === cleanCompName ||
          (cleanCompRoc && id === cleanCompRoc) ||
          (cleanDbId && id === cleanDbId) ||
          (idNormalized && cleanCompNormalized && idNormalized === cleanCompNormalized)
        );
      });
    });
  }, [companiesList, isMasterAdminActor, masterUser]);

  const handleSelectAllCompanies = () => {
    setAssignedCompanies(availableCompanies.map((c) => c.id));
  };

  const handleClearAllCompanies = () => {
    setAssignedCompanies([]);
  };

  // Toggle service card assignment
  const isAllServicesSelected =
    assignedServiceCards.includes('*') ||
    (serviceCardsList.length > 0 &&
      serviceCardsList.every((s) => assignedServiceCards.includes(s.id)));

  const handleToggleAllServices = () => {
    if (isAllServicesSelected) {
      setAssignedServiceCards([]);
    } else {
      setAssignedServiceCards(['*']);
    }
  };

  const handleToggleServiceCard = (cardId: string) => {
    if (assignedServiceCards.includes('*')) {
      const allIds = serviceCardsList.map((s) => s.id);
      setAssignedServiceCards(allIds.filter((id) => id !== cardId));
      return;
    }

    setAssignedServiceCards((prev) => {
      const exists = prev.includes(cardId);
      if (exists) {
        return prev.filter((id) => id !== cardId);
      } else {
        const next = [...prev, cardId];
        if (serviceCardsList.length > 0 && next.length >= serviceCardsList.length) {
          return ['*'];
        }
        return next;
      }
    });
  };

  const handleSelectAllServices = () => {
    setAssignedServiceCards(['*']);
  };

  const handleClearAllServices = () => {
    setAssignedServiceCards([]);
  };

  const isCardChecked = (cardId: string) => {
    return assignedServiceCards.includes('*') || assignedServiceCards.includes(cardId);
  };

  // Company Stat Cards (Treasury Cards) selection for Companies Management
  const assignedCompanyCards = permissions.companies.cards || ['*'];

  const isAllCompanyCardsSelected =
    assignedCompanyCards.includes('*') ||
    (companyStatCardsList.length > 0 &&
      companyStatCardsList.every((c) => assignedCompanyCards.includes(String(c.id))));

  const handleToggleAllCompanyCards = () => {
    setPermissions((prev) => ({
      ...prev,
      companies: {
        ...prev.companies,
        cards: isAllCompanyCardsSelected ? [] : ['*'],
      },
    }));
  };

  const handleToggleCompanyCard = (cardId: string | number, cardKey?: string) => {
    const cardIdStr = String(cardId);
    setPermissions((prev) => {
      const currentCards = prev.companies.cards || ['*'];
      let nextCards: string[];
      if (currentCards.includes('*')) {
        const allIds = companyStatCardsList.map((c) => String(c.id));
        nextCards = allIds.filter((id) => id !== cardIdStr && (!cardKey || id !== cardKey));
      } else {
        const isChecked = currentCards.includes(cardIdStr) || (Boolean(cardKey) && currentCards.includes(cardKey!));
        if (isChecked) {
          nextCards = currentCards.filter((id) => id !== cardIdStr && (!cardKey || id !== cardKey));
        } else {
          nextCards = [...currentCards, cardIdStr];
          if (companyStatCardsList.length > 0 && nextCards.length >= companyStatCardsList.length) {
            nextCards = ['*'];
          }
        }
      }

      const isNowChecked = nextCards.includes('*') || nextCards.includes(cardIdStr) || (Boolean(cardKey) && nextCards.includes(cardKey!));
      const nextCust: ModuleAccessSettings = {
        ...prev.customers,
        cards: nextCards,
        [cardIdStr]: isNowChecked,
      };
      if (cardKey) nextCust[cardKey] = isNowChecked;

      return {
        ...prev,
        companies: {
          ...prev.companies,
          cards: nextCards,
        },
        customers: nextCust,
      };
    });
  };

  const handleSelectAllCompanyCards = () => {
    setPermissions((prev) => {
      const nextCust: ModuleAccessSettings = { ...prev.customers, cards: ['*'] };
      companyStatCardsList.forEach((c) => {
        nextCust[c.id] = true;
        if (c.card_key) nextCust[c.card_key] = true;
      });
      return {
        ...prev,
        companies: {
          ...prev.companies,
          cards: ['*'],
        },
        customers: nextCust,
      };
    });
  };

  const handleClearAllCompanyCards = () => {
    setPermissions((prev) => {
      const nextCust: ModuleAccessSettings = { ...prev.customers, cards: [] };
      companyStatCardsList.forEach((c) => {
        nextCust[c.id] = false;
        if (c.card_key) nextCust[c.card_key] = false;
      });
      return {
        ...prev,
        companies: {
          ...prev.companies,
          cards: [],
        },
        customers: nextCust,
      };
    });
  };

  const isCompanyCardChecked = (cardId: string | number, cardKey?: string) => {
    const currentCards = permissions.companies.cards || ['*'];
    if (currentCards.includes('*')) return true;
    const cardIdStr = String(cardId);
    return currentCards.includes(cardIdStr) || (Boolean(cardKey) && currentCards.includes(cardKey!));
  };

  const handleToggleCompanyStatistics = (checked?: boolean) => {
    setPermissions((prev) => {
      const currentVal = prev.companies.statistics !== false;
      const nextVal = typeof checked === 'boolean' ? checked : !currentVal;
      return {
        ...prev,
        companies: {
          ...prev.companies,
          statistics: nextVal,
        },
      };
    });
  };

  // Toggle module permission
  const handlePermissionChange = (
    moduleKey: keyof EmployeeModulePermissions,
    action: keyof ModuleAccessSettings,
    checked: boolean
  ) => {
    setPermissions((prev) => {
      const current = prev[moduleKey] || { view: false };
      return {
        ...prev,
        [moduleKey]: {
          ...current,
          [action]: checked,
          // If view is unchecked, all actions in this module should be turned off
          ...(action === 'view' && !checked ? { create: false, edit: false, delete: false } : {}),
          // If create, edit, or delete is checked, view MUST be checked
          ...(action !== 'view' && checked ? { view: true } : {}),
        },
      };
    });
  };

  // Permission Presets
  const applyPreset = (preset: 'full' | 'readonly' | 'standard') => {
    if (preset === 'full') {
      setPermissions((prev) => ({
        companies: {
          view: true,
          create: true,
          edit: true,
          delete: true,
          statistics: prev.companies.statistics !== undefined ? prev.companies.statistics : true,
          cards: prev.companies.cards || ['*'],
        },
        customers: {
          view: true,
          create: true,
          edit: true,
          delete: true,
          dashboard: true,
          wallet: true,
          documents: true,
          total_customers: true,
          target_amount: true,
          deposit_amount: true,
          pending_amount: true,
          company_cost: true,
          refund_amount: true,
          statement: true,
          active_customers: true,
          inactive_customers: true,
          runaway_customers: true,
          blacklist_customers: true,
          future_customers: true,
        },
        services: { view: true, create: true, edit: true, delete: true },
        passwords: { view: true, create: false, edit: true, delete: false },
      }));
    } else if (preset === 'readonly') {
      setPermissions((prev) => ({
        companies: {
          view: true,
          create: false,
          edit: false,
          delete: false,
          statistics: prev.companies.statistics !== undefined ? prev.companies.statistics : true,
          cards: prev.companies.cards || ['*'],
        },
        customers: {
          view: true,
          create: false,
          edit: false,
          delete: false,
          dashboard: true,
          wallet: true,
          documents: true,
          total_customers: true,
          target_amount: true,
          deposit_amount: true,
          pending_amount: true,
          company_cost: true,
          refund_amount: true,
          statement: true,
          active_customers: true,
          inactive_customers: true,
          runaway_customers: true,
          blacklist_customers: true,
          future_customers: true,
        },
        services: { view: true, create: false, edit: false, delete: false },
        passwords: { view: false, create: false, edit: false, delete: false },
      }));
    } else {
      // Standard operator
      setPermissions((prev) => ({
        companies: {
          view: true,
          create: false,
          edit: true,
          delete: false,
          statistics: prev.companies.statistics !== undefined ? prev.companies.statistics : true,
          cards: prev.companies.cards || ['*'],
        },
        customers: {
          view: true,
          create: true,
          edit: true,
          delete: false,
          dashboard: true,
          wallet: true,
          documents: true,
          total_customers: true,
          target_amount: true,
          deposit_amount: true,
          pending_amount: true,
          company_cost: true,
          refund_amount: true,
          statement: true,
          active_customers: true,
          inactive_customers: true,
          runaway_customers: true,
          blacklist_customers: true,
          future_customers: true,
        },
        services: { view: true, create: false, edit: false, delete: false },
        passwords: { view: false, create: false, edit: false, delete: false },
      }));
    }
  };

  // File Upload Helper
  const readFileAsDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  // Add Document row to employee multiple documents list
  const handleAddDocumentRow = () => {
    setDocuments((prev) => [
      ...prev,
      {
        name: '',
        issue_date: '',
        expire_date: '',
        url: '',
        dataUrl: '',
        size: '',
        type: 'application/pdf',
      },
    ]);
  };

  const handleDocumentFieldChange = (
    index: number,
    field: keyof EmployeeDocument,
    value: string
  ) => {
    setDocuments((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleDocumentFileChange = async (index: number, file: File) => {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const sizeStr = file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.round(file.size / 1024)} KB`;

      setDocuments((prev) => {
        const copy = [...prev];
        copy[index] = {
          ...copy[index],
          url: dataUrl,
          dataUrl,
          size: sizeStr,
          type: file.type || 'application/pdf',
          name: copy[index].name || file.name,
        };
        return copy;
      });
    } catch {
      setFeedback({ type: 'error', message: 'Failed to read document attachment.' });
    }
  };

  const handleRemoveDocumentRow = (index: number) => {
    setDocuments((prev) => prev.filter((_, i) => i !== index));
  };

  // Submit form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setFeedback({ type: 'error', message: 'Employee Full Name is required.' });
      return;
    }
    if (!employeeCode.trim()) {
      setFeedback({ type: 'error', message: 'Employee Code is required.' });
      return;
    }
    if (!email.trim()) {
      setFeedback({ type: 'error', message: 'Employee Email is required.' });
      return;
    }
    if (!editId && !password.trim()) {
      setFeedback({ type: 'error', message: 'Password is required for new employees.' });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    const selectedMaster = masterAdmins.find((m) => String(m.id) === masterAdminId || m.username === masterAdminId);

    const supervisorId = isMasterAdminActor && masterUser
      ? String(masterUser.id)
      : (masterAdminId || null);

    const supervisorName = isMasterAdminActor && masterUser
      ? `${masterUser.name} (${masterUser.username})`
      : (selectedMaster ? `${selectedMaster.name} (${selectedMaster.username})` : null);

    const payload = {
      name: name.trim(),
      employee_code: employeeCode.trim(),
      email: email.trim().toLowerCase(),
      password: password || undefined,
      role: 'Employee', // strictly Employee
      master_admin_id: supervisorId,
      master_admin_name: supervisorName,
      assigned_companies: assignedCompanies,
      assigned_service_cards: assignedServiceCards,
      assigned_company_cards: permissions.companies.cards || ['*'],
      assigned_customer_cards: permissions.companies.cards || ['*'],
      can_create: Boolean(permissions.customers.create),
      can_edit: Boolean(permissions.customers.edit),
      can_delete: Boolean(permissions.customers.delete),
      module_permissions: {
        ...permissions,
        companies: {
          ...permissions.companies,
          statistics: permissions.companies.statistics !== false,
          cards: Array.isArray(permissions.companies.cards) ? permissions.companies.cards : ['*'],
        },
        customers: {
          ...permissions.customers,
          cards: Array.isArray(permissions.companies.cards) ? permissions.companies.cards : ['*'],
        },
        panel: panelAccess,
      },
      status,
      documents: documents.map((doc) => ({
        ...doc,
        issue_date: doc.issue_date && doc.issue_date.trim() ? doc.issue_date.trim() : null,
        expire_date: doc.expire_date && doc.expire_date.trim() ? doc.expire_date.trim() : null,
      })),
    };

    try {
      const url = editId ? `${apiBase}/employees/${editId}` : `${apiBase}/employees`;
      const method = editId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok) {
        setFeedback({
          type: 'success',
          message: editId
            ? `Employee "${name}" profile updated successfully!`
            : `New Employee "${name}" registered successfully!`,
        });
        setTimeout(() => {
          router.push(backUrl);
        }, 1000);
      } else {
        const errorMsg = data.message || (data.errors ? Object.values(data.errors).flat().join(', ') : 'Failed to save employee profile.');
        setFeedback({ type: 'error', message: errorMsg });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Network error occurred while saving employee.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredCompanies = useMemo(() => {
    const q = companySearch.toLowerCase().trim();
    if (!q) return availableCompanies;
    return availableCompanies.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.roc && c.roc.toLowerCase().includes(q)) ||
        (c.sector && c.sector.toLowerCase().includes(q))
    );
  }, [availableCompanies, companySearch]);

  if (isLoading) {
    return (
      <div className="p-8 max-w-[1140px] mx-auto flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="w-8 h-8 border-3 border-[#0b4da2] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-semibold">Loading employee profile...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 max-w-[1140px] mx-auto w-full space-y-6">
      {/* Top Header / Breadcrumb Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
            <Link
              href={isMasterAdminActor ? '/masteradmin' : '/superadmin'}
              className="hover:text-blue-600 transition-colors"
            >
              {isMasterAdminActor ? 'Master Admin' : 'Super Admin'}
            </Link>
            <span>•</span>
            <Link href={backUrl} className="hover:text-blue-600 transition-colors">
              Staff &amp; Workforce
            </Link>
            <span>•</span>
            <span className="text-[#0b4da2]">{editId ? 'Edit Profile' : 'New Employee'}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5 m-0">
            <Users className="text-[#0b4da2]" size={28} />
            <span>{editId ? `Edit Employee: ${employeeCode}` : 'Register New Employee'}</span>
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href={backUrl}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-xs no-underline"
          >
            <ArrowLeft size={14} />
            <span>Back to Employees</span>
          </Link>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b4da2] hover:bg-[#083a7c] text-white text-xs font-bold transition-all shadow-sm cursor-pointer disabled:opacity-50"
          >
            <Save size={15} />
            <span>{isSubmitting ? 'Saving...' : editId ? 'Update Employee' : 'Create Employee'}</span>
          </button>
        </div>
      </div>

      {/* Global Toast Feedback */}
      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between gap-3 text-xs font-medium border ${feedback.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
            : 'bg-red-50 text-red-800 border-red-200'
            }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            ) : (
              <ShieldAlert size={16} className="text-red-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* CARD 1: Identity & Credentials */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-xs space-y-6">
          <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0b4da2] flex items-center justify-center shadow-2xs">
                <User size={18} />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 m-0 uppercase tracking-wider">
                Employee Identity &amp; System Credentials
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Role:</span>
              <span className="text-xs font-black bg-blue-100 text-[#0b4da2] px-3 py-1 rounded-full uppercase tracking-wider border border-blue-200 shadow-2xs">
                Employee
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
            {/* Full Name */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50/70 border border-slate-300 focus:bg-white focus:border-[#0b4da2] focus:ring-2 focus:ring-blue-100 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 font-medium outline-none transition-all"
              />
            </div>

            {/* Employee Code */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Employee Code (User ID) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value)}
                className="w-full bg-slate-50/70 border border-slate-300 focus:bg-white focus:border-[#0b4da2] focus:ring-2 focus:ring-blue-100 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 font-mono font-bold outline-none transition-all"
              />
            </div>

            {/* Email Address */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Official Email <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-50/70 border border-slate-300 focus:bg-white focus:border-[#0b4da2] focus:ring-2 focus:ring-blue-100 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 font-medium outline-none transition-all"
              />
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  {editId ? 'Password (Leave blank to keep)' : 'Password'} {!editId && <span className="text-rose-500">*</span>}
                </label>
                <button
                  type="button"
                  onClick={generatePassword}
                  className="text-[10px] text-blue-600 hover:text-blue-800 font-bold cursor-pointer border-0 bg-transparent flex items-center gap-1 hover:underline"
                >
                  <RotateCcw size={10} /> Generate
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required={!editId}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50/70 border border-slate-300 focus:bg-white focus:border-[#0b4da2] focus:ring-2 focus:ring-blue-100 rounded-xl pl-3.5 pr-10 py-2.5 text-xs sm:text-sm text-slate-900 font-mono outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded cursor-pointer bg-transparent border-0"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {/* Account Status */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Account Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
                className="w-full bg-slate-50/70 border border-slate-300 focus:bg-white focus:border-[#0b4da2] focus:ring-2 focus:ring-blue-100 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 font-medium outline-none cursor-pointer transition-all"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </div>

        {/* CARD 2: Assigned Employer Companies */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-2xs">
                <Building2 size={18} />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 m-0 uppercase tracking-wider">
                Assigned Employer Clearances
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAllCompanies}
                className="text-[11px] font-bold text-[#0b4da2] hover:bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 transition-colors cursor-pointer"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={handleClearAllCompanies}
                className="text-[11px] font-bold text-slate-500 hover:bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>

          {/* Search box for companies */}
          <div className="relative max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={companySearch}
              onChange={(e) => setCompanySearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#0b4da2] rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 outline-none transition-all"
            />
          </div>

          {/* Companies Checkbox Grid in Scrollable Container */}
          <div className="border border-slate-200 rounded-2xl bg-slate-50/50 p-3 sm:p-4 max-h-[360px] overflow-y-auto shadow-inner">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredCompanies.map((c) => {
                const isChecked = assignedCompanies.includes(c.id);
                return (
                  <div
                    key={c.id}
                    onClick={() => handleToggleCompany(c.id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none ${isChecked
                      ? 'border-[#0b4da2] bg-blue-50/70 shadow-xs ring-1 ring-blue-200'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${isChecked ? 'bg-[#0b4da2] text-white' : 'border border-slate-300 bg-white'
                        }`}
                    >
                      {isChecked && <Check size={12} strokeWidth={3} />}
                    </div>

                    <div className="w-8 h-8 rounded-lg bg-slate-50 p-1 flex items-center justify-center shrink-0 border border-slate-100">
                      <img src={c.logo} alt="" className="max-h-full max-w-full object-contain" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 truncate">{c.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono truncate">{c.roc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            {filteredCompanies.length === 0 && (
              <div className="text-center py-8 text-xs text-slate-400 italic">
                No matching employer companies found for &quot;{companySearch}&quot;.
              </div>
            )}
          </div>

          <div className="text-xs text-slate-500 pt-1">
            <strong>{assignedCompanies.length}</strong> of {availableCompanies.length} companies selected.
          </div>
        </div>

        {/* CARD 3: Service Cards Access & Clearances (NEW) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shadow-2xs">
                <Sparkles size={18} />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 m-0 uppercase tracking-wider">
                Service Cards Access &amp; Clearances
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAllServices}
                className="text-[11px] font-bold text-[#0b4da2] hover:bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 transition-colors cursor-pointer"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={handleClearAllServices}
                className="text-[11px] font-bold text-slate-500 hover:bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 transition-colors cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>

          {/* Quick Select All Toggle Banner */}
          <div
            onClick={handleToggleAllServices}
            className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer select-none transition-all ${isAllServicesSelected
              ? 'bg-amber-50/70 border-amber-300 text-amber-950 shadow-2xs'
              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/70'
              }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-4 h-4 rounded flex items-center justify-center transition-colors ${isAllServicesSelected ? 'bg-amber-600 text-white' : 'border border-slate-300 bg-white'
                  }`}
              >
                {isAllServicesSelected && <Check size={10} strokeWidth={3} />}
              </div>
              <div className="text-xs font-bold">Grant All Service Cards Clearance (Full Access)</div>
            </div>

            <span
              className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${isAllServicesSelected ? 'bg-amber-200 text-amber-900 border border-amber-300' : 'bg-slate-200 text-slate-600'
                }`}
            >
              {isAllServicesSelected ? 'Full Clearance Active' : 'Custom Selection'}
            </span>
          </div>

          {/* Service Cards Checkbox Grid in Scrollable Container */}
          <div className="border border-slate-200 rounded-2xl bg-slate-50/50 p-3 sm:p-4 max-h-[360px] overflow-y-auto shadow-inner">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {serviceCardsList.map((card) => {
                const checked = isCardChecked(card.id);
                const cleanTag = (card.tag || '').trim();
                const isShortTag = cleanTag.length > 0 && cleanTag.length <= 12;
                const badgeTag = isShortTag ? cleanTag : null;
                const subtitleText = (card.description || '').trim() || (!isShortTag ? cleanTag : '');

                return (
                  <div
                    key={card.id}
                    onClick={() => handleToggleServiceCard(card.id)}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border transition-all cursor-pointer select-none overflow-hidden min-w-0 ${checked
                      ? 'border-[#0b4da2] bg-blue-50/70 shadow-2xs ring-1 ring-blue-200'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                  >
                    <div
                      className={`w-4 h-4 rounded flex items-center justify-center shrink-0 mt-0.5 transition-colors ${checked ? 'bg-[#0b4da2] text-white' : 'border border-slate-300 bg-white'
                        }`}
                    >
                      {checked && <Check size={10} strokeWidth={3} />}
                    </div>

                    <div className="w-8 h-8 rounded-lg bg-white p-1 flex items-center justify-center shrink-0 border border-slate-200 shadow-2xs">
                      <img src={card.image} alt="" className="max-h-full max-w-full object-contain" />
                    </div>

                    <div className="min-w-0 flex-1 overflow-hidden">
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate min-w-0 flex-1" title={card.title}>
                          {card.title}
                        </div>
                        {badgeTag && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase shrink-0 max-w-[60px] truncate">
                            {badgeTag}
                          </span>
                        )}
                      </div>
                      {subtitleText ? (
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={subtitleText}>
                          {subtitleText}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
            {serviceCardsList.length === 0 && (
              <div className="text-center py-8 text-xs text-slate-400 italic">
                No service cards available.
              </div>
            )}
          </div>

          <div className="text-xs text-slate-500 pt-1">
            <strong>
              {assignedServiceCards.includes('*') ? serviceCardsList.length : assignedServiceCards.length}
            </strong>{' '}
            of {serviceCardsList.length} service cards selected.
          </div>
        </div>

        {/* Employee panel sidebar access */}
        <EmployeePanelPermissionsCard value={panelAccess} onChange={setPanelAccess} />

        {/* CARD 4: Services portal & company permissions */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center shadow-2xs">
                <ShieldCheck size={18} />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 m-0 uppercase tracking-wider">
                Services Portal &amp; Company Access
              </h3>
            </div>

            {/* Quick Preset Buttons */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-slate-400 mr-1">Presets:</span>
              <button
                type="button"
                onClick={() => applyPreset('full')}
                className="text-[11px] font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 px-2.5 py-1 rounded-lg border border-purple-200 transition-colors"
              >
                Full Control
              </button>
              <button
                type="button"
                onClick={() => applyPreset('standard')}
                className="text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-200 transition-colors"
              >
                Standard Operator
              </button>
              <button
                type="button"
                onClick={() => applyPreset('readonly')}
                className="text-[11px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg border border-slate-200 transition-colors"
              >
                View Only
              </button>
            </div>
          </div>

          {/* Granular Permission Matrix Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-white z-10">
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-50/80">
                  <th className="py-2.5 px-3">Sidebar Module</th>
                  <th className="py-2.5 px-3 text-center">View Access</th>
                  <th className="py-2.5 px-3 text-center">Create / Add</th>
                  <th className="py-2.5 px-3 text-center">Edit / Update</th>
                  <th className="py-2.5 px-3 text-center">Delete Access</th>
                  <th className="py-2.5 px-3 text-right">Access Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {/* 1. Companies Management */}
                <tr className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#0b4da2] flex items-center justify-center shrink-0">
                        <Building2 size={14} />
                      </div>
                      <div className="font-bold text-slate-900">Companies Management</div>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={permissions.companies.view}
                        onChange={(e) => handlePermissionChange('companies', 'view', e.target.checked)}
                        className="w-4 h-4 text-[#0b4da2] rounded cursor-pointer"
                      />
                      <span className="text-[11px] font-bold text-slate-700">View</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-center text-slate-300 font-mono">—</td>
                  <td className="py-3.5 px-3 text-center">
                    <label className={`inline-flex items-center gap-1.5 cursor-pointer select-none ${!permissions.companies.view ? 'opacity-40 cursor-not-allowed' : ''}`}>
                      <input
                        type="checkbox"
                        disabled={!permissions.companies.view}
                        checked={permissions.companies.edit ?? false}
                        onChange={(e) => handlePermissionChange('companies', 'edit', e.target.checked)}
                        className="w-4 h-4 text-[#0b4da2] rounded cursor-pointer disabled:opacity-40"
                      />
                      <span className="text-[11px] font-bold text-slate-700">Edit</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <label className={`inline-flex items-center gap-1.5 cursor-pointer select-none ${!permissions.companies.view ? 'opacity-40 cursor-not-allowed' : ''}`}>
                      <input
                        type="checkbox"
                        disabled={!permissions.companies.view}
                        checked={permissions.companies.delete ?? false}
                        onChange={(e) => handlePermissionChange('companies', 'delete', e.target.checked)}
                        className="w-4 h-4 text-red-600 rounded cursor-pointer disabled:opacity-40"
                      />
                      <span className="text-[11px] font-bold text-red-600">Delete</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-right">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${permissions.companies.view
                        ? permissions.companies.delete
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : permissions.companies.edit
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-400'
                        }`}
                    >
                      {permissions.companies.view
                        ? permissions.companies.delete
                          ? 'Full Control'
                          : permissions.companies.edit
                            ? 'View + Edit'
                            : 'View Only'
                        : 'No Access'}
                    </span>
                  </td>
                </tr>

                {/* Granular Settings for Companies Management (Statistics & Cards) */}
                {permissions.companies.view && (
                  <tr className="bg-slate-50/80 border-b border-blue-100">
                    <td colSpan={6} className="p-3.5 sm:p-4">
                      <div className="bg-white rounded-xl border border-blue-200 p-4 shadow-2xs space-y-4">
                        <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                          <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                          <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 m-0">
                            Granular Company Permissions (Card Access &amp; Statistics Access)
                          </h4>
                        </div>

                        {/* 1. Statistics Graph Toggle */}
                        <div
                          onClick={() => handleToggleCompanyStatistics()}
                          className="flex items-center justify-between gap-4 p-3 rounded-xl bg-slate-50 hover:bg-blue-50/50 border border-slate-200 hover:border-blue-200 transition-all cursor-pointer select-none"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                              <TrendingUp size={16} />
                            </div>
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                              Company Order &amp; Metric Statistics Analytics Graph
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase transition-colors ${permissions.companies.statistics !== false
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : 'bg-slate-200 text-slate-600 border border-slate-300'
                                  }`}
                              >
                                {permissions.companies.statistics !== false ? 'Enabled (ON)' : 'Hidden (OFF)'}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={permissions.companies.statistics !== false}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleCompanyStatistics();
                            }}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${permissions.companies.statistics !== false ? 'bg-[#0b4da2]' : 'bg-slate-300'
                              }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${permissions.companies.statistics !== false ? 'translate-x-5' : 'translate-x-0'
                                }`}
                            />
                          </button>
                        </div>

                        {/* 2. Treasury Cards Access */}
                        <div className="space-y-2.5 pt-1">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                              <CreditCard size={15} className="text-[#0b4da2]" />
                              <span>Foreign Customer &amp; Treasury Stat Cards Clearances</span>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={handleSelectAllCompanyCards}
                                className="text-[10px] font-bold text-[#0b4da2] hover:bg-blue-50 px-2 py-1 rounded-md border border-blue-200 transition-colors cursor-pointer"
                              >
                                Select All
                              </button>
                              <button
                                type="button"
                                onClick={handleClearAllCompanyCards}
                                className="text-[10px] font-bold text-slate-500 hover:bg-slate-100 px-2 py-1 rounded-md border border-slate-200 transition-colors cursor-pointer"
                              >
                                Clear All
                              </button>
                            </div>
                          </div>

                          {/* Quick Toggle All Cards Banner */}
                          <div
                            onClick={handleToggleAllCompanyCards}
                            className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer select-none transition-all ${isAllCompanyCardsSelected
                              ? 'bg-blue-50/80 border-blue-300 text-blue-950'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/70'
                              }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`w-4 h-4 rounded flex items-center justify-center transition-colors ${isAllCompanyCardsSelected ? 'bg-[#0b4da2] text-white' : 'border border-slate-300 bg-white'
                                  }`}
                              >
                                {isAllCompanyCardsSelected && <Check size={10} strokeWidth={3} />}
                              </div>
                              <div className="text-xs font-bold">Grant All Foreign Customer Cards Access (Full Overview)</div>
                            </div>
                            <span
                              className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${isAllCompanyCardsSelected ? 'bg-blue-200 text-blue-900 border border-blue-300' : 'bg-slate-200 text-slate-600'
                                }`}
                            >
                              {isAllCompanyCardsSelected ? 'All Cards Allowed' : 'Custom Subset'}
                            </span>
                          </div>

                          {/* Individual Cards Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[220px] overflow-y-auto p-0.5">
                            {companyStatCardsList.map((card) => {
                              const checked = isCompanyCardChecked(card.id, card.card_key);
                              return (
                                <div
                                  key={card.id}
                                  onClick={() => handleToggleCompanyCard(card.id, card.card_key)}
                                  className={`flex items-center gap-2.5 p-2 rounded-lg border transition-all cursor-pointer select-none ${checked
                                    ? 'border-[#0b4da2] bg-blue-50/70 shadow-2xs ring-1 ring-blue-200'
                                    : 'border-slate-200 hover:border-slate-300 bg-white'
                                    }`}
                                >
                                  <div
                                    className={`w-4 h-4 rounded flex items-center justify-center shrink-0 transition-colors ${checked ? 'bg-[#0b4da2] text-white' : 'border border-slate-300 bg-white'
                                      }`}
                                  >
                                    {checked && <Check size={10} strokeWidth={3} />}
                                  </div>

                                  <div className="w-6 h-6 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                    <DynamicCardIcon icon={card.icon} size={12} />
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <div className="text-xs font-bold text-slate-800 truncate">{card.name}</div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="text-[11px] text-slate-500">
                            <strong>
                              {assignedCompanyCards.includes('*') ? companyStatCardsList.length : assignedCompanyCards.length}
                            </strong>{' '}
                            of {companyStatCardsList.length} foreign customer stat cards authorized.
                          </div>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}

                {/* 2. Foreign Customer Management */}
                <tr className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <UserCheck size={14} />
                      </div>
                      <div className="font-bold text-slate-900">Foreign Customer Management</div>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={permissions.customers.view}
                        onChange={(e) => handlePermissionChange('customers', 'view', e.target.checked)}
                        className="w-4 h-4 text-[#0b4da2] rounded cursor-pointer"
                      />
                      <span className="text-[11px] font-bold text-slate-700">View</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <label className={`inline-flex items-center gap-1.5 cursor-pointer select-none ${!permissions.customers.view ? 'opacity-40 cursor-not-allowed' : ''}`}>
                      <input
                        type="checkbox"
                        disabled={!permissions.customers.view}
                        checked={permissions.customers.create ?? false}
                        onChange={(e) => handlePermissionChange('customers', 'create', e.target.checked)}
                        className="w-4 h-4 text-[#0b4da2] rounded cursor-pointer disabled:opacity-40"
                      />
                      <span className="text-[11px] font-bold text-slate-700">Create</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <label className={`inline-flex items-center gap-1.5 cursor-pointer select-none ${!permissions.customers.view ? 'opacity-40 cursor-not-allowed' : ''}`}>
                      <input
                        type="checkbox"
                        disabled={!permissions.customers.view}
                        checked={permissions.customers.edit ?? false}
                        onChange={(e) => handlePermissionChange('customers', 'edit', e.target.checked)}
                        className="w-4 h-4 text-[#0b4da2] rounded cursor-pointer disabled:opacity-40"
                      />
                      <span className="text-[11px] font-bold text-slate-700">Edit</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <label className={`inline-flex items-center gap-1.5 cursor-pointer select-none ${!permissions.customers.view ? 'opacity-40 cursor-not-allowed' : ''}`}>
                      <input
                        type="checkbox"
                        disabled={!permissions.customers.view}
                        checked={permissions.customers.delete ?? false}
                        onChange={(e) => handlePermissionChange('customers', 'delete', e.target.checked)}
                        className="w-4 h-4 text-red-600 rounded cursor-pointer disabled:opacity-40"
                      />
                      <span className="text-[11px] font-bold text-red-600">Delete</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-right">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${permissions.customers.view
                        ? permissions.customers.delete
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : permissions.customers.edit
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-400'
                        }`}
                    >
                      {permissions.customers.view
                        ? permissions.customers.delete
                          ? 'Full Control'
                          : permissions.customers.edit || permissions.customers.create
                            ? 'Create + Edit'
                            : 'View Only'
                        : 'No Access'}
                    </span>
                  </td>
                </tr>

                {/* Granular Foreign Customer Sub-Module Permissions */}
                {permissions.customers.view && (
                  <tr className="bg-emerald-50/30 border-y border-emerald-100/60">
                    <td colSpan={6} className="py-3 px-4">
                      <div className="pl-6 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                              Foreign Customer Modules &amp; Cards Access (Dashboard, Wallet, Documents &amp; Stat Cards)
                            </span>
                            <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.5 rounded-full">
                              Granular Access
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setPermissions((prev) => {
                                  const nextCust = { ...prev.customers };
                                  FOREIGN_CUSTOMER_SUBMODULES.forEach((sub) => {
                                    nextCust[sub.key] = true;
                                  });
                                  return { ...prev, customers: nextCust };
                                });
                              }}
                              className="text-[10px] font-bold text-emerald-700 bg-emerald-100/70 hover:bg-emerald-200/80 px-2 py-0.5 rounded transition-colors"
                            >
                              Select All Sub-Modules
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPermissions((prev) => {
                                  const nextCust = { ...prev.customers };
                                  FOREIGN_CUSTOMER_SUBMODULES.forEach((sub) => {
                                    nextCust[sub.key] = false;
                                  });
                                  return { ...prev, customers: nextCust };
                                });
                              }}
                              className="text-[10px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded transition-colors"
                            >
                              Clear All
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                          {FOREIGN_CUSTOMER_SUBMODULES.map((sub) => {
                            const isChecked = permissions.customers[sub.key] !== false;
                            return (
                              <label
                                key={sub.key}
                                className={`flex items-start gap-2.5 p-2.5 rounded-lg border transition-all cursor-pointer select-none ${isChecked
                                  ? 'border-emerald-300 bg-white shadow-2xs'
                                  : 'border-slate-200 bg-slate-50 text-slate-400'
                                  }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) =>
                                    handlePermissionChange('customers', sub.key, e.target.checked)
                                  }
                                  className="w-4 h-4 mt-0.5 text-emerald-600 rounded cursor-pointer"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-800 leading-tight">
                                    {sub.label}
                                  </div>
                                  <div className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">
                                    {sub.description}
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </td>
                  </tr>
                )}

                {/* 3. Service Cards */}
                <tr className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                        <Sparkles size={14} />
                      </div>
                      <div className="font-bold text-slate-900">Service Cards Management</div>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={permissions.services.view}
                        onChange={(e) => handlePermissionChange('services', 'view', e.target.checked)}
                        className="w-4 h-4 text-[#0b4da2] rounded cursor-pointer"
                      />
                      <span className="text-[11px] font-bold text-slate-700">View</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <label className={`inline-flex items-center gap-1.5 cursor-pointer select-none ${!permissions.services.view ? 'opacity-40 cursor-not-allowed' : ''}`}>
                      <input
                        type="checkbox"
                        disabled={!permissions.services.view}
                        checked={permissions.services.create ?? false}
                        onChange={(e) => handlePermissionChange('services', 'create', e.target.checked)}
                        className="w-4 h-4 text-[#0b4da2] rounded cursor-pointer disabled:opacity-40"
                      />
                      <span className="text-[11px] font-bold text-slate-700">Create</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <label className={`inline-flex items-center gap-1.5 cursor-pointer select-none ${!permissions.services.view ? 'opacity-40 cursor-not-allowed' : ''}`}>
                      <input
                        type="checkbox"
                        disabled={!permissions.services.view}
                        checked={permissions.services.edit ?? false}
                        onChange={(e) => handlePermissionChange('services', 'edit', e.target.checked)}
                        className="w-4 h-4 text-[#0b4da2] rounded cursor-pointer disabled:opacity-40"
                      />
                      <span className="text-[11px] font-bold text-slate-700">Edit</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <label className={`inline-flex items-center gap-1.5 cursor-pointer select-none ${!permissions.services.view ? 'opacity-40 cursor-not-allowed' : ''}`}>
                      <input
                        type="checkbox"
                        disabled={!permissions.services.view}
                        checked={permissions.services.delete ?? false}
                        onChange={(e) => handlePermissionChange('services', 'delete', e.target.checked)}
                        className="w-4 h-4 text-red-600 rounded cursor-pointer disabled:opacity-40"
                      />
                      <span className="text-[11px] font-bold text-red-600">Delete</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-right">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${permissions.services.view
                        ? permissions.services.delete
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : permissions.services.edit
                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-400'
                        }`}
                    >
                      {permissions.services.view
                        ? permissions.services.delete
                          ? 'Full Control'
                          : permissions.services.edit || permissions.services.create
                            ? 'Edit Cards'
                            : 'View Only'
                        : 'No Access'}
                    </span>
                  </td>
                </tr>

                {/* 4. Password Management */}
                <tr className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 px-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <KeyRound size={14} />
                      </div>
                      <div className="font-bold text-slate-900">Password Management</div>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={permissions.passwords.view}
                        onChange={(e) => handlePermissionChange('passwords', 'view', e.target.checked)}
                        className="w-4 h-4 text-[#0b4da2] rounded cursor-pointer"
                      />
                      <span className="text-[11px] font-bold text-slate-700">View</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-center text-slate-300 font-mono">—</td>
                  <td className="py-3.5 px-3 text-center">
                    <label className={`inline-flex items-center gap-1.5 cursor-pointer select-none ${!permissions.passwords.view ? 'opacity-40 cursor-not-allowed' : ''}`}>
                      <input
                        type="checkbox"
                        disabled={!permissions.passwords.view}
                        checked={permissions.passwords.edit ?? false}
                        onChange={(e) => handlePermissionChange('passwords', 'edit', e.target.checked)}
                        className="w-4 h-4 text-[#0b4da2] rounded cursor-pointer disabled:opacity-40"
                      />
                      <span className="text-[11px] font-bold text-slate-700">Edit</span>
                    </label>
                  </td>
                  <td className="py-3.5 px-3 text-center text-slate-300 font-mono">—</td>
                  <td className="py-3.5 px-3 text-right">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${permissions.passwords.view
                        ? permissions.passwords.edit
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-400'
                        }`}
                    >
                      {permissions.passwords.view ? (permissions.passwords.edit ? 'View + Edit' : 'View Only') : 'No Access'}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Card: Multiple Upload Documents (Name + Date of Issue + Date of Expire + Attachment) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
              <FileText size={15} className="text-[#0b4da2]" />
              <span>Upload Documents (NID, Passport, Contract, Certificates &amp; Files)</span>
            </div>
            <button
              type="button"
              onClick={handleAddDocumentRow}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b4da2] hover:text-[#072a6b] bg-blue-50 hover:bg-blue-100 px-3.5 py-2 rounded-xl border border-blue-200 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
            >
              <Plus size={14} />
              <span>Add Document Attachment</span>
            </button>
          </div>

          {documents.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center text-slate-400 bg-slate-50/50">
              <FileText size={32} className="mx-auto text-slate-300 mb-2" />
              <p className="text-xs font-semibold text-slate-600 m-0 mb-3">No document attachments added yet.</p>
              <button
                type="button"
                onClick={handleAddDocumentRow}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083a7c] px-3.5 py-1.5 rounded-lg border-0 transition-colors cursor-pointer shadow-xs"
              >
                <Plus size={13} />
                <span>Add First Document</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {documents.map((doc, idx) => (
                <div
                  key={idx}
                  className="bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-all"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                    {/* 1. Document Name */}
                    <div className="lg:col-span-4">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Document Name #{idx + 1}
                      </label>
                      <input
                        type="text"
                        value={doc.name}
                        onChange={(e) => handleDocumentFieldChange(idx, 'name', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-medium focus:outline-hidden focus:border-[#0b4da2]"
                      />
                    </div>

                    {/* 2. Date of Issue */}
                    <div className="lg:col-span-3">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Date of Issue
                      </label>
                      <input
                        type="date"
                        value={doc.issue_date || ''}
                        onChange={(e) => handleDocumentFieldChange(idx, 'issue_date', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2]"
                      />
                    </div>

                    {/* 3. Date of Expire */}
                    <div className="lg:col-span-3">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Date of Expire
                      </label>
                      <input
                        type="date"
                        value={doc.expire_date || ''}
                        onChange={(e) => handleDocumentFieldChange(idx, 'expire_date', e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2]"
                      />
                    </div>

                    {/* 4. Action / Delete */}
                    <div className="lg:col-span-2 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveDocumentRow(idx)}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-3 py-2 rounded-lg border border-rose-200 transition-colors cursor-pointer"
                        title="Remove Document Row"
                      >
                        <Trash2 size={13} />
                        <span>Remove</span>
                      </button>
                    </div>

                    {/* 5. File Upload Attachment */}
                    <div className="sm:col-span-2 lg:col-span-12 pt-2 border-t border-slate-200/70">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-300 transition-colors cursor-pointer shadow-2xs">
                            <Upload size={13} className="text-[#0b4da2]" />
                            <span>Choose File (PDF, Image, Word)</span>
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleDocumentFileChange(idx, file);
                              }}
                              className="hidden"
                            />
                          </label>

                          {doc.size && (
                            <span className="text-[11px] font-mono text-slate-500 bg-slate-200/60 px-2 py-0.5 rounded">
                              {doc.size}
                            </span>
                          )}
                        </div>

                        {doc.url && (
                          <div className="flex items-center gap-2 text-xs">
                            <span className="text-emerald-700 font-medium truncate max-w-[200px]">
                              {doc.name || 'Attached file'}
                            </span>
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#0b4da2] hover:underline font-semibold text-[11px] inline-flex items-center gap-1"
                            >
                              <FileCheck2 size={12} />
                              <span>View File</span>
                            </a>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons Bar */}
        <div className="flex items-center justify-end gap-3 pt-3">
          <Link
            href={backUrl}
            className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all no-underline"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2.5 rounded-xl bg-[#0b4da2] hover:bg-[#083a7c] text-white text-xs font-bold transition-all shadow-sm cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? 'Saving Profile...' : editId ? 'Update Employee Profile' : 'Register Employee'}
          </button>
        </div>
      </form>
    </div>
  );
}
