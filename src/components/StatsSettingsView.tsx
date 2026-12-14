import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  Bell,
  BellOff,
  ChevronDown,
  ChevronUp,
  Download,
  Moon,
  RotateCcw,
  Send,
  Smartphone,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppSettings, ConsumptionLog, CostItem, DietEntry, DietHabit } from '../types';
import { MEAL_META } from '../data/dietPresets';
import {
  formatCompactCurrency,
  formatCurrency,
  formatFrequencyLabel,
  getDateTotalCost,
  getEstimatedDailyBaseline,
  getItemMetrics,
  getMonthDietSummary,
  getMonthTotalCost,
  getRecentDailyDietAvg,
} from '../utils/calculations';
import { formatShortDate, getLastNDates } from '../utils/date';
import { ItemIconBadge } from '../utils/icons';
import {
  getNotificationPermission,
  getNotificationPermissionAsync,
  requestNotificationPermission,
  sendBrowserNotification,
  syncNativeDailyReminders,
} from '../utils/reminders';

interface StatsSettingsViewProps {
  todayStr: string;
  items: CostItem[];
  logs: ConsumptionLog[];
  dietLogs: DietEntry[];
  dietHabits: DietHabit[];
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRemoveDietHabit: (habitId: string) => void;
  onExportData: () => string;
  onImportData: (jsonText: string) => { ok: boolean; error?: string };
  onResetDemo: () => void;
  onClearAll: () => void;
  onOpenEdit: (item: CostItem) => void;
  onOpenDayEdit: (dateStr: string) => void;
  onToast: (msg: string) => void;
}

export const StatsSettingsView: React.FC<StatsSettingsViewProps> = ({
  todayStr,
  items,
  logs,
  dietLogs,
  dietHabits,
  settings,
  onUpdateSettings,
  onRemoveDietHabit,
  onExportData,
  onImportData,
  onResetDemo,
  onClearAll,
  onOpenEdit,
  onOpenDayEdit,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastBarTapRef = useRef<{ date: string; time: number } | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const [permState, setPermState] = useState(getNotificationPermission());
  const [showMonthlyDetail, setShowMonthlyDetail] = useState(false);
  const [tappedDayHint, setTappedDayHint] = useState<string | null>(null);
  const isNative = Capacitor.isNativePlatform();

  const handleBarTap = (dateStr: string, displayLabel: string) => {
    const now = Date.now();
    const prev = lastBarTapRef.current;
    if (prev && prev.date === dateStr && now - prev.time <= 420) {
      lastBarTapRef.current = null;
      setTappedDayHint(null);
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
      onOpenDayEdit(dateStr);
      return;
    }

    lastBarTapRef.current = { date: dateStr, time: now };
    setTappedDayHint(displayLabel);
    if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setTappedDayHint(null), 1800);
  };

  useEffect(() => {
    let active = true;
    void getNotificationPermissionAsync().then((p) => {
      if (active) setPermState(p);
    });
    return () => {
      active = false;
    };
  }, [settings.notificationsEnabled]);

  const last7Days = useMemo(() => {
    const dates = getLastNDates(7, todayStr);
    return dates.map((d) => ({
      date: d,
      label: formatShortDate(d),
      ...getDateTotalCost(items, logs, d, dietLogs),
    }));
  }, [items, logs, dietLogs, todayStr]);

  const hasDietInLast7Days = useMemo(
    () => last7Days.some((d) => d.dietCost > 0),
    [last7Days]
  );

  const maxDayTotal = useMemo(
    () => Math.max(10, ...last7Days.map((d) => d.total)),
    [last7Days]
  );

  const itemDailyBaseline = useMemo(
    () => getEstimatedDailyBaseline(items, todayStr),
    [items, todayStr]
  );
  const recentDietAvg = useMemo(
    () => getRecentDailyDietAvg(dietLogs, todayStr),
    [dietLogs, todayStr]
  );
  const dailyBaseline = itemDailyBaseline + recentDietAvg;
  const monthTotal = useMemo(
    () => getMonthTotalCost(items, logs, todayStr, dietLogs),
    [items, logs, dietLogs, todayStr]
  );
  const dietSummary = useMemo(
    () => getMonthDietSummary(dietLogs, todayStr),
    [dietLogs, todayStr]
  );
  const monthNonDietTotal = Math.max(0, monthTotal - dietSummary.monthDietTotal);
  const monthDietPct =
    monthTotal > 0 ? Math.round((dietSummary.monthDietTotal / monthTotal) * 100) : 0;

  const itemMonthlyBreakdown = useMemo(() => {
    return items
      .map((item) => ({
        item,
        metrics: getItemMetrics(item, todayStr),
        freqLabel: formatFrequencyLabel(item),
      }))
      .sort((a, b) => b.metrics.monthlyEstimatedCost - a.metrics.monthlyEstimatedCost);
  }, [items, todayStr]);

  const breakdown = useMemo(() => {
    let daily = 0;
    let ondemand = 0;
    let cycle = 0;
    for (const item of items) {
      const m = getItemMetrics(item, todayStr);
      if (item.mode === 'daily') daily += m.dailyEstimatedCost;
      else if (item.mode === 'ondemand') ondemand += m.dailyEstimatedCost;
      else cycle += m.dailyEstimatedCost;
    }
    const diet = recentDietAvg;
    const total = Math.max(0.01, daily + ondemand + cycle + diet);
    return {
      daily,
      ondemand,
      cycle,
      diet,
      dailyPct: Math.round((daily / total) * 100),
      ondemandPct: Math.round((ondemand / total) * 100),
      cyclePct: Math.round((cycle / total) * 100),
      dietPct: Math.round((diet / total) * 100),
    };
  }, [items, todayStr, recentDietAvg]);

  const dailyReminderItems = useMemo(
    () =>
      items
        .filter((i) => i.mode === 'daily')
        .sort((a, b) => (a.reminderTime || '99:99').localeCompare(b.reminderTime || '99:99')),
    [items]
  );

  const handleToggleNotifications = async () => {
    if (settings.notificationsEnabled) {
      onUpdateSettings({ notificationsEnabled: false });
      if (isNative) await syncNativeDailyReminders(items, false);
      onToast(isNative ? '已关闭系统定时通知（保留 App 内提醒）' : '已关闭浏览器推送提醒（保留 App 内提醒）');
      return;
    }
    const result = await requestNotificationPermission();
    setPermState(result);
    if (result === 'granted') {
      onUpdateSettings({ notificationsEnabled: true });
      if (isNative) await syncNativeDailyReminders(items, true);
      onToast(isNative ? '已开启安卓系统定时通知，后台关闭也能响' : '已开启浏览器定时提醒');
    } else if (result === 'denied') {
      onToast('系统已拦截通知权限，请在手机设置中开启「日耗」通知');
    } else if (result === 'unsupported') {
      onToast('当前浏览器不支持系统通知，将继续使用 App 内提醒');
    }
  };

  const handleTestNotification = async () => {
    const ok = await sendBrowserNotification(
      '日耗 · 测试提醒',
      '提醒已就绪，到点会提醒你打卡每日补剂',
      'test-notification'
    );
    onToast(ok ? '已发送测试通知' : '发送失败，请先开启通知权限');
  };

  const handleExport = async () => {
    const json = onExportData();
    if (isNative && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(json);
        onToast('备份 JSON 已复制到剪贴板，可粘贴保存');
        return;
      } catch {
        // Fall through to file download
      }
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-cost-backup-${todayStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('已导出 JSON 备份文件');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const res = onImportData(text);
      if (res.ok) onToast('数据已恢复');
      else onToast(res.error || '导入失败');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 pb-28">
      {/* Header */}
      <header className="pt-2">
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ink)]">统计与设置</h1>
        <p className="mt-0.5 text-xs text-[var(--ink-muted)]">成本趋势、每日提醒与数据备份</p>
      </header>

      {/* Summary metrics */}
      <section className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => items.length > 0 && setShowMonthlyDetail((v) => !v)}
            className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left transition active:scale-[0.98]"
          >
            <div className="flex items-center justify-between gap-1">
              <p className="text-xs text-[var(--ink-muted)]">预估月总花费</p>
              {items.length > 0 && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--ink-secondary)]">
                  {showMonthlyDetail ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums text-[var(--ink)]">
              ¥{formatCurrency(dailyBaseline * 30)}
            </p>
            <p className="mt-1 text-[11px] tabular-nums text-[var(--ink-secondary)]">
              折合 ¥{formatCurrency(dailyBaseline)} / 天
            </p>
          </button>
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-xs text-[var(--ink-muted)]">本月实际已花</p>
            <p className="mt-1.5 text-2xl font-semibold tabular-nums text-[var(--ink)]">
              ¥{formatCurrency(monthTotal)}
            </p>
            <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
              {dietSummary.monthDietTotal > 0
                ? `含日常饮食 ¥${formatCompactCurrency(dietSummary.monthDietTotal)}`
                : '按实际打卡与周期累计'}
            </p>
          </div>
        </div>

        {/* Collapsible Monthly Breakdown (expanded only when tapped) */}
        {showMonthlyDetail && itemMonthlyBreakdown.length > 0 && (
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 animate-fade-in">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                月费明细（按 30 天与各物品频率折算）
              </span>
              <span className="text-[11px] text-[var(--ink-muted)]">点击可改频率</span>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {itemMonthlyBreakdown.map(({ item, metrics, freqLabel }) => (
                <div
                  key={item.id}
                  onClick={() => onOpenEdit(item)}
                  className="flex cursor-pointer items-center justify-between gap-3 py-2.5 active:opacity-70"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <ItemIconBadge icon={item.icon} name={item.name} mode={item.mode} size="xs" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--ink)]">{item.name}</p>
                      <p className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                        ¥{formatCurrency(metrics.costPerUse)}
                        {item.mode === 'cycle' ? '/天' : '/次'} · {freqLabel}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-medium tabular-nums text-[var(--ink)]">
                    ¥{formatCurrency(metrics.monthlyEstimatedCost)}
                    <span className="text-[11px] font-normal text-[var(--ink-muted)]">/月</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 7-Day Minimalist Chart */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium text-[var(--ink)]">近 7 天花费</h2>
            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
              {tappedDayHint ? `再点一次修改 ${tappedDayHint} 的记录` : '双击某一天可补记或修改'}
            </p>
          </div>
          <span className="shrink-0 text-[11px] text-[var(--ink-muted)]">
            {hasDietInLast7Days ? '深色: 饮食 · 浅色: 补给' : '单位：元'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-7 items-end gap-1.5" style={{ height: 136 }}>
          {last7Days.map((day) => {
            const totalPct = Math.max(4, Math.round((day.total / maxDayTotal) * 100));
            const dietRatio = day.total > 0 ? day.dietCost / day.total : 0;
            const dietHeightPct = Math.round(dietRatio * 100);
            const isToday = day.date === todayStr;
            const displayLabel = isToday ? '今天' : day.label;
            const isHighlighted = tappedDayHint === displayLabel;
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => handleBarTap(day.date, displayLabel)}
                className={`flex h-full cursor-pointer select-none flex-col items-center justify-end gap-1.5 rounded-xl py-1 transition active:scale-95 ${
                  isHighlighted ? 'bg-[var(--surface-subtle)]' : ''
                }`}
              >
                <span className="text-[10px] tabular-nums text-[var(--ink-muted)]">
                  {day.total > 0 ? Math.round(day.total) : '0'}
                </span>
                <div className="flex w-full flex-1 items-end justify-center px-0.5">
                  <div
                    className="flex w-full max-w-[24px] flex-col-reverse overflow-hidden rounded-t-lg bg-[var(--surface-subtle)] transition-all duration-300"
                    style={{ height: `${totalPct}%` }}
                  >
                    {hasDietInLast7Days ? (
                      <>
                        <div
                          className="w-full bg-[var(--ink)]/22"
                          style={{ height: `${100 - dietHeightPct}%` }}
                        />
                        <div
                          className={`w-full ${isToday ? 'bg-[var(--ink)]' : 'bg-[var(--ink)]/75'}`}
                          style={{ height: `${dietHeightPct}%` }}
                        />
                      </>
                    ) : (
                      <div
                        className={`h-full w-full ${
                          isToday ? 'bg-[var(--ink)]' : 'bg-[var(--ink)]/20'
                        }`}
                      />
                    )}
                  </div>
                </div>
                <span
                  className={`text-[10px] tabular-nums ${
                    isToday || isHighlighted
                      ? 'font-semibold text-[var(--ink)]'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {displayLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Daily Baseline Composition */}
        <div className="mt-5 space-y-2 border-t border-[var(--border)] pt-4">
          {breakdown.diet > 0 && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--ink-secondary)]">日常饮食（近 14 天日均）</span>
              <span className="tabular-nums font-medium text-[var(--ink)]">
                ¥{formatCurrency(breakdown.diet)}/天 ({breakdown.dietPct}%)
              </span>
            </div>
          )}
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--ink-secondary)]">每日固定补剂</span>
            <span className="tabular-nums font-medium text-[var(--ink)]">
              ¥{formatCurrency(breakdown.daily)}/天 ({breakdown.dailyPct}%)
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--ink-secondary)]">训练 / 按需补给</span>
            <span className="tabular-nums font-medium text-[var(--ink)]">
              ¥{formatCurrency(breakdown.ondemand)}/天 ({breakdown.ondemandPct}%)
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--ink-secondary)]">周期自动分摊</span>
            <span className="tabular-nums font-medium text-[var(--ink)]">
              ¥{formatCurrency(breakdown.cycle)}/天 ({breakdown.cyclePct}%)
            </span>
          </div>
        </div>
      </section>

      {/* Diet Spending & Qualitative Insights */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-medium text-[var(--ink)]">日常饮食复盘</h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              看清吃饭开销与定性吃法，不碰热量焦虑
            </p>
          </div>
          {dietSummary.activeDietDays > 0 && (
            <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-1 text-[11px] font-medium tabular-nums text-[var(--ink-secondary)]">
              本月已记 {dietSummary.activeDietDays} 天
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-[var(--surface-subtle)] p-3.5">
          <div>
            <p className="text-[11px] text-[var(--ink-muted)]">本月餐饮累计</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--ink)]">
              ¥{formatCurrency(dietSummary.monthDietTotal)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--ink-muted)]">餐饮日均（有记录日）</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--ink)]">
              ¥{formatCurrency(dietSummary.dailyDietAvg)}
            </p>
          </div>
        </div>

        {monthTotal > 0 && dietSummary.monthDietTotal > 0 && (
          <div className="mt-3">
            <div className="flex h-2 overflow-hidden rounded-full bg-[var(--surface-subtle)]">
              <div
                className="h-full bg-[var(--accent)]"
                style={{ width: `${monthDietPct}%` }}
              />
              <div
                className="h-full bg-[var(--border-strong)]"
                style={{ width: `${100 - monthDietPct}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums text-[var(--ink-muted)]">
              <span>日常饮食 ¥{formatCompactCurrency(dietSummary.monthDietTotal)} ({monthDietPct}%)</span>
              <span>补给/周期 ¥{formatCompactCurrency(monthNonDietTotal)}</span>
            </div>
          </div>
        )}

        {/* Qualitative Tag Distribution */}
        <div className="mt-4 border-t border-[var(--border)] pt-3.5">
          <p className="text-xs font-medium text-[var(--ink-secondary)]">本月怎么吃的（定性分布）</p>
          {dietSummary.tagCounts.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--ink-muted)]">
              本月还没有饮食记录，去「今日」随便记一餐就会自动生成分布。
            </p>
          ) : (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {dietSummary.tagCounts.map(({ tag, count, totalCost }) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-xs text-[var(--ink)]"
                >
                  <span>{tag}</span>
                  <span className="tabular-nums text-[11px] text-[var(--ink-muted)]">
                    {count}次 · ¥{formatCompactCurrency(totalCost)}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Learned Frequent / Instant-Buy Habits */}
        {dietHabits.length > 0 && (
          <div className="mt-4 border-t border-[var(--border)] pt-3.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--ink-secondary)]">
                已记住的常吃 / 现买项
              </p>
              <span className="text-[11px] text-[var(--ink-muted)]">可随时移除</span>
            </div>
            <div className="mt-2 space-y-1.5">
              {dietHabits.slice(0, 8).map((habit) => (
                <div
                  key={habit.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                >
                  <div className="min-w-0 truncate text-[var(--ink)]">
                    <span className="font-semibold">{MEAL_META[habit.meal].short}</span>
                    <span className="mx-1 text-[var(--ink-muted)]">·</span>
                    <span>{habit.note || habit.tag}</span>
                    <span className="ml-1.5 text-[11px] text-[var(--ink-muted)]">
                      ({habit.tag})
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="tabular-nums text-[var(--ink-secondary)]">
                      ¥{formatCompactCurrency(habit.cost)} · {habit.count}次
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveDietHabit(habit.id)}
                      className="text-[11px] font-medium text-[var(--danger-ink)] active:opacity-60"
                    >
                      移除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Daily Reminders Section */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-medium text-[var(--ink)]">每日提醒</h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              {isNative
                ? '开启安卓系统定时通知，退出后台也能准时弹出'
                : 'App 内到点自动提示，可叠加浏览器通知'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleNotifications}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition active:scale-95 ${
              settings.notificationsEnabled && permState === 'granted'
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'border border-[var(--border-strong)] text-[var(--ink)]'
            }`}
          >
            {settings.notificationsEnabled && permState === 'granted' ? (
              <>
                <Bell className="h-3.5 w-3.5" />
                已开启
              </>
            ) : (
              <>
                <BellOff className="h-3.5 w-3.5" />
                开启通知
              </>
            )}
          </button>
        </div>

        {settings.notificationsEnabled && permState === 'granted' && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleTestNotification}
              className="inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)] underline underline-offset-4"
            >
              <Send className="h-3 w-3" />
              发一条测试通知
            </button>
          </div>
        )}

        {dailyReminderItems.length > 0 && (
          <div className="mt-4 divide-y divide-[var(--border)] border-t border-[var(--border)]">
            {dailyReminderItems.map((item) => (
              <div
                key={item.id}
                onClick={() => onOpenEdit(item)}
                className="flex cursor-pointer items-center justify-between py-3 text-sm active:opacity-70"
              >
                <span className="flex items-center gap-2 text-[var(--ink)]">
                  <ItemIconBadge icon={item.icon} name={item.name} mode={item.mode} size="xs" />
                  <span>{item.name}</span>
                </span>
                <span className="tabular-nums text-xs text-[var(--ink-secondary)]">
                  {item.reminderTime ? `每天 ${item.reminderTime}` : '未设时间'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Appearance */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-sm font-medium text-[var(--ink)]">外观主题</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {(
            [
              { key: 'system', label: '跟随系统', Icon: Smartphone },
              { key: 'light', label: '浅色', Icon: Sun },
              { key: 'dark', label: '深色', Icon: Moon },
            ] as const
          ).map(({ key, label, Icon }) => {
            const active = settings.theme === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onUpdateSettings({ theme: key })}
                className={`flex items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-medium transition ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Data Backup & Reset */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-sm font-medium text-[var(--ink)]">本地数据</h2>
        <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
          所有记录保存在本机浏览器，支持随时导出备份
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] py-2.5 text-xs font-medium text-[var(--ink)] transition active:scale-95"
          >
            <Download className="h-3.5 w-3.5" />
            导出备份
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] py-2.5 text-xs font-medium text-[var(--ink)] transition active:scale-95"
          >
            <Upload className="h-3.5 w-3.5" />
            导入恢复
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('填入示例数据（鱼油、锌镁片、魔爪、蛋白粉、月卡）？这会覆盖当前列表。')) {
                onResetDemo();
                onToast('已填入示例数据');
              }
            }}
            className="inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            填入示例数据
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('确定清空全部物品与记录吗？此操作不可撤销。')) {
                onClearAll();
                onToast('已清空所有数据');
              }
            }}
            className="inline-flex items-center gap-1 text-xs text-[var(--danger-ink)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            清空全部
          </button>
        </div>
      </section>
    </div>
  );
};
