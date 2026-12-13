import React, { useMemo, useState } from 'react';
import { Bell, PackagePlus, Pencil, Plus, RefreshCw } from 'lucide-react';
import { CostItem, ItemMode } from '../types';
import { formatCurrency, formatFrequencyLabel, getItemMetrics } from '../utils/calculations';
import { ItemIconBadge } from '../utils/icons';

interface InventoryViewProps {
  todayStr: string;
  items: CostItem[];
  onOpenAdd: () => void;
  onOpenEdit: (item: CostItem) => void;
  onOpenRestock: (item: CostItem) => void;
}

type FilterKey = 'all' | 'low' | ItemMode;

const FILTER_TABS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'low', label: '需补货' },
  { key: 'daily', label: '每日' },
  { key: 'ondemand', label: '训练按需' },
  { key: 'cycle', label: '周期' },
];

const MODE_LABELS: Record<ItemMode, string> = {
  daily: '每日',
  ondemand: '按需',
  cycle: '周期',
};

export const InventoryView: React.FC<InventoryViewProps> = ({
  todayStr,
  items,
  onOpenAdd,
  onOpenEdit,
  onOpenRestock,
}) => {
  const [filter, setFilter] = useState<FilterKey>('all');

  const itemsWithMetrics = useMemo(() => {
    return items
      .map((item) => ({ item, metrics: getItemMetrics(item, todayStr) }))
      .sort((a, b) => a.metrics.remainingDays - b.metrics.remainingDays);
  }, [items, todayStr]);

  const lowCount = itemsWithMetrics.filter((x) => x.metrics.isLowStock).length;

  const filtered = useMemo(() => {
    return itemsWithMetrics.filter(({ item, metrics }) => {
      if (filter === 'all') return true;
      if (filter === 'low') return metrics.isLowStock;
      return item.mode === filter;
    });
  }, [itemsWithMetrics, filter]);

  return (
    <div className="space-y-5 pb-28">
      {/* Header */}
      <header className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ink)]">库存与物品</h1>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            共 {items.length} 项{lowCount > 0 ? ` · ${lowCount} 项建议补货` : ' · 库存充足'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAdd}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-[var(--accent-fg)] transition active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" />
          新增
        </button>
      </header>

      {/* Filter pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'bg-[var(--surface)] text-[var(--ink-secondary)] border border-[var(--border)]'
              }`}
            >
              {tab.label}
              {tab.key === 'low' && lowCount > 0 ? ` (${lowCount})` : ''}
            </button>
          );
        })}
      </div>

      {/* Item cards */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] py-12 text-center">
          <p className="text-sm text-[var(--ink-secondary)]">当前分类下暂无物品</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(({ item, metrics }) => {
            const barColor = metrics.isDepleted
              ? 'bg-[var(--danger-ink)]'
              : metrics.isLowStock
              ? 'bg-[var(--warn-ink)]'
              : 'bg-[var(--ink)]';

            return (
              <article
                key={item.id}
                className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <ItemIconBadge
                      icon={item.icon}
                      name={item.name}
                      mode={item.mode}
                      muted={metrics.isDepleted}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-[15px] font-semibold text-[var(--ink)]">
                          {item.name}
                        </h3>
                        <span className="rounded-md bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                          {MODE_LABELS[item.mode]}
                        </span>
                        {metrics.isLowStock && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                              metrics.isDepleted
                                ? 'bg-[var(--danger-bg)] text-[var(--danger-ink)]'
                                : 'bg-[var(--warn-bg)] text-[var(--warn-ink)]'
                            }`}
                          >
                            {metrics.isDepleted ? '已耗尽' : '该补货'}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-secondary)] tabular-nums">
                        {item.mode === 'cycle' ? (
                          <>
                            ¥{formatCurrency(metrics.costPerUse)}/天 · 周期 ¥{item.cyclePrice || 0}/
                            {item.cycleDays || 30}天
                          </>
                        ) : (
                          <>
                            ¥{formatCurrency(metrics.costPerUse)}/次 · 每次 {item.dosePerUse}
                            {item.unit}
                            {item.mode === 'ondemand' && (
                              <span className="ml-1.5 text-[var(--ink-muted)]">
                                · {formatFrequencyLabel(item)}
                              </span>
                            )}
                            {item.mode === 'daily' && item.reminderTime && (
                              <span className="ml-2 inline-flex items-center gap-0.5 text-[var(--ink-muted)]">
                                <Bell className="h-3 w-3" />
                                {item.reminderTime}
                              </span>
                            )}
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    <p
                      className={`text-base font-semibold ${
                        metrics.isDepleted
                          ? 'text-[var(--danger-ink)]'
                          : metrics.isLowStock
                          ? 'text-[var(--warn-ink)]'
                          : 'text-[var(--ink)]'
                      }`}
                    >
                      {metrics.isDepleted ? '0 天' : `剩 ${metrics.remainingDays} 天`}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      {item.mode === 'cycle'
                        ? metrics.cycleEndDate
                          ? `${metrics.cycleEndDate} 止`
                          : ''
                        : `余 ${item.remainingQuantity} ${item.unit} (${metrics.remainingUses} 次)`}
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${Math.max(metrics.isDepleted ? 0 : 4, metrics.progressPercent)}%` }}
                  />
                </div>

                {/* Actions */}
                <div className="mt-3.5 flex items-center justify-between">
                  <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                    ≤ {item.alertThresholdDays} 天时提醒补货
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenEdit(item)}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] transition active:scale-95"
                    >
                      <Pencil className="h-3 w-3" />
                      编辑
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenRestock(item)}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] transition active:scale-95"
                    >
                      {item.mode === 'cycle' ? (
                        <>
                          <RefreshCw className="h-3 w-3" />
                          续期
                        </>
                      ) : (
                        <>
                          <PackagePlus className="h-3 w-3" />
                          补货
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
