'use client';

import {
  Briefcase,
  Check,
  Clock,
  DollarSign,
  Eye,
  FileSignature,
  Layers,
  LayoutPanelLeft,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  EMPLOYEE_PANEL_SECTIONS,
  EmployeePanelAccessMap,
  EmployeePanelSectionKey,
  PanelAction,
  PANEL_ACTION_LABELS,
  buildPanelAccessPreset,
} from '@/lib/employeePanelAccess';

const SECTION_ICONS: Record<EmployeePanelSectionKey, any> = {
  add_customer: UserPlus,
  programs: Layers,
  sectors: Briefcase,
  deposit: DollarSign,
  cost: Receipt,
  refund: RotateCcw,
  documents: Upload,
  agreement: FileSignature,
  attendance: Clock,
};

const ACTION_ORDER: PanelAction[] = ['view', 'create', 'edit', 'delete'];

const ACTION_STYLES: Record<PanelAction, { icon: any; on: string }> = {
  view: { icon: Eye, on: 'bg-blue-600 border-blue-600 text-white shadow-sm shadow-blue-600/25' },
  create: { icon: Plus, on: 'bg-emerald-600 border-emerald-600 text-white shadow-sm shadow-emerald-600/25' },
  edit: { icon: Pencil, on: 'bg-amber-500 border-amber-500 text-white shadow-sm shadow-amber-500/25' },
  delete: { icon: Trash2, on: 'bg-rose-600 border-rose-600 text-white shadow-sm shadow-rose-600/25' },
};

const PRESETS: Array<{ key: 'full' | 'standard' | 'view' | 'none'; label: string }> = [
  { key: 'full', label: 'Full access' },
  { key: 'standard', label: 'Standard' },
  { key: 'view', label: 'View only' },
  { key: 'none', label: 'No access' },
];

interface Props {
  value: EmployeePanelAccessMap;
  onChange: (next: EmployeePanelAccessMap) => void;
}

export default function EmployeePanelPermissionsCard({ value, onChange }: Props) {
  const visibleCount = EMPLOYEE_PANEL_SECTIONS.filter((section) => value[section.key]?.view).length;

  const setAction = (key: EmployeePanelSectionKey, action: PanelAction, checked: boolean) => {
    const current = value[key];
    let next = { ...current, [action]: checked };
    // Turning off View removes everything; any other action needs View.
    if (action === 'view' && !checked) {
      next = { view: false, create: false, edit: false, delete: false };
    }
    if (action !== 'view' && checked) {
      next.view = true;
    }
    onChange({ ...value, [key]: next });
  };

  const setRowAll = (key: EmployeePanelSectionKey, checked: boolean) => {
    const section = EMPLOYEE_PANEL_SECTIONS.find((s) => s.key === key)!;
    const next = { view: false, create: false, edit: false, delete: false };
    if (checked) section.actions.forEach((action) => (next[action] = true));
    onChange({ ...value, [key]: next });
  };

  const setColumn = (action: PanelAction, checked: boolean) => {
    const next = { ...value };
    EMPLOYEE_PANEL_SECTIONS.forEach((section) => {
      if (!section.actions.includes(action)) return;
      const current = { ...next[section.key], [action]: checked };
      if (action === 'view' && !checked) {
        next[section.key] = { view: false, create: false, edit: false, delete: false };
        return;
      }
      if (action !== 'view' && checked) current.view = true;
      next[section.key] = current;
    });
    onChange(next);
  };

  const isColumnOn = (action: PanelAction) =>
    EMPLOYEE_PANEL_SECTIONS.filter((s) => s.actions.includes(action)).every((s) => value[s.key]?.[action]);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
      {/* Header */}
      <div className="p-6 sm:p-7 bg-gradient-to-br from-slate-50 to-blue-50/60 border-b border-slate-100">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0a3a8a] to-[#1160c4] text-white flex items-center justify-center shadow-md shadow-blue-900/20 shrink-0">
              <LayoutPanelLeft size={20} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 m-0">Employee Panel Access</h3>
              <p className="text-xs text-slate-500 mt-1 mb-0 max-w-xl leading-relaxed">
                Choose which sidebar pages this employee can open, and what they can do there. Turning off{' '}
                <strong className="text-slate-700">View</strong> hides the page from their sidebar.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-2">
            <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl shadow-2xs">
              {PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => onChange(buildPanelAccessPreset(preset.key))}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-slate-600 hover:text-[#0b4da2] hover:bg-blue-50 transition-colors border-0 bg-transparent cursor-pointer whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              <strong className="text-[#0b4da2]">{visibleCount}</strong> of {EMPLOYEE_PANEL_SECTIONS.length} pages visible
            </span>
          </div>
        </div>
      </div>

      {/* Column toggles */}
      <div className="hidden md:grid grid-cols-[1fr_auto] items-center gap-4 px-6 sm:px-7 py-3 bg-white border-b border-slate-100">
        <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Sidebar page</span>
        <div className="flex items-center gap-2">
          {ACTION_ORDER.map((action) => {
            const on = isColumnOn(action);
            return (
              <button
                key={action}
                type="button"
                onClick={() => setColumn(action, !on)}
                title={`${on ? 'Remove' : 'Give'} ${PANEL_ACTION_LABELS[action]} on every page`}
                className="w-[84px] text-[10.5px] font-bold uppercase tracking-wider text-slate-400 hover:text-[#0b4da2] bg-transparent border-0 cursor-pointer text-center"
              >
                {PANEL_ACTION_LABELS[action]} {on ? '✓' : ''}
              </button>
            );
          })}
          <span className="w-[52px] text-[10.5px] font-bold uppercase tracking-wider text-slate-400 text-center">All</span>
        </div>
      </div>

      {/* Rows */}
      <ul className="divide-y divide-slate-100 list-none m-0 p-0">
        {EMPLOYEE_PANEL_SECTIONS.map((section) => {
          const Icon = SECTION_ICONS[section.key];
          const access = value[section.key];
          const rowAll = section.actions.every((action) => access?.[action]);

          return (
            <li
              key={section.key}
              className={`grid md:grid-cols-[1fr_auto] items-center gap-3 md:gap-4 px-6 sm:px-7 py-4 transition-colors ${
                access?.view ? 'bg-white hover:bg-slate-50/60' : 'bg-slate-50/70'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    access?.view ? 'bg-blue-50 text-[#0b4da2]' : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  <Icon size={18} />
                </div>
                <div className="min-w-0">
                  <p className={`text-[13px] font-bold m-0 truncate ${access?.view ? 'text-slate-900' : 'text-slate-500'}`}>
                    {section.label}
                  </p>
                  <p className="text-[11.5px] text-slate-500 m-0 truncate">{section.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap md:flex-nowrap">
                {ACTION_ORDER.map((action) => {
                  const available = section.actions.includes(action);
                  if (!available) {
                    return (
                      <span
                        key={action}
                        title="Not used on this page"
                        className="w-[84px] h-9 rounded-xl border border-dashed border-slate-200 text-slate-300 text-[11px] font-bold flex items-center justify-center select-none"
                      >
                        —
                      </span>
                    );
                  }
                  const on = Boolean(access?.[action]);
                  const ActionIcon = ACTION_STYLES[action].icon;
                  return (
                    <button
                      key={action}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setAction(section.key, action, !on)}
                      className={`w-[84px] h-9 rounded-xl border text-[11.5px] font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        on
                          ? ACTION_STYLES[action].on
                          : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-700'
                      }`}
                    >
                      <ActionIcon size={13} />
                      <span>{PANEL_ACTION_LABELS[action]}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  role="switch"
                  aria-checked={rowAll}
                  title={rowAll ? 'Remove all access to this page' : 'Give all access to this page'}
                  onClick={() => setRowAll(section.key, !rowAll)}
                  className={`relative w-[52px] h-7 rounded-full border-0 cursor-pointer transition-colors shrink-0 ${
                    rowAll ? 'bg-[#0b4da2]' : 'bg-slate-200'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow flex items-center justify-center transition-transform ${
                      rowAll ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  >
                    {rowAll && <Check size={11} className="text-[#0b4da2]" />}
                  </span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
