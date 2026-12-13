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
import { AppSettings, ConsumptionLog, CostItem } from '../types';
import {
  formatCurrency,
  formatFrequencyLabel,
  getDateTotalCost,
  getEstimatedDailyBaseline,
  getItemMetrics,
  getMonthTotalCost,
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
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportData: () => string;
  onImportData: (jsonText: string) => { ok: boolean; error?: string };
  onResetDemo: () => void;
  onClearAll: () => void;
  onOpenEdit: (item: CostItem) => void;
  onToast: (msg: string) => void;
}

export const StatsSettingsView: React.FC<StatsSettingsViewProps> = ({
  todayStr,
  items,
  logs,
  settings,
  onUpdateSettings,
  onExportData,
  onImportData,
  onResetDemo,
  onClearAll,
  onOpenEdit,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [permState, setPermState] = useState(getNotificationPermission());
  const [showMonthlyDetail, setShowMonthlyDetail] = useState(false);
  const isNative = Capacitor.isNativePlatform();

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
      ...getDateTotalCost(items, logs, d),
    }));
  }, [items, logs, todayStr]);

  const maxDayTotal = useMemo(
    () => Math.max(10, ...last7Days.map((d) => d.total)),
    [last7Days]
  );

  const dailyBaseline = useMemo(
    () => getEstimatedDailyBaseline(items, todayStr),
    [items, todayStr]
  );
  const monthTotal = useMemo(
    () => getMonthTotalCost(items, logs, todayStr),
    [items, logs, todayStr]
  );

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
    const total = Math.max(0.01, daily + ondemand + cycle);
    return {
      daily,
      ondemand,
      cycle,
      dailyPct: Math.round((daily / total) * 100),
      ondemandPct: Math.round((ondemand / total) * 100),
      cyclePct: Math.round((cycle / total) * 100),
    };
  }, [items, todayStr]);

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
            <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">按实际打卡与周期累计</p>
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
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-[var(--ink)]">近 7 天花费</h2>
          <span className="text-[11px] text-[var(--ink-muted)]">单位：元</span>
        </div>

        <div className="mt-5 grid grid-cols-7 items-end gap-2" style={{ height: 128 }}>
          {last7Days.map((day) => {
            const pct = Math.max(4, Math.round((day.total / maxDayTotal) * 100));
            const isToday = day.date === todayStr;
            return (
              <div key={day.date} className="flex h-full flex-col items-center justify-end gap-1.5">
                <span className="text-[10px] tabular-nums text-[var(--ink-muted)]">
                  {day.total > 0 ? Math.round(day.total) : '0'}
                </span>
                <div className="flex w-full flex-1 items-end justify-center">
                  <div
                    className={`w-full max-w-[24px] rounded-t-lg transition-all duration-300 ${
                      isToday ? 'bg-[var(--ink)]' : 'bg-[var(--ink)]/20'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span
                  className={`text-[10px] tabular-nums ${
                    isToday ? 'font-semibold text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {isToday ? '今天' : day.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Daily Baseline Composition */}
        <div className="mt-5 space-y-2 border-t border-[var(--border)] pt-4">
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
