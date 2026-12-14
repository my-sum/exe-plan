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
  Zap,
} from 'lucide-react';
import { ConsumptionLog, CostItem, DietEntry, DietHabit, MealSlot } from '../types';
import { MEAL_META, REGULAR_MEAL_SLOTS } from '../data/dietPresets';
import {
  findRecentPreviousDietDay,
  formatCompactCurrency,
  formatCurrency,
  getDateTotalCost,
  getEstimatedDailyBaseline,
  getItemMetrics,
  getMonthTotalCost,
  getRecentDailyDietAvg,
} from '../utils/calculations';
import { formatFriendlyHeaderDate } from '../utils/date';
import { ItemIconBadge } from '../utils/icons';

interface TodayViewProps {
  todayStr: string;
  items: CostItem[];
  logs: ConsumptionLog[];
  dietLogs: DietEntry[];
  dietHabits: DietHabit[];
  dueReminders: CostItem[];
  onToggleDaily: (itemId: string) => void;
  onCheckAllDaily: () => void;
  onToggleOnDemand: (itemId: string) => void;
  onToggleWorkoutPack: () => void;
  onOpenDietSheet: (meal: MealSlot) => void;
  onCopyPreviousDiet: () => void;
  onInstantBuyHabit: (habit: DietHabit) => void;
  onOpenRestock: (item: CostItem) => void;
  onOpenEdit: (item: CostItem) => void;
  onOpenAdd: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  todayStr,
  items,
  logs,
  dietLogs,
  dietHabits,
  dueReminders,
  onToggleDaily,
  onCheckAllDaily,
  onToggleOnDemand,
  onToggleWorkoutPack,
  onOpenDietSheet,
  onCopyPreviousDiet,
  onInstantBuyHabit,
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
    () => getDateTotalCost(items, logs, todayStr, dietLogs),
    [items, logs, todayStr, dietLogs]
  );
  const dailyBaseline = useMemo(
    () => getEstimatedDailyBaseline(items, todayStr),
    [items, todayStr]
  );
  const recentDietAvg = useMemo(
    () => getRecentDailyDietAvg(dietLogs, todayStr),
    [dietLogs, todayStr]
  );
  const monthTotal = useMemo(
    () => getMonthTotalCost(items, logs, todayStr, dietLogs),
    [items, logs, todayStr, dietLogs]
  );

  const todayDietEntries = useMemo(
    () => dietLogs.filter((e) => e.date === todayStr),
    [dietLogs, todayStr]
  );
  const todayDietLump = useMemo(
    () => todayDietEntries.find((e) => e.meal === 'day') || null,
    [todayDietEntries]
  );
  const recentPreviousDiet = useMemo(
    () => (todayDietEntries.length === 0 ? findRecentPreviousDietDay(dietLogs, todayStr, 3) : null),
    [todayDietEntries.length, dietLogs, todayStr]
  );
  const instantBuyHabits = useMemo(
    () => dietHabits.filter((h) => h.meal === 'snack').slice(0, 5),
    [dietHabits]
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
              ¥{formatCurrency(dailyBaseline + recentDietAvg)}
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
              {todaySummary.dietCost > 0
                ? `补 ¥${formatCompactCurrency(todaySummary.dailyCost + todaySummary.cycleCost + todaySummary.ondemandCost)} · 餐 ¥${formatCompactCurrency(todaySummary.dietCost)}`
                : todaySummary.ondemandCost > 0
                ? `常 ¥${formatCompactCurrency(todaySummary.dailyCost + todaySummary.cycleCost)} · 训 ¥${formatCompactCurrency(todaySummary.ondemandCost)}`
                : `常 ¥${formatCurrency(todaySummary.dailyCost + todaySummary.cycleCost)}`}
            </p>
          </div>
        </div>
      </section>

      {/* Today's Daily Diet Card (Compact 1-row 4-column strip + Instant Buy-as-you-go bar) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-medium tracking-wide text-[var(--ink-secondary)]">
              今日饮食
            </h2>
            <span className="text-xs font-semibold tabular-nums text-[var(--ink)]">
              {todaySummary.dietCost > 0 ? `¥${formatCompactCurrency(todaySummary.dietCost)}` : '未记录'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {recentPreviousDiet && (
              <button
                type="button"
                onClick={onCopyPreviousDiet}
                title={recentPreviousDiet.preview}
                className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-fg)] transition active:scale-95"
              >
                <Zap className="h-3 w-3" />
                {recentPreviousDiet.isYesterday ? '同昨日' : '同上次'} ¥
                {formatCompactCurrency(recentPreviousDiet.totalCost)}
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenDietSheet(todayDietLump ? 'lunch' : 'day')}
              className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink)] transition active:scale-95"
            >
              {todayDietLump ? '改分餐' : '一口价'}
            </button>
          </div>
        </div>

        <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-2.5">
          {todayDietLump ? (
            <button
              type="button"
              onClick={() => onOpenDietSheet('day')}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-left transition active:scale-[0.99]"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--ink)]">今日总餐费（一口价）</p>
                <p className="mt-0.5 truncate text-xs text-[var(--ink-secondary)]">
                  {todayDietLump.tag}
                  {todayDietLump.note ? ` · ${todayDietLump.note}` : ''}
                </p>
              </div>
              <span className="shrink-0 text-base font-semibold tabular-nums text-[var(--ink)]">
                ¥{formatCompactCurrency(todayDietLump.cost)}
              </span>
            </button>
          ) : (
            <div className="grid grid-cols-4 gap-1.5">
              {REGULAR_MEAL_SLOTS.map((slot) => {
                const entries = todayDietEntries.filter((e) => e.meal === slot);
                const sum = entries.reduce((acc, e) => acc + e.cost, 0);
                const topHabit = dietHabits.find((h) => h.meal === slot);
                const filled = entries.length > 0;
                const desc = filled
                  ? entries.map((e) => e.note || e.tag).join('+')
                  : topHabit
                  ? topHabit.note || topHabit.tag
                  : slot === 'snack'
                  ? '咖啡/加餐'
                  : '快记';

                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => onOpenDietSheet(slot)}
                    className={`flex min-h-[60px] min-w-0 flex-col justify-between rounded-2xl border p-2 text-left transition active:scale-95 ${
                      filled
                        ? 'border-[var(--border-strong)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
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

          {/* Instant Buy-as-you-go Strip (Daily Coffee / Drinks: 1-tap add without opening sheet) */}
          {!todayDietLump && instantBuyHabits.length > 0 ? (
            <div className="mt-2 flex items-center gap-1.5 overflow-x-auto border-t border-[var(--border)] pt-2 no-scrollbar">
              <span className="shrink-0 text-[10.5px] font-medium text-[var(--ink-muted)]">
                现买直加
              </span>
              {instantBuyHabits.map((habit) => {
                const label = habit.note || habit.tag;
                const boughtCount = todayDietEntries.filter(
                  (e) => e.meal === 'snack' && (e.note || e.tag) === label
                ).length;
                return (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => onInstantBuyHabit(habit)}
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
          ) : (
            !todayDietLump &&
            todayDietEntries.length === 0 && (
              <p className="mt-2 px-1 text-[10.5px] text-[var(--ink-muted)]">
                {recentPreviousDiet
                  ? `${recentPreviousDiet.isYesterday ? '昨日' : '上次'}：${recentPreviousDiet.preview}`
                  : '无需建菜单 · 点任意一餐快记；咖啡等现买项放「饮/加」'}
              </p>
            )
          )}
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
