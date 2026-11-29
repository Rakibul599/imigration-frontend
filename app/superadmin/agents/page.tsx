'use client';

import { Suspense, useEffect, useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit2,
  Eye,
  FileText,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  User,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import CardPriorityModal from '@/components/CardPriorityModal';
import { DynamicCardIcon } from '@/components/DynamicCardIcon';
import {
  PageStatCardConfig,
  getStoredPageCards,
  saveStoredPageCards,
  resetStoredPageCards,
} from '@/lib/pageCardStorage';
import {
  AgentRecord,
  fetchAgents,
  createAgent,
  updateAgent,
  deleteAgent,
} from '@/lib/agentStorage';
import { getFileUrl, fetchWorkingSectors, WorkingSector, fetchCustomers, CustomerRecord } from '@/lib/customerStorage';
import { Company } from '@/lib/companies';
import { getStoredCompanies, fetchCompaniesFromBackend } from '@/lib/companyStorage';
import { ProgramRecord, fetchPrograms, getStoredPrograms } from '@/lib/programStorage';
import {
  useDashboardCardDesign,
  useCardAnimationSettings,
  getServiceCardAnimationClass,
  getServiceCardAnimationStyle,
} from '@/lib/themeSettings';

const DEFAULT_AGENT_CARDS: PageStatCardConfig[] = [
  { id: 'total_agents', title: 'Total Agent', icon: 'Users', order_num: 1 },
  { id: 'active_agents', title: 'Total Active Agent', icon: 'CheckCircle2', order_num: 2 },
  { id: 'inactive_agents', title: 'Total Inactive Agent', icon: 'Clock', order_num: 3 },
  { id: 'active_agent_customers', title: 'Total Active Customer', icon: 'UserCheck', order_num: 4 },
  { id: 'inactive_agent_customers', title: 'Total Inactive Customer', icon: 'UserX', order_num: 5 },
];

function SuperAdminAgentManagementPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const rootPath = pathname.startsWith('/masteradmin') ? '/masteradmin' : '/superadmin';

  const tabParam = searchParams.get('tab');
  const statusParam = searchParams.get('status');
  const viewParam = searchParams.get('view');

  const cardDesign = useDashboardCardDesign();
  const isGlass = cardDesign === 'glassmorphism';
  const {
    animation: cardAnimation,
    duration: cardDuration,
    stagger: cardStagger,
    animTriggerKey,
  } = useCardAnimationSettings();

  const isOnlyListView = searchParams.get('view') === 'only_list';

  const [agents, setAgents] = useState<AgentRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Tab Switching
  const [activeTab, setActiveTab] = useState<'agents' | 'customers'>(
    tabParam === 'customers' ? 'customers' : 'agents'
  );

  // Filters for Agents
  const [searchTerm, setSearchTerm] = useState('');
  const [agentStatusFilter, setAgentStatusFilter] = useState<'all' | 'active' | 'inactive'>((statusParam as any) || 'all');

  // Filters for Customers
  const [customerSearchTerm, setCustomerSearchTerm] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [notification, setNotification] = useState<{ type: 'success' | 'info' | 'error'; message: string } | null>(null);

  // Manage Cards Modal State
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [cards, setCards] = useState<PageStatCardConfig[]>(DEFAULT_AGENT_CARDS);

  // Modals state
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentRecord | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Copied phone tooltip state
  const [copiedPhoneId, setCopiedPhoneId] = useState<number | null>(null);

  // Photo upload ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Dropdown data
  const [companies, setCompanies] = useState<Company[]>([]);
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [sectors, setSectors] = useState<WorkingSector[]>([]);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    leaving_address: '',
    company_id: '',
    company_name: '',
    program_id: '',
    program_name: '',
    sector: '',
    year: '',
    notes: '',
    image: '',
    status: 'active',
  });

  // Sync URL params
  useEffect(() => {
    if (tabParam === 'customers') {
      setActiveTab('customers');
    } else if (tabParam === 'agents') {
      setActiveTab('agents');
    }
    if (statusParam && (statusParam === 'all' || statusParam === 'active' || statusParam === 'inactive')) {
      setAgentStatusFilter(statusParam as any);
    }
  }, [tabParam, statusParam]);

  // Load companies, programs, sectors
  useEffect(() => {
    Promise.all([
      fetchCompaniesFromBackend().catch(() => getStoredCompanies()),
      fetchPrograms().catch(() => getStoredPrograms()),
      fetchWorkingSectors().catch(() => []),
    ]).then(([comps, progs, secs]) => {
      setCompanies(comps);
      setPrograms(progs);
      setSectors(secs);
    });
  }, []);

  // Year options: past 3 years to future 4 years
  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(() => {
    const list: number[] = [];
    for (let y = currentYear - 3; y <= currentYear + 4; y++) {
      list.push(y);
    }
    return list;
  }, [currentYear]);

  // Sector options
  const sectorOptions = useMemo(() => {
    const set = new Set<string>();
    sectors.forEach((s) => {
      if (s.name) set.add(s.name);
    });
    return Array.from(set);
  }, [sectors]);

  // Load cards layout
  useEffect(() => {
    const stored = getStoredPageCards('agents_cards_v4', DEFAULT_AGENT_CARDS);
    setCards(stored);

    const handleCardsUpdate = (e: any) => {
      setCards(e.detail || getStoredPageCards('agents_cards_v4', DEFAULT_AGENT_CARDS));
    };
    window.addEventListener('superadmin_cards_update_agents_cards_v4', handleCardsUpdate);
    return () => window.removeEventListener('superadmin_cards_update_agents_cards_v4', handleCardsUpdate);
  }, []);

  const handleSaveCards = (updated: PageStatCardConfig[]) => {
    const saved = saveStoredPageCards('agents_cards_v4', updated);
    setCards(saved);
    showToast('success', 'Cards priority and labels updated successfully.');
  };

  const handleResetCards = () => {
    const reset = resetStoredPageCards('agents_cards_v4', DEFAULT_AGENT_CARDS);
    setCards(reset);
    showToast('info', 'Cards reset to default layout.');
  };

  // Fetch agents and customers data
  const loadAgentsData = async () => {
    setLoading(true);
    try {
      const [agentsData, custsData] = await Promise.all([
        fetchAgents(),
        fetchCustomers().catch(() => []),
      ]);
      setAgents(agentsData || []);
      setCustomers(custsData || []);
    } catch (err: any) {
      console.error('Failed to load agent directory:', err);
      showToast('error', 'Failed to load agent directory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgentsData();
  }, []);

  const showToast = (type: 'success' | 'info' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3500);
  };

  // Customers referred by agents
  const agentCustomers = useMemo(() => {
    const agentIdsSet = new Set(agents.map((a) => String(a.id)));
    const agentNamesSet = new Set(agents.map((a) => a.name.toLowerCase()));

    return customers.filter((c) => {
      if (c.agent_id && agentIdsSet.has(String(c.agent_id))) return true;
      if (c.agent_name && agentNamesSet.has(c.agent_name.toLowerCase())) return true;
      return false;
    });
  }, [agents, customers]);

  // Card stats computation
  const totalAgentsCount = agents.length;
  const activeAgentsCount = agents.filter((a) => ((a as any).status || 'active').toLowerCase() === 'active').length;
  const inactiveAgentsCount = agents.filter((a) => ((a as any).status || '').toLowerCase() === 'inactive').length;
  const totalCustomersCount = agentCustomers.length;
  const activeCustomersCount = agentCustomers.filter((c) => (c.status || '').toLowerCase() === 'active').length;
  const inactiveCustomersCount = agentCustomers.filter((c) => (c.status || '').toLowerCase() !== 'active').length;

  const getMetricValue = (cardId: string) => {
    switch (cardId) {
      case 'total_agents':
        return totalAgentsCount;
      case 'active_agents':
        return activeAgentsCount;
      case 'inactive_agents':
        return inactiveAgentsCount;
      case 'active_agent_customers':
        return activeCustomersCount;
      case 'inactive_agent_customers':
        return inactiveCustomersCount;
      case 'total_agent_customers':
        return totalCustomersCount;
      default:
        return 0;
    }
  };

  // Card Click: filters the view right on this page
  const handleCardClick = (cardId: string) => {
    switch (cardId) {
      case 'total_agents':
        setActiveTab('agents');
        setAgentStatusFilter('all');
        break;
      case 'active_agents':
        setActiveTab('agents');
        setAgentStatusFilter('active');
        break;
      case 'inactive_agents':
        setActiveTab('agents');
        setAgentStatusFilter('inactive');
        break;
      case 'active_agent_customers':
        setActiveTab('customers');
        setCustomerStatusFilter('active');
        break;
      case 'inactive_agent_customers':
        setActiveTab('customers');
        setCustomerStatusFilter('inactive');
        break;
      case 'total_agent_customers':
        setActiveTab('customers');
        setCustomerStatusFilter('all');
        break;
    }
  };

  // Card Double Click: opens dedicated list view page where only that card's data is displayed (no cards)
  const handleCardDoubleClick = (cardId: string) => {
    switch (cardId) {
      case 'total_agents':
        router.push(`${rootPath}/agents?view=only_list&tab=agents&status=all`);
        break;
      case 'active_agents':
        router.push(`${rootPath}/agents?view=only_list&tab=agents&status=active`);
        break;
      case 'inactive_agents':
        router.push(`${rootPath}/agents?view=only_list&tab=agents&status=inactive`);
        break;
      case 'active_agent_customers':
        router.push(`${rootPath}/agents?view=only_list&tab=customers&status=active`);
        break;
      case 'inactive_agent_customers':
        router.push(`${rootPath}/agents?view=only_list&tab=customers&status=inactive`);
        break;
      case 'total_agent_customers':
        router.push(`${rootPath}/agents?view=only_list&tab=customers&status=all`);
        break;
    }
  };

  // Filtered agents
  const filteredAgents = useMemo(() => {
    return agents.filter((agent) => {
      const status = ((agent as any).status || 'active').toLowerCase();
      if (agentStatusFilter !== 'all' && status !== agentStatusFilter) return false;

      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      const matchName = agent.name?.toLowerCase().includes(term);
      const matchPhone = agent.phone?.toLowerCase().includes(term);
      const matchAddress = agent.leaving_address?.toLowerCase().includes(term);
      const matchNotes = agent.notes?.toLowerCase().includes(term);
      const matchComp = agent.company_name?.toLowerCase().includes(term);
      return matchName || matchPhone || matchAddress || matchNotes || matchComp;
    });
  }, [agents, searchTerm, agentStatusFilter]);

  // Filtered Agent Customers
  const filteredAgentCustomers = useMemo(() => {
    return agentCustomers.filter((cust) => {
      const status = (cust.status || 'active').toLowerCase();
      if (customerStatusFilter !== 'all' && status !== customerStatusFilter) return false;
      if (customerSearchTerm.trim()) {
        const q = customerSearchTerm.toLowerCase();
        const matchName = (cust.full_name || (cust as any).name || '').toLowerCase().includes(q);
        const matchPassport = (cust.passport_no || (cust as any).passport || '').toLowerCase().includes(q);
        const matchCode = ((cust as any).customer_code || '').toLowerCase().includes(q);
        const matchComp = ((cust as any).company_name || cust.company_id || '').toLowerCase().includes(q);
        const matchAgent = (cust.agent_name || '').toLowerCase().includes(q);
        const matchPhone = (cust.phone || '').toLowerCase().includes(q);
        if (!matchName && !matchPassport && !matchCode && !matchComp && !matchAgent && !matchPhone) return false;
      }
      return true;
    });
  }, [agentCustomers, customerStatusFilter, customerSearchTerm]);

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingAgent(null);
    setFormData({
      name: '',
      phone: '',
      leaving_address: '',
      company_id: '',
      company_name: '',
      program_id: '',
      program_name: '',
      sector: '',
      year: '',
      notes: '',
      image: '',
      status: 'active',
    });
    setIsAddEditModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (agent: AgentRecord) => {
    setEditingAgent(agent);
    setFormData({
      name: agent.name || '',
      phone: agent.phone || '',
      leaving_address: agent.leaving_address || '',
      company_id: agent.company_id || '',
      company_name: agent.company_name || '',
      program_id: agent.program_id || '',
      program_name: agent.program_name || '',
      sector: agent.sector || '',
      year: agent.year || '',
      notes: agent.notes || '',
      image: agent.image || '',
      status: (agent as any).status || 'active',
    });
    setIsAddEditModalOpen(true);
  };

  // Image Upload Handler
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        showToast('error', 'Image size must be less than 2MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setFormData((prev) => ({ ...prev, image: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle Save (Create or Update)
  const handleSaveAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast('error', 'Agent Name is required');
      return;
    }
    if (!formData.phone.trim()) {
      showToast('error', 'Phone Number is required');
      return;
    }

    setIsSubmitting(true);
    const selectedComp = companies.find((c) => c.id === formData.company_id);
    const selectedProg = programs.find((p) => String(p.id) === formData.program_id);

    try {
      if (editingAgent) {
        const updated = await updateAgent(editingAgent.id, {
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          leaving_address: formData.leaving_address.trim() || undefined,
          company_id: formData.company_id || undefined,
          company_name: selectedComp?.name || formData.company_name || undefined,
          program_id: formData.program_id || undefined,
          program_name: selectedProg?.name || formData.program_name || undefined,
          sector: formData.sector || undefined,
          year: formData.year || undefined,
          notes: formData.notes.trim() || undefined,
          image: formData.image || undefined,
          ...(formData.status ? { status: formData.status } : {}),
        } as any);
        setAgents((prev) => prev.map((a) => (a.id === editingAgent.id ? updated : a)));
        showToast('success', `Agent "${updated.name}" updated successfully`);
      } else {
        const created = await createAgent({
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          leaving_address: formData.leaving_address.trim() || undefined,
          company_id: formData.company_id || undefined,
          company_name: selectedComp?.name || undefined,
          program_id: formData.program_id || undefined,
          program_name: selectedProg?.name || undefined,
          sector: formData.sector || undefined,
          year: formData.year || undefined,
          notes: formData.notes.trim() || undefined,
          image: formData.image || undefined,
          ...(formData.status ? { status: formData.status } : {}),
        } as any);
        setAgents((prev) => [created, ...prev]);
        showToast('success', `Agent "${created.name}" created successfully`);
      }
      setIsAddEditModalOpen(false);
    } catch (err: any) {
      showToast('error', err.message || 'Operation failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Delete
  const handleDeleteAgent = async (id: number) => {
    try {
      await deleteAgent(id);
      setAgents((prev) => prev.filter((a) => a.id !== id));
      setDeleteConfirmId(null);
      showToast('info', 'Agent record was successfully deleted.');
    } catch (err: any) {
      showToast('error', err.message || 'Failed to delete agent');
    }
  };

  // Copy phone number to clipboard
  const handleCopyPhone = (id: number, phoneStr: string) => {
    navigator.clipboard.writeText(phoneStr);
    setCopiedPhoneId(id);
    setTimeout(() => setCopiedPhoneId(null), 2000);
  };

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
            <Users size={16} className="text-blue-600 shrink-0" />
          )}
          <span>{notification.message}</span>
          <button
            onClick={() => setNotification(null)}
            className="ml-2 text-slate-400 hover:text-slate-700 bg-transparent border-0 cursor-pointer p-0.5"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#072a6b] via-[#093a8e] to-[#0c4da2] text-white rounded-2xl p-6 sm:p-7 shadow-sm relative overflow-hidden">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-yellow-400/20 text-yellow-300 border border-yellow-400/30 text-[10px] font-bold tracking-wider px-2.5 py-0.5 rounded-full uppercase mb-2">
              <ShieldCheck size={12} className="text-yellow-400" />
              <span>Super Administrator Master Registry</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white m-0">
              Agent Management Directory
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap sm:flex-nowrap">
            {isOnlyListView && (
              <button
                type="button"
                onClick={() => router.push(`${rootPath}/agents`)}
                className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs px-3.5 py-2.5 rounded-xl border border-white/20 transition-all cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft size={14} />
                <span>Back to Agents Overview</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCardModalOpen(true)}
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs px-3.5 py-2.5 rounded-xl border border-white/20 transition-all cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal size={14} />
              <span>Manage Cards</span>
            </button>

            <button
              onClick={loadAgentsData}
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs px-3.5 py-2.5 rounded-xl border border-white/20 transition-all cursor-pointer whitespace-nowrap"
              title="Refresh agent directory"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <Link
              href={`${rootPath}/agents/create`}
              className="inline-flex items-center gap-2 bg-[#22a34a] hover:bg-[#1b843c] text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm transition-all no-underline whitespace-nowrap"
            >
              <Plus size={16} />
              <span>Create Agent</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4 CARDS PER ROW (SHOWN ON MAIN OVERVIEW, HIDDEN ON DEDICATED ONLY-LIST VIEW) */}
      {/* ========================================================================= */}
      {!isOnlyListView && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-in fade-in duration-200">
          {cards.map((card, index) => {
            const isFilterActive =
              (card.id === 'total_agents' && activeTab === 'agents' && agentStatusFilter === 'all') ||
              (card.id === 'active_agents' && activeTab === 'agents' && agentStatusFilter === 'active') ||
              (card.id === 'inactive_agents' && activeTab === 'agents' && agentStatusFilter === 'inactive') ||
              (card.id === 'active_agent_customers' && activeTab === 'customers' && customerStatusFilter === 'active') ||
              (card.id === 'inactive_agent_customers' && activeTab === 'customers' && customerStatusFilter === 'inactive') ||
              (card.id === 'total_agent_customers' && activeTab === 'customers');

            return (
              <div
                key={`${card.id}-${cardAnimation}-${animTriggerKey}-${isGlass ? 'glass' : 'default'}`}
                onClick={() => handleCardClick(card.id)}
                onDoubleClick={() => handleCardDoubleClick(card.id)}
                title="Single click to filter • Double click to view full list page"
                className={`admin-stat-card cursor-pointer select-none group ${getServiceCardAnimationClass(cardAnimation, index)} ${
                  isFilterActive
                    ? 'bg-blue-50/40 border-indigo-400 ring-2 ring-indigo-500/20 shadow-sm rounded-2xl p-5'
                    : isGlass
                    ? 'dashboard-card-glass rounded-2xl p-5 transition-all flex flex-col justify-between min-h-[120px]'
                    : 'bg-white border border-slate-200 hover:border-indigo-400 hover:shadow-md rounded-2xl p-5 shadow-xs transition-all flex flex-col justify-between min-h-[120px]'
                }`}
                style={getServiceCardAnimationStyle(index, cardDuration, cardStagger)}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider m-0">
                      {card.title}
                    </h3>
                  </div>
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                      card.id === 'active_agents'
                        ? 'bg-emerald-50 text-emerald-600'
                        : card.id === 'inactive_agents'
                        ? 'bg-rose-50 text-rose-600'
                        : card.id === 'inactive_agent_customers'
                        ? 'bg-amber-50 text-amber-600'
                        : card.id === 'active_agent_customers' || card.id === 'total_agent_customers'
                        ? 'bg-blue-50 text-blue-600'
                        : 'bg-indigo-50 text-indigo-600'
                    }`}
                  >
                    <DynamicCardIcon icon={card.icon} size={18} />
                  </div>
                </div>

                <div className="mt-4 flex items-baseline justify-between">
                  <span className="text-2xl font-black font-mono tracking-tight text-slate-900">
                    {getMetricValue(card.id)}
                  </span>
                  <span className="text-indigo-600 font-bold opacity-0 group-hover:opacity-100 transition-opacity text-xs whitespace-nowrap">
                    Double click ↗
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TABS & TABLE (ALWAYS VISIBLE BELOW CARDS) */}
      {/* ========================================================================= */}
      <div className="space-y-6">
        {/* Top Switcher: Agents List vs Agent Customer */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-2.5 sm:p-3 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none py-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('agents');
                if (isOnlyListView) {
                  router.replace(`${rootPath}/agents?view=only_list&tab=agents`, { scroll: false });
                } else {
                  router.replace(`${rootPath}/agents`, { scroll: false });
                }
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                activeTab === 'agents'
                  ? 'bg-gradient-to-r from-[#072a6b] via-[#093a8e] to-[#0c4da2] text-white border-transparent shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
              }`}
            >
              <Users size={14} />
              <span>Agents List</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  activeTab === 'agents' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {totalAgentsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('customers');
                if (isOnlyListView) {
                  router.replace(`${rootPath}/agents?view=only_list&tab=customers`, { scroll: false });
                } else {
                  router.replace(`${rootPath}/agents?tab=customers`, { scroll: false });
                }
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                activeTab === 'customers'
                  ? 'bg-gradient-to-r from-[#072a6b] via-[#093a8e] to-[#0c4da2] text-white border-transparent shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
              }`}
            >
              <UserCheck size={14} />
              <span>Agent Customers</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                  activeTab === 'customers' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {totalCustomersCount}
              </span>
            </button>
          </div>
        </div>

        {/* TAB 1: AGENTS LIST VIEW */}
          {activeTab === 'agents' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden animate-in fade-in duration-200">
              {/* Table Toolbar */}
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Status Tabs */}
                  <button
                    type="button"
                    onClick={() => setAgentStatusFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      agentStatusFilter === 'all'
                        ? 'bg-[#0b4da2] text-white border-[#0b4da2]'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    All ({totalAgentsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgentStatusFilter('active')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      agentStatusFilter === 'active'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Active ({activeAgentsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgentStatusFilter('inactive')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      agentStatusFilter === 'inactive'
                        ? 'bg-slate-700 text-white border-slate-700'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Inactive ({inactiveAgentsCount})
                  </button>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search agents..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:bg-white"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 bg-transparent border-0 cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* Agents Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-4 w-12 text-center">#</th>
                      <th className="py-3 px-4">Agent Profile</th>
                      <th className="py-3 px-4">Phone / WhatsApp</th>
                      <th className="py-3 px-4">Notes / Remarks</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400">
                          <RefreshCw size={24} className="animate-spin mx-auto text-[#0b4da2] mb-2" />
                          <p className="text-xs font-semibold m-0">Loading agent directory...</p>
                        </td>
                      </tr>
                    ) : filteredAgents.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400">
                          <Users size={36} className="mx-auto text-slate-300 mb-2" />
                          <p className="text-sm font-semibold text-slate-600 m-0">No Agents Found</p>
                          <p className="text-xs text-slate-400 mt-1">
                            {searchTerm ? 'No agents match your search query.' : 'No recruitment agents registered yet.'}
                          </p>
                        </td>
                      </tr>
                    ) : (
                      filteredAgents.map((agent, index) => {
                        const rawPhone = agent.phone ? agent.phone.replace(/[^0-9]/g, '') : '';
                        const isActive = ((agent as any).status || 'active').toLowerCase() === 'active';

                        return (
                          <tr key={agent.id} className="hover:bg-blue-50/40 transition-colors">
                            <td className="py-3.5 px-4 text-center text-xs text-slate-400 font-mono">
                              {index + 1}
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full overflow-hidden border border-slate-200 bg-slate-100 shrink-0 flex items-center justify-center shadow-2xs">
                                  {agent.image ? (
                                    <img
                                      src={getFileUrl(agent.image)}
                                      alt={agent.name}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <div className="w-full h-full bg-blue-50 text-[#0b4da2] font-bold flex items-center justify-center text-xs">
                                      {agent.name ? agent.name.charAt(0).toUpperCase() : 'A'}
                                    </div>
                                  )}
                                </div>
                                <div>
                                  <span className="font-bold text-slate-900 block leading-tight text-xs">
                                    {agent.name}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    Agent ID #{agent.id}
                                  </span>
                                  {(agent.company_name || agent.program_name || agent.sector || agent.year) && (
                                    <div className="flex flex-wrap items-center gap-1 mt-1">
                                      {agent.company_name && (
                                        <span className="inline-flex items-center text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">
                                          {agent.company_name}
                                        </span>
                                      )}
                                      {agent.program_name && (
                                        <span className="inline-flex items-center text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                                          {agent.program_name}
                                        </span>
                                      )}
                                      {agent.sector && (
                                        <span className="inline-flex items-center text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                          {agent.sector}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <a
                                  href={`tel:${agent.phone}`}
                                  className="font-mono text-xs font-semibold text-slate-800 hover:text-[#0b4da2] transition-colors"
                                >
                                  {agent.phone}
                                </a>

                                {rawPhone && (
                                  <a
                                    href={`https://wa.me/${rawPhone}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="p-1 rounded text-emerald-600 hover:bg-emerald-50 transition-colors"
                                    title="Chat on WhatsApp"
                                  >
                                    <MessageSquare size={13} />
                                  </a>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleCopyPhone(agent.id, agent.phone)}
                                  className="text-slate-400 hover:text-slate-700 p-1 rounded hover:bg-slate-100 transition-colors cursor-pointer bg-transparent border-0"
                                  title="Copy Phone Number"
                                >
                                  {copiedPhoneId === agent.id ? (
                                    <Check size={13} className="text-emerald-600" />
                                  ) : (
                                    <Copy size={13} />
                                  )}
                                </button>
                              </div>
                              {agent.leaving_address && (
                                <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-1 max-w-xs" title={agent.leaving_address}>
                                  <MapPin size={11} className="text-slate-400 shrink-0" />
                                  <span className="truncate">{agent.leaving_address}</span>
                                </div>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="text-xs text-slate-600 max-w-lg leading-relaxed">
                                {agent.notes ? (
                                  <span>{agent.notes}</span>
                                ) : (
                                  <span className="text-slate-400 italic">No notes recorded</span>
                                )}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 text-center">
                              {isActive ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                  Inactive
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveTab('customers');
                                    setCustomerSearchTerm(agent.name);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 hover:bg-emerald-50 border border-emerald-200 transition-all cursor-pointer bg-white"
                                  title="View Agent Wise Customers"
                                >
                                  <Users size={12} />
                                  <span>Customers</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(agent)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#0b4da2] hover:bg-blue-50 border border-blue-200 transition-all cursor-pointer bg-white"
                                  title="Edit Agent"
                                >
                                  <Edit2 size={12} />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmId(agent.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 transition-all cursor-pointer bg-white"
                                  title="Delete Agent"
                                >
                                  <Trash2 size={12} />
                                  <span>Delete</span>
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
          )}

          {/* TAB 2: AGENT CUSTOMERS VIEW */}
          {activeTab === 'customers' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Filter Tabs & Search Bar */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4 shadow-2xs space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
                    <button
                      type="button"
                      onClick={() => setCustomerStatusFilter('all')}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        customerStatusFilter === 'all'
                          ? 'bg-[#0b4da2] text-white border-[#0b4da2] shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
                      }`}
                    >
                      <Users size={14} />
                      <span>All Customers</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        customerStatusFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                      }`}>
                        {totalCustomersCount}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCustomerStatusFilter('active')}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        customerStatusFilter === 'active'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
                      }`}
                    >
                      <CheckCircle2 size={14} className={customerStatusFilter === 'active' ? 'text-white' : 'text-emerald-600'} />
                      <span>Active Customers</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        customerStatusFilter === 'active' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {activeCustomersCount}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCustomerStatusFilter('inactive')}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        customerStatusFilter === 'inactive'
                          ? 'bg-slate-700 text-white border-slate-700 shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200/90'
                      }`}
                    >
                      <Clock size={14} className={customerStatusFilter === 'inactive' ? 'text-white' : 'text-slate-500'} />
                      <span>Inactive Customers</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        customerStatusFilter === 'inactive' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                      }`}>
                        {inactiveCustomersCount}
                      </span>
                    </button>
                  </div>

                  <div className="relative w-full sm:w-72">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search customers by name, agent..."
                      value={customerSearchTerm}
                      onChange={(e) => setCustomerSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-[#0b4da2] text-xs bg-slate-50/50"
                    />
                    {customerSearchTerm && (
                      <button
                        type="button"
                        onClick={() => setCustomerSearchTerm('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 bg-transparent border-0 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Agent Customers Table */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs min-w-[850px]">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                        <th className="py-3.5 px-4 w-16 text-center">#</th>
                        <th className="py-3.5 px-4">Worker Name &amp; Code</th>
                        <th className="py-3.5 px-4">Company</th>
                        <th className="py-3.5 px-4">Assigned Agent</th>
                        <th className="py-3.5 px-4">Passport</th>
                        <th className="py-3.5 px-4 text-center">Status</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80">
                      {loading ? (
                        <tr>
                          <td colSpan={7} className="py-16 text-center text-slate-500">
                            <div className="flex flex-col items-center justify-center gap-2.5">
                              <div className="w-7 h-7 border-2 border-[#0b4da2] border-t-transparent rounded-full animate-spin" />
                              <span className="font-medium text-slate-600">Loading agent customers...</span>
                            </div>
                          </td>
                        </tr>
                      ) : filteredAgentCustomers.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-16 text-center text-slate-500">
                            <Users size={38} className="mx-auto text-slate-300 mb-2" />
                            <div className="font-bold text-slate-700 text-sm">No customers found</div>
                            <p className="text-xs text-slate-400 mt-1">
                              No foreign workers match your agent search or status criteria.
                            </p>
                          </td>
                        </tr>
                      ) : (
                        filteredAgentCustomers.map((cust) => {
                          const isActive = (cust.status || 'active').toLowerCase() === 'active';

                          return (
                            <tr key={cust.id} className="hover:bg-blue-50/35 transition-colors">
                              <td className="py-3.5 px-4 text-center align-middle font-mono font-bold text-slate-400">
                                #{cust.id}
                              </td>

                              <td className="py-3.5 px-4 align-middle">
                                <div className="flex items-center gap-2.5">
                                  <Link
                                    href={`${rootPath}/customers/statement?id=${cust.id}`}
                                    className="w-8 h-8 rounded-lg bg-blue-50 text-[#0b4da2] border border-blue-100 flex items-center justify-center shrink-0 font-bold"
                                  >
                                    <User size={15} />
                                  </Link>
                                  <div>
                                    <Link
                                      href={`${rootPath}/customers/statement?id=${cust.id}`}
                                      className="font-bold text-slate-900 hover:text-[#0b4da2] transition-colors"
                                    >
                                      {cust.full_name || (cust as any).name || 'Worker'}
                                    </Link>
                                    {(cust as any).customer_code && (
                                      <div className="text-[10px] text-slate-400 font-mono">
                                        {(cust as any).customer_code}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="py-3.5 px-4 align-middle font-medium text-slate-700">
                                {(cust as any).company_name || cust.company_id || 'N/A'}
                              </td>

                              <td className="py-3.5 px-4 align-middle">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  <UserCheck size={11} />
                                  <span>{cust.agent_name || 'Agent'}</span>
                                </span>
                              </td>

                              <td className="py-3.5 px-4 align-middle font-mono text-slate-600">
                                {cust.passport_no || (cust as any).passport || '-'}
                              </td>

                              <td className="py-3.5 px-4 text-center align-middle">
                                {isActive ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    Active
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                    Inactive
                                  </span>
                                )}
                              </td>

                              <td className="py-3.5 px-4 align-middle text-right">
                                <Link
                                  href={`${rootPath}/customers/statement?id=${cust.id}`}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-blue-50 hover:text-[#0b4da2] border border-slate-200 transition-colors"
                                  title="View Financial Statement"
                                >
                                  <Wallet size={13} className="text-[#0b4da2]" />
                                  <span>Statement</span>
                                </Link>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

      {/* Add / Edit Agent Modal */}
      {isAddEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h2 className="text-base font-bold text-slate-900 m-0">
                {editingAgent ? 'Edit Recruitment Agent' : 'Create New Recruitment Agent'}
              </h2>
              <button
                type="button"
                onClick={() => setIsAddEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 bg-transparent border-0 cursor-pointer p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveAgent} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Agent Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. John Doe / Global Agency"
                  value={formData.name}
                  onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phone / WhatsApp Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. +60 12-345 6789"
                  value={formData.phone}
                  onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Leaving Address / Office Location
                </label>
                <input
                  type="text"
                  placeholder="e.g. Dhaka, Bangladesh / Kuala Lumpur, Malaysia"
                  value={formData.leaving_address}
                  onChange={(e) => setFormData((p) => ({ ...p, leaving_address: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Associated Company</label>
                  <select
                    value={formData.company_id}
                    onChange={(e) => setFormData((p) => ({ ...p, company_id: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:bg-white"
                  >
                    <option value="">-- No Company --</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes / Remarks</label>
                <textarea
                  rows={3}
                  placeholder="Any specific instructions, agreement terms, or remarks..."
                  value={formData.notes}
                  onChange={(e) => setFormData((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 focus:outline-hidden focus:border-[#0b4da2] focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddEditModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-[#22a34a] hover:bg-[#1b843c] text-white text-xs font-bold transition-all shadow-sm cursor-pointer border-0 disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : editingAgent ? 'Update Agent' : 'Save Agent'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <Trash2 size={22} />
            </div>
            <h3 className="text-base font-bold text-slate-900 m-0">Delete Agent?</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Are you sure you want to delete this agent record? This action cannot be undone.
            </p>
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteAgent(deleteConfirmId)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors shadow-sm cursor-pointer border-0"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Card Priority Modal */}
      <CardPriorityModal
        isOpen={isCardModalOpen}
        onClose={() => setIsCardModalOpen(false)}
        cards={cards}
        onSave={handleSaveCards}
        onReset={handleResetCards}
        pageTitle="Agent Directory Cards"
      />
    </div>
  );
}

export default function SuperAdminAgentManagementPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center bg-white rounded-2xl border border-slate-200 max-w-7xl mx-auto">
          <RefreshCw size={24} className="animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-xs font-semibold text-slate-600">Loading agents...</p>
        </div>
      }
    >
      <SuperAdminAgentManagementPageContent />
    </Suspense>
  );
}
