import React, { useMemo } from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  CheckCheck,
  Dumbbell,
  Plus,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { ConsumptionLog, CostItem } from '../types';
import {
  formatCurrency,
  getDateTotalCost,
  getEstimatedDailyBaseline,
  getItemMetrics,
  getMonthTotalCost,
} from '../utils/calculations';
import { formatFriendlyHeaderDate } from '../utils/date';
import { ItemIconBadge } from '../utils/icons';

interface TodayViewProps {
  todayStr: string;
  items: CostItem[];
  logs: ConsumptionLog[];
  dueReminders: CostItem[];
  onToggleDaily: (itemId: string) => void;
  onCheckAllDaily: () => void;
  onToggleOnDemand: (itemId: string) => void;
  onToggleWorkoutPack: () => void;
  onOpenRestock: (item: CostItem) => void;
  onOpenEdit: (item: CostItem) => void;
  onOpenAdd: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  todayStr,
  items,
  logs,
  dueReminders,
  onToggleDaily,
  onCheckAllDaily,
  onToggleOnDemand,
  onToggleWorkoutPack,
  onOpenRestock,
  onOpenEdit,
  onOpenAdd,
}) => {
  const dailyItems = useMemo(() => items.filter((i) => i.mode === 'daily'), [items]);
  const onDemandItems = useMemo(() => items.filter((i) => i.mode === 'ondemand'), [items]);
  const cycleItems = useMemo(() => items.filter((i) => i.mode === 'cycle'), [items]);

  const checkedDailyIds = useMemo(() => {
    const set = new Set<string>();
    for (const l of logs) {
      if (l.date === todayStr && l.mode === 'daily') set.add(l.itemId);
    }
    return set;
  }, [logs, todayStr]);

  const checkedOnDemandIds = useMemo(() => {
    const set = new Set<string>();
    for (const l of logs) {
      if (l.date === todayStr && l.mode === 'ondemand') set.add(l.itemId);
    }
    return set;
  }, [logs, todayStr]);

  const todaySummary = useMemo(
    () => getDateTotalCost(items, logs, todayStr),
    [items, logs, todayStr]
  );
  const dailyBaseline = useMemo(
    () => getEstimatedDailyBaseline(items, todayStr),
    [items, todayStr]
  );
  const monthTotal = useMemo(
    () => getMonthTotalCost(items, logs, todayStr),
    [items, logs, todayStr]
  );

  const lowStockItems = useMemo(() => {
    return items
      .map((item) => ({ item, metrics: getItemMetrics(item, todayStr) }))
      .filter(({ metrics }) => metrics.isLowStock)
      .sort((a, b) => a.metrics.remainingDays - b.metrics.remainingDays);
  }, [items, todayStr]);

  const uncheckedDailyCount = dailyItems.filter((i) => !checkedDailyIds.has(i.id)).length;
  const checkedOnDemandCount = onDemandItems.filter((i) => checkedOnDemandIds.has(i.id)).length;
  const workoutPackItems = onDemandItems.filter((i) => i.inWorkoutPack);
  const allPackLogged =
    workoutPackItems.length > 0 && workoutPackItems.every((i) => checkedOnDemandIds.has(i.id));

  return (
    <div className="space-y-6 pb-28">
      {/* Header */}
      <header className="flex items-center justify-between pt-2">
        <div>
          <p className="text-xs tracking-wide text-[var(--ink-muted)]">
            {formatFriendlyHeaderDate(todayStr)}
          </p>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[var(--ink)]">日耗</h1>
        </div>
        <button
          type="button"
          onClick={onOpenAdd}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-[var(--accent-fg)] transition active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" />
          添加物品
        </button>
      </header>

      {/* Hero Cost Card */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium tracking-wide text-[var(--ink-secondary)]">
            今日花费
          </span>
          {todaySummary.ondemandCost > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ok-ink)]">
              <Dumbbell className="h-3 w-3" />
              训练日
            </span>
          )}
        </div>

        <div className="mt-2 flex items-baseline gap-1 tabular-nums">
          <span className="text-xl font-medium text-[var(--ink-secondary)]">¥</span>
          <span className="text-[44px] font-semibold leading-none tracking-tight text-[var(--ink)]">
            {formatCurrency(todaySummary.total)}
          </span>
        </div>

        {/* Breakdown pills */}
        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[var(--border)] pt-4 text-left">
          <div>
            <p className="text-[11px] text-[var(--ink-muted)]">日均预估</p>
            <p className="mt-0.5 text-sm font-medium tabular-nums text-[var(--ink)]">
              ¥{formatCurrency(dailyBaseline)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--ink-muted)]">本月累计</p>
            <p className="mt-0.5 text-sm font-medium tabular-nums text-[var(--ink)]">
              ¥{formatCurrency(monthTotal)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--ink-muted)]">今日构成</p>
            <p className="mt-0.5 truncate text-xs font-medium tabular-nums text-[var(--ink-secondary)]">
              {todaySummary.ondemandCost > 0
                ? `常 ¥${Math.round((todaySummary.dailyCost + todaySummary.cycleCost) * 10) / 10} · 训 ¥${Math.round(todaySummary.ondemandCost * 10) / 10}`
                : `常 ¥${formatCurrency(todaySummary.dailyCost + todaySummary.cycleCost)}`}
            </p>
          </div>
        </div>
      </section>

      {/* Due Daily Reminder Banner */}
      {dueReminders.length > 0 && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--ink)]">
              <Bell className="h-3.5 w-3.5 text-[var(--warn-ink)]" />
              <span>到点提醒 · 还有 {dueReminders.length} 项未服用</span>
            </div>
            <button
              type="button"
              onClick={onCheckAllDaily}
              className="text-xs font-medium text-[var(--ink)] underline underline-offset-4 active:opacity-70"
            >
              全部已吃
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {dueReminders.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleDaily(item.id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs text-[var(--ink)] transition active:scale-95"
              >
                <span className="tabular-nums text-[var(--ink-muted)]">{item.reminderTime}</span>
                <span className="font-medium">{item.name}</span>
                <Check className="h-3 w-3 text-[var(--ink-secondary)]" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Low Stock / Restock Alert Banner */}
      {lowStockItems.length > 0 && (
        <section className="rounded-2xl bg-[var(--warn-bg)] p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--warn-ink)]">
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>补货提醒 · {lowStockItems.length} 项快用完了</span>
            </div>
          </div>
          <div className="mt-2.5 space-y-2">
            {lowStockItems.map(({ item, metrics }) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl bg-[var(--surface)]/85 px-3 py-2.5 backdrop-blur-sm"
              >
                <div className="flex min-w-0 items-center gap-2.5 pr-2">
                  <ItemIconBadge icon={item.icon} name={item.name} mode={item.mode} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--ink)]">{item.name}</p>
                    <p className="text-xs tabular-nums text-[var(--ink-secondary)]">
                      {metrics.isDepleted ? (
                        <span className="font-medium text-[var(--danger-ink)]">已耗尽 · 该买了</span>
                      ) : item.mode === 'ondemand' ? (
                        <>
                          剩 {metrics.remainingUses} {item.unit} · 约 {metrics.remainingDays} 天
                        </>
                      ) : (
                        <>还剩 {metrics.remainingDays} 天</>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenRestock(item)}
                  className="shrink-0 rounded-full bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-fg)] transition active:scale-95"
                >
                  {item.mode === 'cycle' ? '续期' : '补货'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Empty State */}
      {items.length === 0 && (
        <section className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center">
          <Sparkles className="mx-auto h-6 w-6 text-[var(--ink-muted)]" />
          <p className="mt-3 text-sm font-medium text-[var(--ink)]">还没有添加任何消耗品</p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            添加你的鱼油、锌镁片、魔爪或蛋白粉，自动追踪每日成本与剩余天数
          </p>
          <button
            type="button"
            onClick={onOpenAdd}
            className="mt-4 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-medium text-[var(--accent-fg)]"
          >
            添加第一项
          </button>
        </section>
      )}

      {/* Section 1: Daily Fixed Supplements */}
      {dailyItems.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-medium tracking-wide text-[var(--ink-secondary)]">
                每日固定
              </h2>
              <span className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                {dailyItems.length - uncheckedDailyCount}/{dailyItems.length}
              </span>
            </div>
            {uncheckedDailyCount > 0 && (
              <button
                type="button"
                onClick={onCheckAllDaily}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink)] active:opacity-60"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                一键打卡
              </button>
            )}
          </div>

          <div className="divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
            {dailyItems.map((item) => {
              const checked = checkedDailyIds.has(item.id);
              const metrics = getItemMetrics(item, todayStr);
              return (
                <div
                  key={item.id}
                  onClick={() => onToggleDaily(item.id)}
                  className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 transition active:bg-[var(--surface-subtle)]"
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
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`truncate text-[15px] font-medium transition ${
                            checked
                              ? 'text-[var(--ink-muted)] line-through'
                              : 'text-[var(--ink)]'
                          }`}
                        >
                          {item.name}
                        </span>
                        {item.reminderTime && (
                          <span className="shrink-0 text-[11px] tabular-nums text-[var(--ink-muted)]">
                            {item.reminderTime}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        每次 {item.dosePerUse}
                        {item.unit}
                        {item.note ? ` · ${item.note}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    <p
                      className={`text-sm font-medium ${
                        checked ? 'text-[var(--ink)]' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      ¥{formatCurrency(metrics.costPerUse)}
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        metrics.isDepleted
                          ? 'font-medium text-[var(--danger-ink)]'
                          : metrics.isLowStock
                          ? 'font-medium text-[var(--warn-ink)]'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {metrics.isDepleted ? '已用完' : `剩 ${metrics.remainingDays} 天`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 2: Workout / On-Demand Supplies */}
      {onDemandItems.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-medium tracking-wide text-[var(--ink-secondary)]">
                训练 / 按需补给
              </h2>
              <span className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                {checkedOnDemandCount}/{onDemandItems.length}
              </span>
            </div>
            {workoutPackItems.length > 1 && (
              <button
                type="button"
                onClick={onToggleWorkoutPack}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition active:scale-95 ${
                  allPackLogged
                    ? 'bg-[var(--ok-bg)] text-[var(--ok-ink)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--ink)]'
                }`}
              >
                <Dumbbell className="h-3 w-3" />
                {allPackLogged ? '今日已练' : '一键记今日训练'}
              </button>
            )}
          </div>

          <div className="divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
            {onDemandItems.map((item) => {
              const checked = checkedOnDemandIds.has(item.id);
              const metrics = getItemMetrics(item, todayStr);
              return (
                <div
                  key={item.id}
                  onClick={() => onToggleOnDemand(item.id)}
                  className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 transition active:bg-[var(--surface-subtle)]"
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
                      size="sm"
                    />
                    <div className="min-w-0">
                      <span
                        className={`block truncate text-[15px] font-medium transition ${
                          checked ? 'text-[var(--ink-muted)] line-through' : 'text-[var(--ink)]'
                        }`}
                      >
                        {item.name}
                      </span>
                      <p className="mt-0.5 truncate text-xs text-[var(--ink-secondary)]">
                        每次 {item.dosePerUse}
                        {item.unit}
                        {item.note ? ` · ${item.note}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    <p
                      className={`text-sm font-medium ${
                        checked ? 'text-[var(--ink)]' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      ¥{formatCurrency(metrics.costPerUse)}
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        metrics.isDepleted
                          ? 'font-medium text-[var(--danger-ink)]'
                          : metrics.isLowStock
                          ? 'font-medium text-[var(--warn-ink)]'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {metrics.isDepleted
                        ? '已用完'
                        : `剩 ${metrics.remainingUses} 次 · 约 ${metrics.remainingDays} 天`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 3: Fixed Cycle Amortized */}
      {cycleItems.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-medium tracking-wide text-[var(--ink-secondary)]">
              周期自动分摊
            </h2>
            <span className="text-[11px] text-[var(--ink-muted)]">自动计入今日成本</span>
          </div>

          <div className="divide-y divide-[var(--border)] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
            {cycleItems.map((item) => {
              const metrics = getItemMetrics(item, todayStr);
              return (
                <div
                  key={item.id}
                  onClick={() => onOpenEdit(item)}
                  className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3.5 transition active:bg-[var(--surface-subtle)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <ItemIconBadge
                      icon={item.icon}
                      name={item.name}
                      mode={item.mode}
                      muted={metrics.isDepleted}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-medium text-[var(--ink)]">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-xs tabular-nums text-[var(--ink-secondary)]">
                        ¥{item.cyclePrice || 0} / {item.cycleDays || 30} 天
                        {metrics.cycleEndDate ? ` · ${metrics.cycleEndDate} 到期` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-sm font-medium text-[var(--ink)]">
                      {metrics.isDepleted ? '¥0.00' : `¥${formatCurrency(metrics.costPerUse)}`}
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        metrics.isDepleted
                          ? 'inline-flex items-center gap-0.5 font-medium text-[var(--danger-ink)]'
                          : metrics.isLowStock
                          ? 'font-medium text-[var(--warn-ink)]'
                          : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {metrics.isDepleted ? (
                        <>
                          <AlertCircle className="h-3 w-3" />
                          已到期
                        </>
                      ) : (
                        `剩 ${metrics.remainingDays} 天`
                      )}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
