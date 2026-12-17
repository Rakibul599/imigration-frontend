'use client';

import { useEffect, useMemo, useState } from 'react';
import { Clock, Target, TrendingUp, Wallet } from 'lucide-react';
import {
  CustomerDepositAmountRecord,
  CustomerPendingAmountRecord,
  CustomerRefundAmountRecord,
  CustomerTargetAmountRecord,
  fetchCustomerDeposits,
  fetchCustomerPendings,
  fetchCustomerRefunds,
  fetchCustomerTargets,
  getStoredCustomerDeposits,
  getStoredCustomerPendings,
  getStoredCustomerRefunds,
  getStoredCustomerTargets,
} from '@/lib/customerFinanceStorage';

interface CostPageFinanceCardsProps {
  /** Total cost of the cost records shown on the page (used for profit). */
  totalCost: number;
  /** Limit the figures to these customer ids (e.g. a master admin's companies). Omit for all customers. */
  customerIds?: Set<string> | null;
}

/**
 * Summary cards for the Customer Cost Amount page:
 * Total Target, Total Deposit, Total Pending and Total Profit (Deposit − Refund − Cost).
 */
export default function CostPageFinanceCards({ totalCost, customerIds = null }: CostPageFinanceCardsProps) {
  const [targets, setTargets] = useState<CustomerTargetAmountRecord[]>([]);
  const [deposits, setDeposits] = useState<CustomerDepositAmountRecord[]>([]);
  const [pendings, setPendings] = useState<CustomerPendingAmountRecord[]>([]);
  const [refunds, setRefunds] = useState<CustomerRefundAmountRecord[]>([]);

  useEffect(() => {
    const loadFromCache = () => {
      setTargets(getStoredCustomerTargets());
      setDeposits(getStoredCustomerDeposits());
      setPendings(getStoredCustomerPendings());
      setRefunds(getStoredCustomerRefunds());
    };
    loadFromCache();

    fetchCustomerTargets().then((list) => Array.isArray(list) && setTargets(list)).catch(() => {});
    fetchCustomerDeposits().then((list) => Array.isArray(list) && setDeposits(list)).catch(() => {});
    fetchCustomerPendings().then((list) => Array.isArray(list) && setPendings(list)).catch(() => {});
    fetchCustomerRefunds().then((list) => Array.isArray(list) && setRefunds(list)).catch(() => {});

    const events = ['customerTargetsUpdated', 'customerDepositsUpdated', 'customerPendingsUpdated', 'customerRefundsUpdated'];
    events.forEach((name) => window.addEventListener(name, loadFromCache));
    return () => events.forEach((name) => window.removeEventListener(name, loadFromCache));
  }, []);

  const totals = useMemo(() => {
    const inScope = (record: { customer_id: string | number }) =>
      !customerIds || customerIds.has(String(record.customer_id));
    const sum = <T extends { customer_id: string | number }>(list: T[], pick: (r: T) => unknown) =>
      list.filter(inScope).reduce((acc, r) => acc + (Number(pick(r)) || 0), 0);

    const target = sum(targets, (r) => r.target_amount);
    const deposit = sum(deposits, (r) => r.deposit_amount);
    const pending = sum(pendings, (r) => r.pending_amount);
    const refund = sum(refunds, (r) => r.refund_amount);

    return { target, deposit, pending, profit: deposit - refund - totalCost };
  }, [targets, deposits, pendings, refunds, customerIds, totalCost]);

  const formatRM = (value: number) =>
    `RM ${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const cards = [
    {
      key: 'target',
      title: 'Total Target Amount',
      value: totals.target,
      note: 'Customer goal budgets',
      icon: Target,
      iconClass: 'bg-blue-50 text-[#0b4da2] border-blue-100',
      valueClass: 'text-blue-900',
    },
    {
      key: 'deposit',
      title: 'Total Deposit Amount',
      value: totals.deposit,
      note: 'Received from customers',
      icon: Wallet,
      iconClass: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      valueClass: 'text-emerald-700',
    },
    {
      key: 'pending',
      title: 'Total Pending Amount',
      value: totals.pending,
      note: 'Outstanding dues',
      icon: Clock,
      iconClass: 'bg-amber-50 text-amber-600 border-amber-100',
      valueClass: 'text-amber-700',
    },
    {
      key: 'profit',
      title: 'Total Profit Amount',
      value: totals.profit,
      note: 'Deposit − Refund − Cost',
      icon: TrendingUp,
      iconClass: 'bg-teal-50 text-teal-600 border-teal-100',
      valueClass: totals.profit < 0 ? 'text-red-600' : 'text-teal-700',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.key}
            className="admin-stat-card bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3 min-w-0"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider leading-snug">{card.title}</span>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${card.iconClass}`}>
                <Icon size={20} />
              </div>
            </div>
            <div className="min-w-0">
              <div className={`text-xl 2xl:text-2xl font-black font-mono whitespace-nowrap truncate ${card.valueClass}`}>
                {formatRM(card.value)}
              </div>
              <div className="text-[10px] text-slate-500 font-medium">{card.note}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
