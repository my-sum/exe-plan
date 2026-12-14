import React, { useMemo } from 'react';
import { Check, ChevronLeft, Trash2, Zap } from 'lucide-react';
import { ConsumptionLog, CostItem, DietEntry, DietHabit, MealSlot } from '../types';
import { MEAL_META, REGULAR_MEAL_SLOTS } from '../data/dietPresets';
import {
  findRecentPreviousDietDay,
  formatCompactCurrency,
  formatCurrency,
  getCycleCostForDate,
  getDateTotalCost,
  getItemMetrics,
} from '../utils/calculations';
import { formatFriendlyHeaderDate } from '../utils/date';
import { ItemIconBadge } from '../utils/icons';
import { useLockBodyScroll } from '../utils/useVisualViewport';

interface DayEditSheetProps {
  dateStr: string;
  todayStr: string;
  items: CostItem[];
  logs: ConsumptionLog[];
  dietLogs: DietEntry[];
  dietHabits: DietHabit[];
  onClose: () => void;
  onToggleDaily: (itemId: string, dateStr: string) => void;
  onToggleOnDemand: (itemId: string, dateStr: string) => void;
  onOpenDietSheet: (meal: MealSlot, dateStr: string) => void;
  onCopyPreviousDiet: (dateStr: string) => void;
  onInstantBuyHabit: (habit: DietHabit, dateStr: string) => void;
  onDeleteDietEntry: (entryId: string) => void;
}

export const DayEditSheet: React.FC<DayEditSheetProps> = ({
  dateStr,
  todayStr,
  items,
  logs,
  dietLogs,
  dietHabits,
  onClose,
  onToggleDaily,
  onToggleOnDemand,
  onOpenDietSheet,
  onCopyPreviousDiet,
  onInstantBuyHabit,
  onDeleteDietEntry,
}) => {
  useLockBodyScroll();

  const isToday = dateStr === todayStr;

  const dailyItems = useMemo(() => items.filter((i) => i.mode === 'daily'), [items]);
  const onDemandItems = useMemo(() => items.filter((i) => i.mode === 'ondemand'), [items]);
  const cycleItems = useMemo(() => items.filter((i) => i.mode === 'cycle'), [items]);

  const checkedDailyIds = useMemo(() => {
    const set = new Set<string>();
    for (const l of logs) {
      if (l.date === dateStr && l.mode === 'daily') set.add(l.itemId);
    }
    return set;
  }, [logs, dateStr]);

  const checkedOnDemandIds = useMemo(() => {
    const set = new Set<string>();
    for (const l of logs) {
      if (l.date === dateStr && l.mode === 'ondemand') set.add(l.itemId);
    }
    return set;
  }, [logs, dateStr]);

  const dayDietEntries = useMemo(
    () => dietLogs.filter((e) => e.date === dateStr),
    [dietLogs, dateStr]
  );

  const dayDietLump = useMemo(
    () => dayDietEntries.find((e) => e.meal === 'day') || null,
    [dayDietEntries]
  );

  const prevDiet = useMemo(
    () => (dayDietEntries.length === 0 ? findRecentPreviousDietDay(dietLogs, dateStr, 3) : null),
    [dayDietEntries.length, dietLogs, dateStr]
  );

  const instantBuyHabits = useMemo(
    () => dietHabits.filter((h) => h.meal === 'snack').slice(0, 5),
    [dietHabits]
  );

  const daySummary = useMemo(
    () => getDateTotalCost(items, logs, dateStr, dietLogs),
    [items, logs, dateStr, dietLogs]
  );

  const activeCycleItems = useMemo(() => {
    return cycleItems.filter((item) => getCycleCostForDate([item], dateStr) > 0);
  }, [cycleItems, dateStr]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] animate-fade-in">
      {/* Fixed Native-Style Header */}
      <header className="shrink-0 border-b border-[var(--border)] bg-[var(--surface)] safe-top">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 pb-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-0.5 rounded-full py-1 pr-2 text-sm font-medium text-[var(--ink-secondary)] active:opacity-60"
          >
            <ChevronLeft className="h-4 w-4" />
            返回
          </button>
          <div className="text-center">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              {formatFriendlyHeaderDate(dateStr)}
              {isToday ? '（今天）' : ''}
            </h2>
            <p className="text-[11px] tabular-nums text-[var(--ink-muted)]">
              当日总计 ¥{formatCurrency(daySummary.total)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-fg)] active:scale-95"
          >
            完成
          </button>
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 pb-16 pt-4">
        <div className="mx-auto max-w-md space-y-5">
          {/* Cost Summary Bar */}
          <section className="grid grid-cols-4 gap-2 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-center tabular-nums">
            <div>
              <p className="text-[10.5px] text-[var(--ink-muted)]">饮食</p>
              <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">
                ¥{formatCompactCurrency(daySummary.dietCost)}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] text-[var(--ink-muted)]">每日固定</p>
              <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">
                ¥{formatCompactCurrency(daySummary.dailyCost)}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] text-[var(--ink-muted)]">训练按需</p>
              <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">
                ¥{formatCompactCurrency(daySummary.ondemandCost)}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] text-[var(--ink-muted)]">周期摊销</p>
              <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">
                ¥{formatCompactCurrency(daySummary.cycleCost)}
              </p>
            </div>
          </section>

          {/* Section 1: Day's Diet */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-medium text-[var(--ink-secondary)]">当日饮食</h3>
                <span className="text-xs font-semibold tabular-nums text-[var(--ink)]">
                  {daySummary.dietCost > 0
                    ? `¥${formatCompactCurrency(daySummary.dietCost)}`
                    : '未记录'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {prevDiet && (
                  <button
                    type="button"
                    onClick={() => onCopyPreviousDiet(dateStr)}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-fg)] active:scale-95"
                  >
                    <Zap className="h-3 w-3" />
                    {prevDiet.isYesterday ? '同前一天' : '同上次'} ¥
                    {formatCompactCurrency(prevDiet.totalCost)}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenDietSheet(dayDietLump ? 'lunch' : 'day', dateStr)}
                  className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink)] active:scale-95"
                >
                  {dayDietLump ? '改分餐' : '一口价'}
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-2.5">
              {dayDietLump ? (
                <button
                  type="button"
                  onClick={() => onOpenDietSheet('day', dateStr)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--ink)]">当日总餐费（一口价）</p>
                    <p className="mt-0.5 truncate text-xs text-[var(--ink-secondary)]">
                      {dayDietLump.tag}
                      {dayDietLump.note ? ` · ${dayDietLump.note}` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-base font-semibold tabular-nums text-[var(--ink)]">
                    ¥{formatCompactCurrency(dayDietLump.cost)}
                  </span>
                </button>
              ) : (
                <div className="grid grid-cols-4 gap-1.5">
                  {REGULAR_MEAL_SLOTS.map((slot) => {
                    const entries = dayDietEntries.filter((e) => e.meal === slot);
                    const sum = entries.reduce((acc, e) => acc + e.cost, 0);
                    const filled = entries.length > 0;
                    const desc = filled
                      ? entries.map((e) => e.note || e.tag).join('+')
                      : slot === 'snack'
                      ? '咖啡/加餐'
                      : '补记';

                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => onOpenDietSheet(slot, dateStr)}
                        className={`flex min-h-[58px] min-w-0 flex-col justify-between rounded-2xl border p-2 text-left transition active:scale-95 ${
                          filled
                            ? 'border-[var(--border-strong)] bg-[var(--surface)]'
                            : 'border-[var(--border)] bg-[var(--surface-subtle)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`text-[11px] font-semibold ${
                              filled ? 'text-[var(--ink)]' : 'text-[var(--ink-secondary)]'
                            }`}
                          >
                            {MEAL_META[slot].short}
                          </span>
                          {filled ? (
                            <span className="text-xs font-semibold tabular-nums text-[var(--ink)]">
                              ¥{formatCompactCurrency(sum)}
                            </span>
                          ) : (
                            <span className="flex h-4 w-4 items-center justify-center rounded-full border border-dashed border-[var(--border-strong)] text-[11px] leading-none text-[var(--ink-muted)]">
                              +
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-1.5 truncate text-[10.5px] ${
                            filled ? 'text-[var(--ink-secondary)]' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Instant Buy-as-you-go quick pills */}
              {!dayDietLump && instantBuyHabits.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5 overflow-x-auto border-t border-[var(--border)] pt-2 no-scrollbar">
                  <span className="shrink-0 text-[10.5px] font-medium text-[var(--ink-muted)]">
                    现买补加
                  </span>
                  {instantBuyHabits.map((habit) => {
                    const label = habit.note || habit.tag;
                    const boughtCount = dayDietEntries.filter(
                      (e) => e.meal === 'snack' && (e.note || e.tag) === label
                    ).length;
                    return (
                      <button
                        key={habit.id}
                        type="button"
                        onClick={() => onInstantBuyHabit(habit, dateStr)}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition active:scale-95 ${
                          boughtCount > 0
                            ? 'border-transparent bg-[var(--ok-bg)] font-semibold text-[var(--ok-ink)]'
                            : 'border-[var(--border-strong)] bg-[var(--surface-subtle)] font-medium text-[var(--ink)]'
                        }`}
                      >
                        <span>
                          + {label}
                          {boughtCount > 0 ? ` ×${boughtCount}` : ''}
                        </span>
                        <span className="tabular-nums opacity-75">
                          ¥{formatCompactCurrency(habit.cost)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Day's diet entries list for quick deletion */}
              {dayDietEntries.length > 0 && (
                <div className="mt-2.5 space-y-1.5 border-t border-[var(--border)] pt-2.5">
                  {dayDietEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 truncate text-[var(--ink)]">
                        <span className="font-semibold">{MEAL_META[entry.meal].short}</span>
                        <span className="mx-1 text-[var(--ink-muted)]">·</span>
                        <span>{entry.note ? `${entry.tag} · ${entry.note}` : entry.tag}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="font-semibold tabular-nums text-[var(--ink)]">
                          ¥{formatCompactCurrency(entry.cost)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteDietEntry(entry.id)}
                          className="text-[var(--danger-ink)] active:opacity-60"
                          aria-label="删除"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Section 2: Daily Fixed Items for this Date */}
          {dailyItems.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-medium text-[var(--ink-secondary)]">
                  每日固定补剂（点一下补签/取消）
                </h3>
                <span className="text-[11px] text-[var(--ink-muted)]">同步扣减/恢复库存</span>
              </div>
              <div className="divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
                {dailyItems.map((item) => {
                  const checked = checkedDailyIds.has(item.id);
                  const metrics = getItemMetrics(item, dateStr);
                  return (
                    <div
                      key={item.id}
                      onClick={() => onToggleDaily(item.id, dateStr)}
                      className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition active:bg-[var(--surface-subtle)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                            checked
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                              : 'border-[var(--border-strong)] bg-transparent text-transparent'
                          }`}
                        >
                          <Check className="h-3 w-3 stroke-[2.5]" />
                        </span>
                        <ItemIconBadge
                          icon={item.icon}
                          name={item.name}
                          mode={item.mode}
                          muted={checked}
                          size="xs"
                        />
                        <span
                          className={`truncate text-sm font-medium ${
                            checked ? 'text-[var(--ink)]' : 'text-[var(--ink-secondary)]'
                          }`}
                        >
                          {item.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--ink-secondary)]">
                        ¥{formatCurrency(metrics.costPerUse)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Section 3: On-Demand / Workout Supplies for this Date */}
          {onDemandItems.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-medium text-[var(--ink-secondary)]">
                  训练 / 按需补给（点一下补签/取消）
                </h3>
                <span className="text-[11px] text-[var(--ink-muted)]">同步扣减/恢复库存</span>
              </div>
              <div className="divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
                {onDemandItems.map((item) => {
                  const checked = checkedOnDemandIds.has(item.id);
                  const metrics = getItemMetrics(item, dateStr);
                  return (
                    <div
                      key={item.id}
                      onClick={() => onToggleOnDemand(item.id, dateStr)}
                      className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition active:bg-[var(--surface-subtle)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                            checked
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                              : 'border-[var(--border-strong)] bg-transparent text-transparent'
                          }`}
                        >
                          <Check className="h-3 w-3 stroke-[2.5]" />
                        </span>
                        <ItemIconBadge
                          icon={item.icon}
                          name={item.name}
                          mode={item.mode}
                          muted={checked}
                          size="xs"
                        />
                        <span
                          className={`truncate text-sm font-medium ${
                            checked ? 'text-[var(--ink)]' : 'text-[var(--ink-secondary)]'
                          }`}
                        >
                          {item.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--ink-secondary)]">
                        ¥{formatCurrency(metrics.costPerUse)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Section 4: Active Cycle Amortized Items (Read-only info) */}
          {activeCycleItems.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-medium text-[var(--ink-secondary)]">当日周期分摊</h3>
                <span className="text-[11px] text-[var(--ink-muted)]">按周期自动计入</span>
              </div>
              <div className="divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
                {activeCycleItems.map((item) => {
                  const daily = getCycleCostForDate([item], dateStr);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ItemIconBadge icon={item.icon} name={item.name} mode={item.mode} size="xs" />
                        <span className="truncate text-sm text-[var(--ink)]">{item.name}</span>
                      </div>
                      <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--ink-secondary)]">
                        ¥{formatCurrency(daily)}/天
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
