'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Building2,
  Calendar,
  CalendarClock,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  Hourglass,
  KeyRound,
  Link2,
  Lock,
  Mail,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trash2,
  User,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { Company, resolveFileUrl } from '@/lib/companies';
import { fetchCompaniesFromBackend, getStoredCompanies } from '@/lib/companyStorage';
import Select2MultiSearch, { Select2MultiOption } from '@/components/Select2MultiSearch';
import CardPriorityModal from '@/components/CardPriorityModal';
import { DynamicCardIcon } from '@/components/DynamicCardIcon';
import {
  PageStatCardConfig,
  getStoredPageCards,
  saveStoredPageCards,
  resetStoredPageCards,
} from '@/lib/pageCardStorage';
import {
  SubscriptionPlan,
  fetchSubscriptionPlans,
} from '@/lib/companyTrialAndFinanceStorage';

export type MasterAdminRecord = {
  id: number;
  name: string;
  email: string;
  username: string;
  plain_password?: string;
  assigned_companies: string[];
  status: 'active' | 'inactive';
  status_scheduled_date?: string | null;
  status_scheduled_action?: 'active' | 'inactive' | null;
  subscription_package?: string | null;
  subscription_ends_at?: string | null;
  trial_status?: string | null;
  trial_ends_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

const DEFAULT_MASTER_ADMIN_CARDS: PageStatCardConfig[] = [
  { id: 'total_master_admins', title: 'Total Master Admins', subtitle: 'Registered administrative operators', icon: 'ShieldAlert', order_num: 1 },
  { id: 'active_status', title: 'Active Status', subtitle: 'Currently authorized & verified', icon: 'UserCheck', order_num: 2 },
  { id: 'company_permissions', title: 'Company Permissions', subtitle: 'Total assigned company slots', icon: 'Building2', order_num: 3 },
  { id: 'active_plans', title: 'Active Plan Subscriptions', subtitle: 'Valid ongoing plan contracts', icon: 'Crown', order_num: 4 },
];

export default function MasterAdminPermissionPage() {
  const [masterAdmins, setMasterAdmins] = useState<MasterAdminRecord[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'inactive'>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<MasterAdminRecord | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'info' | 'error'; message: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Manage Cards Modal State
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [cards, setCards] = useState<PageStatCardConfig[]>(DEFAULT_MASTER_ADMIN_CARDS);

  useEffect(() => {
    setCards(getStoredPageCards('master_admins', DEFAULT_MASTER_ADMIN_CARDS));
    const handleUpdate = (e: any) => {
      setCards(e.detail || getStoredPageCards('master_admins', DEFAULT_MASTER_ADMIN_CARDS));
    };
    window.addEventListener('superadmin_cards_update_master_admins', handleUpdate);
    return () => window.removeEventListener('superadmin_cards_update_master_admins', handleUpdate);
  }, []);

  const handleSaveCards = (updated: PageStatCardConfig[]) => {
    const saved = saveStoredPageCards('master_admins', updated);
    setCards(saved);
    setNotification({ type: 'success', message: 'Cards priority and names updated successfully.' });
  };

  const handleResetCards = () => {
    const reset = resetStoredPageCards('master_admins', DEFAULT_MASTER_ADMIN_CARDS);
    setCards(reset);
    setNotification({ type: 'info', message: 'Cards reset to default layout.' });
  };

  // Subscription Plans
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>([]);
  const [formSubscriptionPackage, setFormSubscriptionPackage] = useState<string>('');

  // Copy Link Modal States
  const [isCopyModalOpen, setIsCopyModalOpen] = useState(false);
  const [copyModalData, setCopyModalData] = useState<{
    name: string;
    email: string;
    username: string;
    password?: string;
    assigned_companies: string[];
    subscription_package?: string | null;
  } | null>(null);
  const [copiedRowId, setCopiedRowId] = useState<number | null>(null);
  const [modalCopiedField, setModalCopiedField] = useState<'link' | 'all' | 'password' | null>(null);
  const [showModalPassword, setShowModalPassword] = useState(false);

  // Form states
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formAssignedCompanies, setFormAssignedCompanies] = useState<string[]>([]);
  const [formStatus, setFormStatus] = useState<'active' | 'inactive'>('active');

  // Live 1-second countdown ticker
  const [currentTime, setCurrentTime] = useState<number>(Date.now());
  const [mounted, setMounted] = useState(false);

  // Status Duration & Schedule Modal State
  const [statusModalAdmin, setStatusModalAdmin] = useState<MasterAdminRecord | null>(null);
  const [modalMode, setModalMode] = useState<'instant' | 'scheduled'>('instant');
  const [modalInstantStatus, setModalInstantStatus] = useState<'active' | 'inactive'>('active');
  const [modalScheduledDate, setModalScheduledDate] = useState<string>('');
  const [modalScheduledTime, setModalScheduledTime] = useState<string>('23:59');
  const [modalScheduledAction, setModalScheduledAction] = useState<'active' | 'inactive'>('inactive');
  const [isSavingStatus, setIsSavingStatus] = useState(false);

  // Extend Plan Duration Modal State
  const [extendModalAdmin, setExtendModalAdmin] = useState<MasterAdminRecord | null>(null);
  const [extendPlanPackage, setExtendPlanPackage] = useState<string>('');
  const [extensionMode, setExtensionMode] = useState<'days' | 'date'>('days');
  const [extensionDays, setExtensionDays] = useState<number>(30);
  const [extensionBase, setExtensionBase] = useState<'from_current' | 'from_today'>('from_current');
  const [customTargetDate, setCustomTargetDate] = useState<string>('');
  const [customTargetTime, setCustomTargetTime] = useState<string>('23:59');
  const [isSavingExtension, setIsSavingExtension] = useState<boolean>(false);

  const apiBase = process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api';

  useEffect(() => {
    setMounted(true);
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchMasterAdmins = async () => {
    try {
      const res = await fetch(`${apiBase}/master-admins`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setMasterAdmins(data);
      }
    } catch (err) {
      console.error('Error fetching master admins from backend:', err);
    }
  };

  useEffect(() => {
    fetchMasterAdmins();
    setCompanies(getStoredCompanies());
    fetchCompaniesFromBackend().then((list) => {
      setCompanies(list);
    }).catch(() => {});
    fetchSubscriptionPlans(true).then((plans) => {
      if (Array.isArray(plans)) setSubscriptionPlans(plans);
    }).catch(() => {});
  }, []);

  const showToast = (type: 'success' | 'info' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  // Direct portal URL generator
  const getMasterAdminPortalUrl = (username?: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    if (username) {
      return `${origin}/masteradmin/login?user=${encodeURIComponent(username)}`;
    }
    return `${origin}/masteradmin/login`;
  };

  // Quick copy link from list / table row
  const handleCopyLink = async (admin: MasterAdminRecord) => {
    const link = getMasterAdminPortalUrl(admin.username);
    try {
      await navigator.clipboard.writeText(link);
      setCopiedRowId(admin.id);
      showToast('success', `Copied login link for @${admin.username} to clipboard!`);
      setTimeout(() => {
        setCopiedRowId((prev) => (prev === admin.id ? null : prev));
      }, 2500);
    } catch {
      showToast('error', 'Failed to copy to clipboard.');
    }
  };

  // Open copy link & credentials modal for existing admin
  const openCopyModalForAdmin = (admin: MasterAdminRecord) => {
    setCopyModalData({
      name: admin.name,
      email: admin.email,
      username: admin.username,
      password: admin.plain_password || '',
      assigned_companies: Array.isArray(admin.assigned_companies) ? admin.assigned_companies : [],
      subscription_package: admin.subscription_package || null,
    });
    setModalCopiedField(null);
    setShowModalPassword(Boolean(admin.plain_password));
    setIsCopyModalOpen(true);
  };

  const copyModalLink = async () => {
    if (!copyModalData) return;
    const link = getMasterAdminPortalUrl(copyModalData.username);
    try {
      await navigator.clipboard.writeText(link);
      setModalCopiedField('link');
      showToast('success', 'Master Admin portal link copied to clipboard!');
      setTimeout(() => setModalCopiedField(null), 3000);
    } catch {
      showToast('error', 'Failed to copy link to clipboard.');
    }
  };

  const copyModalPassword = async () => {
    if (!copyModalData?.password) return;
    try {
      await navigator.clipboard.writeText(copyModalData.password);
      setModalCopiedField('password');
      showToast('success', 'Password copied to clipboard!');
      setTimeout(() => setModalCopiedField(null), 3000);
    } catch {
      showToast('error', 'Failed to copy password.');
    }
  };

  const copyModalFullInvitation = async () => {
    if (!copyModalData) return;
    const link = getMasterAdminPortalUrl(copyModalData.username);
    const assignedCompanyNames = copyModalData.assigned_companies
      .map((code) => {
        const comp = companies.find((c) => c.id.toLowerCase() === code.toLowerCase());
        return comp ? comp.name : code;
      })
      .join('\n  • ');

    const matchedPlan = subscriptionPlans.find((p) => p.plan_key === copyModalData.subscription_package);
    const planLabel = matchedPlan
      ? `${matchedPlan.name} (${matchedPlan.duration_days || 30} Days)`
      : copyModalData.subscription_package || '';

    const text = [
      `🌟 Master Admin Portal Access Details`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `Portal Login URL: ${link}`,
      `Name: ${copyModalData.name}`,
      `Username: ${copyModalData.username}`,
      `Email: ${copyModalData.email}`,
      copyModalData.password ? `Temporary Password: ${copyModalData.password}` : '',
      planLabel ? `Subscription Plan: ${planLabel}` : '',
      `Assigned Companies (${copyModalData.assigned_companies.length}):`,
      assignedCompanyNames ? `  • ${assignedCompanyNames}` : '  • No companies assigned',
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `Instructions: Access your Master Admin console using the link above, review your assigned companies, and update your password under settings.`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setModalCopiedField('all');
      showToast('success', 'Full invitation details copied to clipboard!');
      setTimeout(() => setModalCopiedField(null), 3000);
    } catch {
      showToast('error', 'Failed to copy invitation.');
    }
  };

  // Convert companies into Select2MultiOption array
  const companyOptions: Select2MultiOption[] = useMemo(() => {
    return companies.map((c) => ({
      value: c.id,
      label: c.name,
      subLabel: `${c.roc || 'ROC'} • ${c.sector}`,
      badge: c.tag || 'Verified',
      logo: c.logo,
    }));
  }, [companies]);

  // Quick auto-generate password
  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    let pass = '';
    for (let i = 0; i < 10; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setFormPassword(pass);
    setShowPassword(true);
  };

  const openCreateModal = () => {
    setEditingAdmin(null);
    setFormName('');
    setFormEmail('');
    setFormUsername('');
    setFormPassword('password123');
    // Pre-select first 2 companies if available
    setFormAssignedCompanies(companies.slice(0, 2).map((c) => c.id));
    setFormSubscriptionPackage(
      subscriptionPlans.find((p) => p.is_popular)?.plan_key || (subscriptionPlans[0]?.plan_key ?? '')
    );
    setFormStatus('active');
    setShowPassword(false);
    setIsModalOpen(true);
  };

  const openEditModal = (admin: MasterAdminRecord) => {
    setEditingAdmin(admin);
    setFormName(admin.name);
    setFormEmail(admin.email);
    setFormUsername(admin.username);
    setFormPassword(admin.plain_password || '');
    setFormAssignedCompanies(Array.isArray(admin.assigned_companies) ? admin.assigned_companies : []);
    setFormSubscriptionPackage(admin.subscription_package || '');
    setFormStatus(admin.status);
    setShowPassword(false);
    setIsModalOpen(true);
  };

  const handleSaveMasterAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formEmail.trim() || !formUsername.trim()) {
      showToast('error', 'Please fill in Name, Email, and Username.');
      return;
    }

    if (!editingAdmin && !formPassword.trim()) {
      showToast('error', 'Password is required for new Master Admin.');
      return;
    }

    setIsLoading(true);

    const payload: any = {
      name: formName.trim(),
      email: formEmail.trim(),
      username: formUsername.trim(),
      assigned_companies: formAssignedCompanies,
      status: formStatus,
      subscription_package: formSubscriptionPackage || null,
    };

    if (formPassword.trim()) {
      payload.password = formPassword.trim();
    }

    try {
      const url = editingAdmin
        ? `${apiBase}/master-admins/${editingAdmin.id}`
        : `${apiBase}/master-admins`;
      const method = editingAdmin ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || 'Operation failed. Verify username and email uniqueness.');
      }

      await fetchMasterAdmins();
      setIsModalOpen(false);

      if (!editingAdmin) {
        // Open the copy link modal immediately upon creation
        const createdAdminData = {
          name: formName.trim(),
          email: formEmail.trim(),
          username: formUsername.trim(),
          password: formPassword.trim(),
          assigned_companies: formAssignedCompanies,
          subscription_package: formSubscriptionPackage || null,
        };
        setCopyModalData(createdAdminData);
        setModalCopiedField(null);
        setShowModalPassword(true);
        setIsCopyModalOpen(true);
        showToast(
          'success',
          `Master Admin "${formName}" created successfully! Copy access link below.`
        );
      } else {
        showToast('success', `Master Admin "${formName}" updated successfully!`);
      }
    } catch (err: any) {
      showToast('error', err.message || 'Failed to save Master Admin.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteMasterAdmin = async (id: number) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${apiBase}/master-admins/${id}`, {
        method: 'DELETE',
        headers: { Accept: 'application/json' },
      });

      if (res.ok) {
        setMasterAdmins((prev) => prev.filter((a) => a.id !== id));
        showToast('info', 'Master Admin deleted successfully.');
        setDeleteConfirmId(null);
      } else {
        throw new Error('Failed to delete.');
      }
    } catch {
      showToast('error', 'Failed to delete Master Admin.');
    } finally {
      setIsLoading(false);
    }
  };

  const getCountdownInfo = (scheduledDateStr?: string | null, scheduledAction?: string | null) => {
    if (!scheduledDateStr) {
      return {
        status: 'none' as const,
        label: '',
        color: '',
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        isUrgent: false,
      };
    }

    let targetTime = new Date(scheduledDateStr).getTime();
    if (isNaN(targetTime)) {
      targetTime = new Date(scheduledDateStr.replace(' ', 'T')).getTime();
    }

    if (isNaN(targetTime)) {
      return {
        status: 'invalid' as const,
        label: 'Invalid Date',
        color: 'text-slate-400 bg-slate-50 border-slate-200',
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        isUrgent: false,
      };
    }

    const diffMs = targetTime - currentTime;
    if (diffMs <= 0) {
      return {
        status: 'expired' as const,
        label: 'Expired',
        color: 'text-rose-700 bg-rose-50 border-rose-300 font-bold',
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        isUrgent: true,
      };
    }

    const totalSecs = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSecs / 86400);
    const hours = Math.floor((totalSecs % 86400) / 3600);
    const minutes = Math.floor((totalSecs % 3600) / 60);
    const seconds = totalSecs % 60;

    let label = '';
    if (days > 0) {
      label = `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
    } else if (hours > 0) {
      label = `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
    } else {
      label = `${minutes}m ${String(seconds).padStart(2, '0')}s`;
    }

    const isUrgent = days === 0 && hours < 24;
    const isAutoActive = scheduledAction === 'active';

    let color = '';
    if (isAutoActive) {
      color = isUrgent
        ? 'text-emerald-800 bg-emerald-100 border-emerald-400 ring-1 ring-emerald-300 animate-pulse'
        : 'text-emerald-700 bg-emerald-50 border-emerald-300';
    } else {
      color = isUrgent
        ? 'text-rose-700 bg-rose-50 border-rose-300 ring-1 ring-rose-200 animate-pulse'
        : 'text-amber-800 bg-amber-50 border-amber-300';
    }

    return {
      status: 'active' as const,
      label,
      days,
      hours,
      minutes,
      seconds,
      color,
      isUrgent,
    };
  };

  const getPlanCountdownInfo = (endDateStr?: string | null) => {
    if (!endDateStr) {
      return {
        status: 'none' as const,
        label: 'No Duration',
        dateFormatted: '',
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        isExpired: false,
        isUrgent: false,
        color: 'text-slate-400 bg-slate-50 border-slate-200',
      };
    }

    let targetTime = new Date(endDateStr).getTime();
    if (isNaN(targetTime)) {
      targetTime = new Date(endDateStr.replace(' ', 'T')).getTime();
    }

    if (isNaN(targetTime)) {
      return {
        status: 'invalid' as const,
        label: 'Invalid Date',
        dateFormatted: '',
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        isExpired: false,
        isUrgent: false,
        color: 'text-slate-400 bg-slate-50 border-slate-200',
      };
    }

    const d = new Date(targetTime);
    const dateFormatted = d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const diffMs = targetTime - currentTime;
    if (diffMs <= 0) {
      return {
        status: 'expired' as const,
        label: 'Expired',
        dateFormatted,
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        isExpired: true,
        isUrgent: true,
        color: 'text-rose-700 bg-rose-50 border-rose-300 ring-1 ring-rose-200 font-bold',
      };
    }

    const totalSecs = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSecs / 86400);
    const hours = Math.floor((totalSecs % 86400) / 3600);
    const minutes = Math.floor((totalSecs % 3600) / 60);
    const seconds = totalSecs % 60;

    let label = '';
    if (days > 0) {
      label = `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
    } else if (hours > 0) {
      label = `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
    } else {
      label = `${minutes}m ${String(seconds).padStart(2, '0')}s`;
    }

    const isUrgent = days <= 3;
    const isWarning = days <= 7 && days > 3;

    let color = 'text-emerald-800 bg-emerald-50/90 border-emerald-300 hover:bg-emerald-100';
    if (isUrgent) {
      color = 'text-rose-800 bg-rose-50 border-rose-300 ring-1 ring-rose-200 animate-pulse hover:bg-rose-100';
    } else if (isWarning) {
      color = 'text-amber-900 bg-amber-50 border-amber-300 ring-1 ring-amber-200 hover:bg-amber-100';
    } else if (days <= 14) {
      color = 'text-blue-800 bg-blue-50/90 border-blue-300 hover:bg-blue-100';
    }

    return {
      status: 'active' as const,
      label,
      dateFormatted,
      days,
      hours,
      minutes,
      seconds,
      isExpired: false,
      isUrgent,
      color,
    };
  };

  const EXTENSION_PRESETS = [
    { label: '+7 Days', days: 7, desc: '1 Week' },
    { label: '+15 Days', days: 15, desc: 'Half Mo' },
    { label: '+30 Days', days: 30, desc: '1 Month' },
    { label: '+60 Days', days: 60, desc: '2 Months' },
    { label: '+90 Days', days: 90, desc: '3 Months' },
    { label: '+180 Days', days: 180, desc: '6 Months' },
    { label: '+365 Days', days: 365, desc: '1 Year' },
  ];

  const openExtendPlanModal = (admin: MasterAdminRecord) => {
    setExtendModalAdmin(admin);
    setExtendPlanPackage(admin.subscription_package || (subscriptionPlans[0]?.plan_key ?? ''));
    setExtensionMode('days');
    setExtensionDays(30);

    const isFuture = admin.subscription_ends_at && new Date(admin.subscription_ends_at).getTime() > Date.now();
    setExtensionBase(isFuture ? 'from_current' : 'from_today');

    const d = new Date();
    d.setDate(d.getDate() + 30);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setCustomTargetDate(`${yyyy}-${mm}-${dd}`);
    setCustomTargetTime('23:59');
  };

  const calculatePreviewEndDate = (): Date => {
    if (!extendModalAdmin) return new Date();

    if (extensionMode === 'date') {
      if (!customTargetDate) return new Date();
      const timePart = customTargetTime || '23:59';
      const parsed = new Date(`${customTargetDate}T${timePart}:00`);
      return isNaN(parsed.getTime()) ? new Date() : parsed;
    }

    let baseDate = new Date();
    const currentEnd = extendModalAdmin.subscription_ends_at
      ? new Date(extendModalAdmin.subscription_ends_at)
      : null;

    if (extensionBase === 'from_current' && currentEnd && currentEnd.getTime() > Date.now()) {
      baseDate = new Date(currentEnd.getTime());
    }

    const result = new Date(baseDate.getTime());
    result.setDate(result.getDate() + Number(extensionDays || 0));
    return result;
  };

  const handleSaveExtendPlan = async () => {
    if (!extendModalAdmin) return;
    setIsSavingExtension(true);

    try {
      const newEndDate = calculatePreviewEndDate();
      const payload: any = {
        subscription_ends_at: newEndDate.toISOString(),
      };
      if (extendPlanPackage) {
        payload.subscription_package = extendPlanPackage;
      }

      const res = await fetch(`${apiBase}/master-admins/${extendModalAdmin.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const updated = await res.json().catch(() => null);
        setMasterAdmins((prev) =>
          prev.map((a) =>
            a.id === extendModalAdmin.id
              ? {
                  ...a,
                  subscription_ends_at: updated?.subscription_ends_at || payload.subscription_ends_at,
                  subscription_package: payload.subscription_package || a.subscription_package,
                  trial_status: 'paid_active',
                }
              : a
          )
        );

        const formatted = newEndDate.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        showToast(
          'success',
          `Plan duration for ${extendModalAdmin.name} extended successfully until ${formatted}!`
        );
        setExtendModalAdmin(null);
      } else {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to update plan duration.');
      }
    } catch (err: any) {
      showToast('error', err.message || 'Failed to extend plan duration.');
    } finally {
      setIsSavingExtension(false);
    }
  };

  const handleOpenStatusModal = (admin: MasterAdminRecord) => {
    setStatusModalAdmin(admin);
    setModalInstantStatus(admin.status);

    if (admin.status_scheduled_date) {
      setModalMode('scheduled');
      const d = new Date(admin.status_scheduled_date);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      setModalScheduledDate(`${yyyy}-${mm}-${dd}`);
      setModalScheduledTime(`${hh}:${min}`);
      setModalScheduledAction(admin.status_scheduled_action || (admin.status === 'active' ? 'inactive' : 'active'));
    } else {
      setModalMode('instant');
      setModalScheduledAction(admin.status === 'active' ? 'inactive' : 'active');
      const defaultDate = new Date();
      defaultDate.setDate(defaultDate.getDate() + 7);
      const yyyy = defaultDate.getFullYear();
      const mm = String(defaultDate.getMonth() + 1).padStart(2, '0');
      const dd = String(defaultDate.getDate()).padStart(2, '0');
      setModalScheduledDate(`${yyyy}-${mm}-${dd}`);
      setModalScheduledTime('23:59');
    }
  };

  const handleSaveStatusModal = async () => {
    if (!statusModalAdmin) return;
    setIsSavingStatus(true);

    const payload: {
      status?: 'active' | 'inactive';
      status_scheduled_date?: string | null;
      status_scheduled_action?: 'active' | 'inactive' | null;
    } = {};

    if (modalMode === 'instant') {
      payload.status = modalInstantStatus;
      payload.status_scheduled_date = null;
      payload.status_scheduled_action = null;
    } else {
      if (!modalScheduledDate) {
        showToast('error', 'Please select a date for the scheduled status transition.');
        setIsSavingStatus(false);
        return;
      }
      const timePart = modalScheduledTime ? `${modalScheduledTime}:00` : '23:59:59';
      payload.status_scheduled_date = `${modalScheduledDate} ${timePart}`;
      payload.status_scheduled_action = modalScheduledAction;
    }

    try {
      const res = await fetch(`${apiBase}/master-admins/${statusModalAdmin.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setMasterAdmins((prev) =>
          prev.map((a) => (a.id === statusModalAdmin.id ? { ...a, ...payload } : a))
        );
        showToast(
          'success',
          modalMode === 'instant'
            ? `Master Admin status updated to ${modalInstantStatus.toUpperCase()}.`
            : `Status transition scheduled for ${modalScheduledDate} (${modalScheduledAction === 'active' ? 'Auto Activate' : 'Auto Deactivate'}).`
        );
        setStatusModalAdmin(null);
      } else {
        showToast('error', 'Failed to update Master Admin status.');
      }
    } catch {
      showToast('error', 'Server error updating status.');
    } finally {
      setIsSavingStatus(false);
    }
  };

  const handleClearSchedule = async () => {
    if (!statusModalAdmin) return;
    setIsSavingStatus(true);
    try {
      const payload = {
        status_scheduled_date: null,
        status_scheduled_action: null,
      };
      const res = await fetch(`${apiBase}/master-admins/${statusModalAdmin.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setMasterAdmins((prev) =>
          prev.map((a) => (a.id === statusModalAdmin.id ? { ...a, ...payload } : a))
        );
        showToast('info', 'Scheduled status transition cancelled.');
        setStatusModalAdmin(null);
      }
    } catch {
      showToast('error', 'Failed to clear schedule.');
    } finally {
      setIsSavingStatus(false);
    }
  };

  const handleToggleStatus = async (admin: MasterAdminRecord) => {
    const nextStatus = admin.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch(`${apiBase}/master-admins/${admin.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (res.ok) {
        setMasterAdmins((prev) =>
          prev.map((a) => (a.id === admin.id ? { ...a, status: nextStatus } : a))
        );
        showToast(
          'info',
          `Master Admin status updated to ${nextStatus.toUpperCase()}.`
        );
      }
    } catch {
      showToast('error', 'Failed to update status.');
    }
  };

  // Filter master admins
  const filteredAdmins = useMemo(() => {
    return masterAdmins.filter((a) => {
      const matchSearch =
        a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.email.toLowerCase().includes(searchTerm.toLowerCase());

      const matchStatus = statusFilter === 'ALL' || a.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [masterAdmins, searchTerm, statusFilter]);

  // Statistics
  const totalAdmins = masterAdmins.length;
  const activeAdmins = masterAdmins.filter((a) => a.status === 'active').length;
  const activePlanAdmins = masterAdmins.filter(
    (a) => a.subscription_ends_at && new Date(a.subscription_ends_at).getTime() > currentTime
  ).length;
  const totalAssignedSlots = masterAdmins.reduce(
    (acc, a) => acc + (a.assigned_companies?.length || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-xl border text-xs font-semibold animate-in fade-in slide-in-from-bottom-5 duration-300 ${
            notification.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
              : notification.type === 'error'
              ? 'bg-red-50 text-red-800 border-red-300'
              : 'bg-blue-50 text-blue-800 border-blue-300'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          ) : notification.type === 'error' ? (
            <AlertCircle size={16} className="text-red-600 shrink-0" />
          ) : (
            <ShieldAlert size={16} className="text-blue-600 shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#072a6b] via-[#093a8e] to-[#0c4da2] text-white rounded-2xl p-6 sm:p-7 shadow-sm relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 bg-yellow-400/20 text-yellow-300 border border-yellow-400/30 text-[10px] font-bold tracking-wider px-2.5 py-0.5 rounded-full uppercase mb-2">
              <ShieldAlert size={12} className="text-yellow-400" />
              <span>Multi-Tenant Company Access Control</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white m-0">
              Master Admin Permission
            </h1>
            <p className="text-xs text-blue-100/90 mt-1 max-w-xl leading-relaxed m-0">
              Create and manage Master Administrators. Assign multi-company permissions using multiple Select2. Master Admins access their own dedicated panel with restricted company authority.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-nowrap">
            <button
              type="button"
              onClick={() => setIsCardModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/20 shadow-xs transition-all cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal size={14} />
              <span>Manage Cards &amp; Priority</span>
            </button>

            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 bg-[#22a34a] hover:bg-[#1b843c] text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm transition-all cursor-pointer border-0 shrink-0 whitespace-nowrap"
            >
              <Plus size={16} />
              <span>Create Master Admin</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats Cards (Exact Dashboard Card Design, Dynamic from Card Priority Config) */}
      <div className={`grid grid-cols-1 gap-4 ${cards.length >= 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'}`}>
        {cards.map((card) => {
          let value: number = 0;
          let themeColor = 'text-slate-900';
          let iconBg = 'bg-blue-50 text-[#0b4da2]';

          if (card.id === 'total_master_admins') {
            value = totalAdmins;
            themeColor = 'text-slate-900';
            iconBg = 'bg-blue-50 text-[#0b4da2]';
          } else if (card.id === 'active_status') {
            value = activeAdmins;
            themeColor = 'text-emerald-600';
            iconBg = 'bg-emerald-50 text-emerald-600';
          } else if (card.id === 'company_permissions') {
            value = totalAssignedSlots;
            themeColor = 'text-[#0b4da2]';
            iconBg = 'bg-purple-50 text-purple-600';
          } else if (card.id === 'active_plans') {
            value = activePlanAdmins;
            themeColor = 'text-amber-600';
            iconBg = 'bg-amber-50 text-amber-600';
          }

          return (
            <div
              key={card.id}
              className="admin-stat-card bg-white border border-slate-200 hover:border-blue-400 hover:shadow-md rounded-xl p-5 shadow-xs transition-all flex flex-col justify-between group min-h-[120px]"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs text-slate-500 font-bold uppercase tracking-wide group-hover:text-[#0b4da2] transition-colors leading-tight truncate">
                  {card.title}
                </span>
                <div className={`w-8 h-8 rounded-lg ${iconBg} flex items-center justify-center shrink-0`}>
                  <DynamicCardIcon icon={card.icon} size={16} />
                </div>
              </div>
              <div className={`text-2xl font-bold tracking-tight font-mono my-0.5 ${themeColor}`}>
                {value}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 truncate">{card.subtitle}</div>
            </div>
          );
        })}
      </div>

      {/* Main Table Card */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {/* Table Filter Bar */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex-1 relative max-w-md">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by Name, Username, or Email..."
              className="w-full bg-white border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-[#0b4da2] focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg bg-slate-200/60 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setStatusFilter('ALL')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer border-0 ${
                  statusFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 bg-transparent'
                }`}
              >
                All ({masterAdmins.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('active')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer border-0 ${
                  statusFilter === 'active'
                    ? 'bg-white text-emerald-700 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900 bg-transparent'
                }`}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('inactive')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer border-0 ${
                  statusFilter === 'inactive'
                    ? 'bg-white text-rose-700 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900 bg-transparent'
                }`}
              >
                Inactive
              </button>
            </div>

            <button
              onClick={fetchMasterAdmins}
              className="p-2 text-slate-500 hover:text-[#0b4da2] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer border-0 bg-transparent"
              title="Refresh list"
            >
              <RotateCcw size={15} />
            </button>
          </div>
        </div>

        {/* Master Admins Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 font-bold text-[11px] border-b border-slate-200">
                <th className="py-3 px-4">Master Admin</th>
                <th className="py-3 px-4">Username</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Password</th>
                <th className="py-3 px-4">Permitted Companies (Multi)</th>
                <th className="py-3 px-4 text-center">Subscription</th>
                <th className="py-3 px-4 text-center">Plan Countdown</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredAdmins.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <ShieldAlert size={36} className="mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-semibold text-slate-600 m-0">
                      No Master Administrators Found
                    </p>
                    <p className="text-xs text-slate-400 mt-1 mb-4">
                      {searchTerm
                        ? 'Try clearing your search filters.'
                        : 'Get started by creating your first Master Administrator.'}
                    </p>
                    <button
                      onClick={openCreateModal}
                      className="inline-flex items-center gap-1.5 bg-[#0b4da2] text-white px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer border-0 shadow-xs"
                    >
                      <Plus size={14} />
                      <span>Create Master Admin</span>
                    </button>
                  </td>
                </tr>
              ) : (
                filteredAdmins.map((admin) => {
                  const assignedList = Array.isArray(admin.assigned_companies)
                    ? admin.assigned_companies
                    : [];

                  return (
                    <tr
                      key={admin.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      {/* Name & Avatar */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#072a6b] to-[#0c4da2] text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                            {admin.name
                              .split(' ')
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join('')
                              .toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 text-xs">
                              {admin.name}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              ID: #{admin.id}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Username */}
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-800 font-mono text-xs px-2.5 py-1 rounded-md font-semibold border border-slate-200">
                          @{admin.username}
                        </span>
                      </td>

                      {/* Email */}
                      <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">
                        {admin.email}
                      </td>

                      {/* Password */}
                      <td className="py-3.5 px-4 font-mono text-xs">
                        <span className="bg-amber-50 text-amber-900 px-2 py-0.5 rounded border border-amber-200 text-[11px] font-semibold">
                          {admin.plain_password || '••••••••'}
                        </span>
                      </td>

                      {/* Permitted Companies Badges */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {assignedList.length === 0 ? (
                            <span className="text-[11px] text-slate-400 italic">
                              No companies assigned
                            </span>
                          ) : (
                            assignedList.slice(0, 3).map((compCode) => {
                              const match = companies.find(
                                (c) => c.id.toLowerCase() === compCode.toLowerCase()
                              );
                              return (
                                <span
                                  key={compCode}
                                  className="inline-flex items-center gap-1 bg-blue-50 text-[#0b4da2] border border-blue-200 px-2 py-0.5 rounded-md text-[10px] font-bold"
                                >
                                  <Building2 size={10} />
                                  <span className="truncate max-w-[90px]">
                                    {match ? match.name : compCode}
                                  </span>
                                </span>
                              );
                            })
                          )}
                          {assignedList.length > 3 && (
                            <span className="text-[10px] bg-slate-100 text-slate-600 font-bold px-1.5 py-0.5 rounded-md">
                              +{assignedList.length - 3} more
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Subscription Plan */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {admin.subscription_package ? (
                          <span className="inline-flex items-center gap-1 bg-blue-50 text-[#0b4da2] border border-blue-200 px-2.5 py-1 rounded-full text-[10px] font-bold">
                            <Crown size={11} className="text-amber-500 shrink-0" />
                            <span>
                              {subscriptionPlans.find((p) => p.plan_key === admin.subscription_package)?.name ||
                                admin.subscription_package.replace(/_/g, ' ').toUpperCase()}
                            </span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No Plan</span>
                        )}
                      </td>

                      {/* Plan-wise Live Countdown Column */}
                      {/* Plan-wise Live Countdown Column (Clean 1-line pill) */}
                      <td className="py-3 px-4 text-center align-middle whitespace-nowrap" suppressHydrationWarning>
                        {admin.subscription_package && (admin.subscription_package.toLowerCase().includes('free') || !admin.subscription_ends_at) ? (
                          <span className="font-mono text-slate-500 text-xs font-bold">—</span>
                        ) : admin.subscription_ends_at ? (
                          (() => {
                            const planCd = getPlanCountdownInfo(admin.subscription_ends_at);
                            return (
                              <button
                                type="button"
                                onClick={() => openExtendPlanModal(admin)}
                                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold whitespace-nowrap tabular-nums transition-all cursor-pointer shadow-2xs group/plan hover:scale-[1.02] ${planCd.color}`}
                                title={`Plan expires on ${planCd.dateFormatted} • Click to extend duration`}
                                suppressHydrationWarning
                              >
                                <Timer
                                  size={13}
                                  className={`shrink-0 ${planCd.isUrgent ? 'animate-pulse text-rose-600' : 'text-current'}`}
                                />
                                <span className="font-mono font-bold tracking-tight">
                                  {mounted ? planCd.label : '...'}
                                </span>
                                <span className="text-[10px] font-sans font-medium opacity-65 border-l border-current/25 pl-1.5">
                                  {planCd.dateFormatted}
                                </span>
                              </button>
                            );
                          })()
                        ) : (
                          <button
                            type="button"
                            onClick={() => openExtendPlanModal(admin)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 hover:bg-amber-50 text-slate-500 hover:text-amber-800 border border-dashed border-slate-300 hover:border-amber-300 transition-all text-xs font-medium cursor-pointer shadow-2xs whitespace-nowrap"
                            title="Click to set plan duration"
                          >
                            <CalendarPlus size={12} className="text-amber-600 shrink-0" />
                            <span>+ Set Plan</span>
                          </button>
                        )}
                      </td>

                      {/* Status Toggle Switch & Duration Status Countdown Badge */}
                      <td className="py-3 px-4 text-center align-middle" suppressHydrationWarning>
                        <div className="flex flex-col items-center justify-center gap-1.5 py-0.5" suppressHydrationWarning>
                          <button
                            type="button"
                            onClick={() => handleOpenStatusModal(admin)}
                            className="group inline-flex items-center gap-2 p-1 px-2.5 rounded-lg hover:bg-slate-100 transition-all cursor-pointer border border-transparent hover:border-slate-200"
                            title="Click to manage instant status or schedule active/inactive duration date"
                          >
                            <span
                              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                                admin.status === 'active' ? 'bg-emerald-600' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                  admin.status === 'active' ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </span>
                            <span
                              className={`text-[11px] font-bold uppercase tracking-wider ${
                                admin.status === 'active' ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              {admin.status === 'active' ? 'Active' : 'Inactive'}
                            </span>
                          </button>

                          {/* Live Scheduled Transition Countdown Badge (Clean 1-line pill) */}
                          {admin.status_scheduled_date && (() => {
                            const cd = getCountdownInfo(admin.status_scheduled_date, admin.status_scheduled_action);
                            if (cd.status === 'none') return null;
                            const isAutoActive = admin.status_scheduled_action === 'active';
                            return (
                              <button
                                type="button"
                                onClick={() => handleOpenStatusModal(admin)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer shadow-2xs group/cd hover:scale-[1.02] ${cd.color}`}
                                title={`Scheduled to ${isAutoActive ? 'Auto Activate' : 'Auto Deactivate'} on ${new Date(admin.status_scheduled_date).toLocaleString()} - Click to edit or clear`}
                                suppressHydrationWarning
                              >
                                <Clock size={11} className="shrink-0 animate-pulse text-current" />
                                <span className="font-mono font-bold tabular-nums">{mounted ? cd.label : '...'}</span>
                                <span className="text-[9px] font-extrabold uppercase tracking-wider opacity-85 border-l border-current/25 pl-1.5">
                                  {isAutoActive ? 'Auto On' : 'Auto Off'}
                                </span>
                              </button>
                            );
                          })()}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {/* Extend Plan Duration Action Button */}
                          <button
                            type="button"
                            onClick={() => openExtendPlanModal(admin)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 hover:text-amber-900 hover:border-amber-300 transition-all cursor-pointer shadow-2xs shrink-0"
                            title={`Extend or manage plan duration for @${admin.username}`}
                          >
                            <CalendarPlus size={13} className="text-amber-600" />
                            <span className="text-[11px] font-bold">Extend Plan</span>
                          </button>

                          {/* Direct Copy Link Button */}
                          <button
                            type="button"
                            onClick={() => handleCopyLink(admin)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                              copiedRowId === admin.id
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                : 'bg-blue-50/80 text-[#0b4da2] border-blue-200 hover:bg-[#0b4da2] hover:text-white hover:border-[#0b4da2]'
                            }`}
                            title={`Copy portal login link for @${admin.username}`}
                          >
                            {copiedRowId === admin.id ? (
                              <>
                                <Check size={13} className="text-emerald-600" />
                                <span className="text-[11px] font-bold">Copied!</span>
                              </>
                            ) : (
                              <>
                                <Link2 size={13} />
                                <span className="text-[11px]">Copy Link</span>
                              </>
                            )}
                          </button>

                          {/* View Link & Share Details Modal */}
                          <button
                            type="button"
                            onClick={() => openCopyModalForAdmin(admin)}
                            className="p-1.5 text-slate-500 hover:text-[#0b4da2] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer border-0 bg-transparent"
                            title="View Link & Share Credentials"
                          >
                            <Share2 size={14} />
                          </button>

                          {/* Edit Master Admin */}
                          <button
                            type="button"
                            onClick={() => openEditModal(admin)}
                            className="p-1.5 text-slate-600 hover:text-[#0b4da2] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer border-0 bg-transparent"
                            title="Edit Master Admin"
                          >
                            <Edit2 size={14} />
                          </button>

                          {/* Delete Master Admin */}
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(admin.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer border-0 bg-transparent"
                            title="Delete Master Admin"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create & Edit Master Admin */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden my-8">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#072a6b] to-[#0c4da2] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                  <ShieldAlert size={18} className="text-yellow-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold m-0 leading-tight">
                    {editingAdmin ? 'Edit Master Administrator' : 'Create Master Administrator'}
                  </h3>
                  <p className="text-[11px] text-blue-100 m-0">
                    Define login credentials and assign permitted companies
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer bg-transparent border-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveMasterAdmin} className="p-6 space-y-4">
              {/* Name */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Tan Sri Syed Mokhtar"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              {/* Grid: Email & Username */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder="masteradmin@agency.com"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:bg-white focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Username <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">
                      @
                    </span>
                    <input
                      type="text"
                      required
                      value={formUsername}
                      onChange={(e) => setFormUsername(e.target.value)}
                      placeholder="masteradmin"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-3 py-2.5 text-xs text-slate-900 font-mono focus:outline-hidden focus:border-[#0b4da2] focus:bg-white focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-800">
                    Password {editingAdmin ? '(Leave empty to keep unchanged)' : <span className="text-red-500">*</span>}
                  </label>
                  <button
                    type="button"
                    onClick={generateRandomPassword}
                    className="text-[#0b4da2] hover:underline text-[11px] font-semibold flex items-center gap-1 bg-transparent border-0 cursor-pointer"
                  >
                    <Sparkles size={11} />
                    <span>Auto Generate</span>
                  </button>
                </div>
                <div className="relative">
                  <Lock size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required={!editingAdmin}
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder={editingAdmin ? '••••••••' : 'Enter login password'}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-10 py-2.5 text-xs text-slate-900 font-mono focus:outline-hidden focus:border-[#0b4da2] focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 bg-transparent border-0 cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              {/* Company Permissions (Select2 Multiple Select) */}
              <div>
                <Select2MultiSearch
                  label="Permitted Companies (Multiple Select2)"
                  options={companyOptions}
                  values={formAssignedCompanies}
                  onChange={(vals) => setFormAssignedCompanies(vals)}
                  placeholder="Select one or multiple companies for this Master Admin..."
                  searchPlaceholder="Search company by name or ROC..."
                  helpText="Only the selected companies will be visible and manageable by this Master Admin in their panel."
                />
              </div>

              {/* Subscription Plan Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Crown size={14} className="text-amber-500" />
                    <span>Subscription Plan</span>
                  </span>
                  <span className="text-[11px] font-normal text-slate-500">
                    Assign plan package &amp; validity
                  </span>
                </label>
                <div className="relative">
                  <select
                    value={formSubscriptionPackage}
                    onChange={(e) => setFormSubscriptionPackage(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 font-semibold focus:outline-hidden focus:border-[#0b4da2] focus:bg-white focus:ring-2 focus:ring-blue-100 cursor-pointer"
                  >
                    <option value="">No Plan Assigned (Standard Access)</option>
                    {subscriptionPlans.map((plan) => (
                      <option key={plan.plan_key} value={plan.plan_key}>
                        {plan.name} — RM {Number(plan.price || 0).toLocaleString()} / {plan.duration_days || 30} Days {plan.is_popular ? '★ Popular' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                {formSubscriptionPackage && (
                  <div className="mt-2 p-2.5 rounded-lg bg-blue-50/70 border border-blue-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                      <span className="font-bold text-[#0b4da2]">
                        {subscriptionPlans.find((p) => p.plan_key === formSubscriptionPackage)?.name || formSubscriptionPackage}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-slate-600">
                      RM {Number(subscriptionPlans.find((p) => p.plan_key === formSubscriptionPackage)?.price || 0).toLocaleString()} • {subscriptionPlans.find((p) => p.plan_key === formSubscriptionPackage)?.duration_days || 30} Days
                    </span>
                  </div>
                )}
                <p className="text-[10px] text-slate-400 mt-1 m-0">
                  Selecting a plan will automatically apply the subscription and countdown to all assigned companies.
                </p>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Account Status
                </label>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                    <input
                      type="radio"
                      name="status"
                      value="active"
                      checked={formStatus === 'active'}
                      onChange={() => setFormStatus('active')}
                      className="text-[#0b4da2] focus:ring-[#0b4da2]"
                    />
                    <span>Active (Permitted to log in)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                    <input
                      type="radio"
                      name="status"
                      value="inactive"
                      checked={formStatus === 'inactive'}
                      onChange={() => setFormStatus('inactive')}
                      className="text-rose-600 focus:ring-rose-500"
                    />
                    <span>Inactive (Suspended)</span>
                  </label>
                </div>
              </div>

              {/* Notice */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-800 leading-relaxed">
                <strong>Restriction Rule:</strong> Master Administrators are granted full management rights for their permitted companies, but they <strong>cannot create new companies</strong>.
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer bg-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#0b4da2] hover:bg-[#083a7c] text-white text-xs font-bold transition-all shadow-sm cursor-pointer border-0 disabled:opacity-50 flex items-center gap-2"
                >
                  {isLoading && (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  )}
                  <span>{editingAdmin ? 'Save Changes' : 'Create Master Admin'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
              <Trash2 size={24} />
            </div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Delete Master Administrator?
            </h3>
            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              Are you sure you want to permanently delete this Master Admin account? All assigned company permissions for this account will be revoked.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer bg-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteMasterAdmin(deleteConfirmId)}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer border-0 shadow-sm"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Copy Link & Share Master Admin Access */}
      {isCopyModalOpen && copyModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden my-8 animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#072a6b] via-[#093a8e] to-[#0c4da2] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shadow-xs">
                  <CheckCircle2 size={20} className="text-emerald-300" />
                </div>
                <div>
                  <h3 className="text-sm font-bold m-0 leading-tight text-white flex items-center gap-2">
                    <span>Master Admin Portal Link</span>
                    <span className="bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                      Ready to Share
                    </span>
                  </h3>
                  <p className="text-[11px] text-blue-100 m-0 mt-0.5">
                    Direct access link &amp; credentials for @{copyModalData.username}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCopyModalOpen(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer bg-transparent border-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5">
              {/* Direct URL Box */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Link2 size={13} className="text-[#0b4da2]" />
                    <span>Master Admin Direct Login URL</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-medium">Auto-prefills username</span>
                </div>
                
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      readOnly
                      value={getMasterAdminPortalUrl(copyModalData.username)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono text-slate-700 select-all focus:outline-hidden focus:border-[#0b4da2] focus:bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={copyModalLink}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border shrink-0 ${
                      modalCopiedField === 'link'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-[#0b4da2] hover:bg-[#083a7c] text-white border-[#0b4da2] shadow-xs'
                    }`}
                  >
                    {modalCopiedField === 'link' ? (
                      <>
                        <Check size={14} />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                  <a
                    href={getMasterAdminPortalUrl(copyModalData.username)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 border border-slate-300 rounded-xl text-slate-600 hover:text-[#0b4da2] hover:bg-slate-50 transition-colors inline-flex items-center justify-center"
                    title="Open portal in new tab"
                  >
                    <ExternalLink size={15} />
                  </a>
                </div>
              </div>

              {/* Credentials Overview Card */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
                  <span>Account Summary</span>
                  <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Active Status
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-semibold">Full Name</span>
                    <span className="font-bold text-slate-900 truncate block mt-0.5">{copyModalData.name}</span>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-semibold">Username</span>
                    <span className="font-mono font-bold text-[#0b4da2] truncate block mt-0.5">@{copyModalData.username}</span>
                  </div>
                </div>

                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 block font-semibold">Email</span>
                  <span className="font-mono text-slate-700 text-xs block mt-0.5">{copyModalData.email}</span>
                </div>

                {copyModalData.password && (
                  <div className="bg-amber-50/70 border border-amber-200 p-2.5 rounded-lg flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-amber-800 block font-bold">Temporary Password</span>
                      <span className="font-mono text-xs font-bold text-amber-950 mt-0.5 block">
                        {showModalPassword ? copyModalData.password : '••••••••••••'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowModalPassword(!showModalPassword)}
                        className="p-1 text-amber-700 hover:text-amber-900 bg-transparent border-0 cursor-pointer"
                        title={showModalPassword ? 'Hide password' : 'Show password'}
                      >
                        {showModalPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                      <button
                        type="button"
                        onClick={copyModalPassword}
                        className="px-2.5 py-1 bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-md text-[10px] font-bold cursor-pointer transition-colors"
                      >
                        {modalCopiedField === 'password' ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}

                {copyModalData.subscription_package && (
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 font-semibold">Subscription Plan</span>
                    <span className="inline-flex items-center gap-1 bg-blue-50 text-[#0b4da2] border border-blue-200 px-2 py-0.5 rounded-md text-[10px] font-bold">
                      <Crown size={11} className="text-amber-500" />
                      <span>
                        {subscriptionPlans.find((p) => p.plan_key === copyModalData.subscription_package)?.name ||
                          copyModalData.subscription_package}
                      </span>
                    </span>
                  </div>
                )}

                {/* Assigned Companies Preview */}
                <div>
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Permitted Companies ({copyModalData.assigned_companies.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {copyModalData.assigned_companies.length === 0 ? (
                      <span className="text-xs text-slate-400 italic">No companies assigned</span>
                    ) : (
                      copyModalData.assigned_companies.map((code) => {
                        const comp = companies.find((c) => c.id.toLowerCase() === code.toLowerCase());
                        return (
                          <span
                            key={code}
                            className="inline-flex items-center gap-1 bg-white text-slate-800 border border-slate-200 px-2 py-0.5 rounded-md text-[10px] font-semibold shadow-2xs"
                          >
                            <Building2 size={10} className="text-[#0b4da2]" />
                            <span>{comp ? comp.name : code}</span>
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Copy Full Invitation Button */}
              <div>
                <button
                  type="button"
                  onClick={copyModalFullInvitation}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer border flex items-center justify-center gap-2 ${
                    modalCopiedField === 'all'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                  }`}
                >
                  {modalCopiedField === 'all' ? (
                    <>
                      <Check size={14} className="text-emerald-600" />
                      <span>Full Invitation Copied to Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} className="text-slate-600" />
                      <span>Copy Full Invitation Details (For WhatsApp / Email)</span>
                    </>
                  )}
                </button>
              </div>

              {/* Bottom Dismiss */}
              <div className="pt-2 flex justify-end border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCopyModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer border-0"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Status Duration & Transition Schedule Modal */}
      {statusModalAdmin && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#0b4da2] font-bold">
                  <Clock size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-tight">
                    Manage Master Admin Status
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {statusModalAdmin.name} ({statusModalAdmin.username})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatusModalAdmin(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer border-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl gap-1 my-4">
              <button
                type="button"
                onClick={() => setModalMode('instant')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border-0 ${
                  modalMode === 'instant'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 bg-transparent'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${modalInstantStatus === 'active' ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                <span>Instant</span>
              </button>

              <button
                type="button"
                onClick={() => setModalMode('scheduled')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border-0 ${
                  modalMode === 'scheduled'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 bg-transparent'
                }`}
              >
                <Calendar size={14} className={modalMode === 'scheduled' ? 'text-amber-600' : ''} />
                <span>Scheduled</span>
              </button>
            </div>

            {/* MODE 1: Instant Toggle */}
            {modalMode === 'instant' && (
              <div className="space-y-3 py-1">
                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => setModalInstantStatus('active')}
                    className={`p-3.5 rounded-xl border flex items-center justify-center gap-2 cursor-pointer transition-all select-none ${
                      modalInstantStatus === 'active'
                        ? 'border-emerald-500 bg-emerald-50/80 ring-1 ring-emerald-300 text-emerald-950 font-bold shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700 font-medium'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span className="text-xs">Active</span>
                  </div>

                  <div
                    onClick={() => setModalInstantStatus('inactive')}
                    className={`p-3.5 rounded-xl border flex items-center justify-center gap-2 cursor-pointer transition-all select-none ${
                      modalInstantStatus === 'inactive'
                        ? 'border-rose-400 bg-rose-50/80 ring-1 ring-rose-200 text-rose-950 font-bold shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700 font-medium'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                    <span className="text-xs">Inactive</span>
                  </div>
                </div>
              </div>
            )}

            {/* MODE 2: Scheduled Status Change */}
            {modalMode === 'scheduled' && (
              <div className="space-y-3.5 py-1">
                {/* Target Action */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    Action:
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setModalScheduledAction('inactive')}
                      className={`p-2.5 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        modalScheduledAction === 'inactive'
                          ? 'border-rose-400 bg-rose-50 text-rose-800 ring-1 ring-rose-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <UserMinus size={14} className="text-rose-600" />
                      <span>Auto Deactivate</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setModalScheduledAction('active')}
                      className={`p-2.5 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        modalScheduledAction === 'active'
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <UserCheck size={14} className="text-emerald-600" />
                      <span>Auto Activate</span>
                    </button>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    Presets:
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[
                      { label: '+7 Days', days: 7 },
                      { label: '+15 Days', days: 15 },
                      { label: '+30 Days', days: 30 },
                      { label: '+60 Days', days: 60 },
                    ].map((preset) => (
                      <button
                        key={preset.days}
                        type="button"
                        onClick={() => {
                          const target = new Date();
                          target.setDate(target.getDate() + preset.days);
                          const yyyy = target.getFullYear();
                          const mm = String(target.getMonth() + 1).padStart(2, '0');
                          const dd = String(target.getDate()).padStart(2, '0');
                          setModalScheduledDate(`${yyyy}-${mm}-${dd}`);
                          setModalScheduledTime('23:59');
                        }}
                        className="flex-1 py-1.5 px-2 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 border border-slate-200 text-[11px] font-bold transition-all cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Specific Date & Time Input */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      Date:
                    </label>
                    <input
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      value={modalScheduledDate}
                      onChange={(e) => setModalScheduledDate(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 font-semibold focus:outline-none focus:border-blue-500 focus:bg-white transition-all cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700">
                      Time:
                    </label>
                    <input
                      type="time"
                      value={modalScheduledTime}
                      onChange={(e) => setModalScheduledTime(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 font-semibold focus:outline-none focus:border-blue-500 focus:bg-white transition-all cursor-pointer"
                    />
                  </div>
                </div>

                {/* Live Countdown Preview Banner */}
                {modalScheduledDate && (() => {
                  const targetStr = `${modalScheduledDate} ${modalScheduledTime || '23:59'}:00`;
                  const cd = getCountdownInfo(targetStr, modalScheduledAction);
                  if (cd.status === 'none') return null;
                  const isAutoActive = modalScheduledAction === 'active';
                  return (
                    <div
                      className={`p-3 rounded-xl border flex items-center justify-between transition-all shadow-2xs ${
                        isAutoActive
                          ? 'bg-emerald-50/70 border-emerald-300'
                          : 'bg-amber-50/70 border-amber-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Clock size={16} className={isAutoActive ? 'text-emerald-700 animate-pulse' : 'text-amber-700 animate-pulse'} />
                        <div>
                          <div className="text-[10px] font-bold text-slate-600 uppercase">
                            Countdown Preview:
                          </div>
                          <div className="text-xs font-mono font-bold text-slate-900">
                            {cd.label || 'Calculating...'}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                          isAutoActive
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-600 text-white'
                        }`}
                      >
                        {isAutoActive ? 'Auto Activates' : 'Auto Deactivates'}
                      </span>
                    </div>
                  );
                })()}

                {/* Existing Schedule Notice with Live Countdown */}
                {statusModalAdmin.status_scheduled_date && (
                  (() => {
                    const existingCd = getCountdownInfo(
                      statusModalAdmin.status_scheduled_date,
                      statusModalAdmin.status_scheduled_action
                    );
                    const isExistingAutoActive = statusModalAdmin.status_scheduled_action === 'active';
                    return (
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                        <div className="text-[11px] text-slate-600">
                          <span className="font-bold text-slate-800">Current Schedule:</span>{' '}
                          {new Date(statusModalAdmin.status_scheduled_date).toLocaleString()} (
                          {isExistingAutoActive ? 'Activate' : 'Deactivate'})
                          {existingCd.label && (
                            <span className="ml-1.5 font-mono font-bold text-slate-900">
                              [{existingCd.label}]
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={handleClearSchedule}
                          disabled={isSavingStatus}
                          className="text-[11px] font-bold text-rose-600 hover:text-rose-800 hover:underline cursor-pointer border-0 bg-transparent disabled:opacity-50"
                        >
                          Clear
                        </button>
                      </div>
                    );
                  })()
                )}
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 mt-4">
              <button
                type="button"
                onClick={() => setStatusModalAdmin(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer border-0"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveStatusModal}
                disabled={isSavingStatus}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#0b4da2] hover:bg-[#083a7c] transition-all shadow-sm cursor-pointer border-0 disabled:opacity-50"
              >
                {isSavingStatus ? 'Saving...' : 'Apply Status'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extend Plan Duration Modal */}
      {extendModalAdmin && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                  <CalendarPlus size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-tight">
                    Extend Master Admin Plan Duration
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {extendModalAdmin.name} (@{extendModalAdmin.username})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExtendModalAdmin(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer border-0 bg-transparent"
              >
                <X size={18} />
              </button>
            </div>

            <div className="py-4 space-y-4">
              {/* Current Status Overview */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Current Package:</span>
                  <span className="font-bold text-slate-800">
                    {subscriptionPlans.find((p) => p.plan_key === extendModalAdmin.subscription_package)?.name ||
                      extendModalAdmin.subscription_package ||
                      'No package'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Current Expiration:</span>
                  <span className="font-mono font-bold text-slate-900">
                    {extendModalAdmin.subscription_ends_at
                      ? new Date(extendModalAdmin.subscription_ends_at).toLocaleString()
                      : 'Not Set'}
                  </span>
                </div>
                {extendModalAdmin.subscription_ends_at && (() => {
                  const currCd = getPlanCountdownInfo(extendModalAdmin.subscription_ends_at);
                  return (
                    <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-200/60">
                      <span className="text-slate-500 font-medium">Status / Countdown:</span>
                      <span className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold ${currCd.color}`}>
                        {currCd.isExpired ? 'Expired' : currCd.label}
                      </span>
                    </div>
                  );
                })()}
              </div>

              {/* Package Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Subscription Package / Tier
                </label>
                <select
                  value={extendPlanPackage}
                  onChange={(e) => setExtendPlanPackage(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">No Plan / Keep Custom</option>
                  {subscriptionPlans.map((plan) => (
                    <option key={plan.plan_key} value={plan.plan_key}>
                      {plan.name} ({plan.duration_days ? `${plan.duration_days} Days` : 'Plan'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Mode Switch: Add Days vs Exact Target Date */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Extension Method
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setExtensionMode('days')}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      extensionMode === 'days'
                        ? 'bg-[#0b4da2] text-white border-[#0b4da2] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Add Days / Presets
                  </button>
                  <button
                    type="button"
                    onClick={() => setExtensionMode('date')}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      extensionMode === 'date'
                        ? 'bg-[#0b4da2] text-white border-[#0b4da2] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Exact Date &amp; Time
                  </button>
                </div>
              </div>

              {extensionMode === 'days' ? (
                <>
                  {/* Presets */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Quick Extension Presets
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {EXTENSION_PRESETS.map((preset) => (
                        <button
                          key={preset.days}
                          type="button"
                          onClick={() => setExtensionDays(preset.days)}
                          className={`py-2 px-1 rounded-lg text-xs font-bold transition-all cursor-pointer border flex flex-col items-center justify-center ${
                            extensionDays === preset.days
                              ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50 hover:border-amber-300'
                          }`}
                        >
                          <span>{preset.label}</span>
                          <span className="text-[9px] font-normal opacity-80">{preset.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Days Input */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Or Custom Days to Add
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        max="3650"
                        value={extensionDays || ''}
                        onChange={(e) => setExtensionDays(Math.max(1, parseInt(e.target.value) || 0))}
                        placeholder="e.g. 45"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:ring-2 focus:ring-blue-100 font-mono"
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">
                        Days
                      </span>
                    </div>
                  </div>

                  {/* Extension Base Option (if active and in future) */}
                  {extendModalAdmin.subscription_ends_at &&
                    new Date(extendModalAdmin.subscription_ends_at).getTime() > Date.now() && (
                      <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-200 text-xs space-y-2">
                        <span className="font-bold text-blue-900 block">Extension Starting Point:</span>
                        <div className="space-y-1.5">
                          <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                            <input
                              type="radio"
                              name="extensionBase"
                              checked={extensionBase === 'from_current'}
                              onChange={() => setExtensionBase('from_current')}
                              className="text-[#0b4da2]"
                            />
                            <span>Add to existing expiration date (keeps unused days)</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                            <input
                              type="radio"
                              name="extensionBase"
                              checked={extensionBase === 'from_today'}
                              onChange={() => setExtensionBase('from_today')}
                              className="text-[#0b4da2]"
                            />
                            <span>Reset and extend from today</span>
                          </label>
                        </div>
                      </div>
                    )}
                </>
              ) : (
                /* Date & Time Picker */
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      New Expiry Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={customTargetDate}
                      onChange={(e) => setCustomTargetDate(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Expiry Time
                    </label>
                    <input
                      type="time"
                      value={customTargetTime}
                      onChange={(e) => setCustomTargetTime(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>
              )}

              {/* Live Preview Box */}
              {(() => {
                const previewDate = calculatePreviewEndDate();
                const diffMs = previewDate.getTime() - Date.now();
                const totalSecs = Math.max(0, Math.floor(diffMs / 1000));
                const totalDays = Math.floor(totalSecs / 86400);

                return (
                  <div className="p-3.5 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl border border-emerald-300 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-900 text-xs font-bold">
                      <Sparkles size={14} className="text-emerald-600" />
                      <span>New Expiration Preview</span>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-600">New End Date:</span>
                      <span className="font-mono font-extrabold text-emerald-800 text-sm">
                        {previewDate.toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        {previewDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">Total Days Remaining:</span>
                      <span className="font-mono font-bold text-slate-900">
                        ~{totalDays} days from now
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setExtendModalAdmin(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer bg-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveExtendPlan}
                disabled={isSavingExtension}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50 transition-all cursor-pointer shadow-xs border-0"
              >
                {isSavingExtension ? (
                  <>
                    <RotateCcw size={14} className="animate-spin" />
                    <span>Applying...</span>
                  </>
                ) : (
                  <>
                    <CalendarPlus size={14} />
                    <span>Apply &amp; Extend Duration</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Card Priority & Customization Modal */}
      <CardPriorityModal
        isOpen={isCardModalOpen}
        onClose={() => setIsCardModalOpen(false)}
        cards={cards}
        onSave={handleSaveCards}
        onReset={handleResetCards}
        pageTitle="Master Admin Permissions"
      />
    </div>
  );
}
