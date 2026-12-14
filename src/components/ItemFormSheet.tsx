import React, { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { CostItem, ItemIconKey, ItemMode } from '../types';
import { QUICK_TEMPLATES } from '../data/presets';
import { formatCurrency } from '../utils/calculations';
import { getTodayStr } from '../utils/date';
import { inferIconKey, ITEM_ICON_OPTIONS, resolveItemIconKey } from '../utils/icons';
import { useLockBodyScroll, useViewportMetrics } from '../utils/useVisualViewport';

interface ItemFormSheetProps {
  initialItem: CostItem | null;
  onClose: () => void;
  onSave: (payload: Omit<CostItem, 'id' | 'createdAt'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
}

const MODE_OPTIONS: Array<{ key: ItemMode; title: string; desc: string }> = [
  { key: 'daily', title: '每日固定', desc: '到点提醒打卡' },
  { key: 'ondemand', title: '训练 / 按需', desc: '手动点一下扣减' },
  { key: 'cycle', title: '周期分摊', desc: '按天自动平摊' },
];

export const ItemFormSheet: React.FC<ItemFormSheetProps> = ({
  initialItem,
  onClose,
  onSave,
  onDelete,
}) => {
  useLockBodyScroll();
  const { keyboardHeight } = useViewportMetrics();
  const isEditing = Boolean(initialItem);

  const [mode, setMode] = useState<ItemMode>(initialItem?.mode || 'daily');
  const [name, setName] = useState(initialItem?.name || '');
  const [icon, setIcon] = useState<ItemIconKey>(
    initialItem
      ? resolveItemIconKey(initialItem.icon, initialItem.name, initialItem.mode)
      : 'pill'
  );
  const [iconManuallyPicked, setIconManuallyPicked] = useState<boolean>(Boolean(initialItem?.icon));
  const [note, setNote] = useState(initialItem?.note || '');
  const [alertThresholdDays, setAlertThresholdDays] = useState(
    String(initialItem?.alertThresholdDays ?? 7)
  );

  // Quantity fields
  const [totalPrice, setTotalPrice] = useState(
    String(initialItem?.lastPurchasePrice ?? '')
  );
  const [totalQuantity, setTotalQuantity] = useState(
    String(initialItem?.totalQuantity ?? '')
  );
  const [remainingQuantity, setRemainingQuantity] = useState(
    String(initialItem?.remainingQuantity ?? '')
  );
  const [unit, setUnit] = useState(initialItem?.unit || '粒');
  const [dosePerUse, setDosePerUse] = useState(String(initialItem?.dosePerUse ?? 1));

  // Daily reminder
  const [reminderTime, setReminderTime] = useState(initialItem?.reminderTime ?? '09:00');

  // On-demand fields (only for non-daily items: "every X days, Y times")
  const [frequencyDays, setFrequencyDays] = useState(
    String(initialItem?.frequencyDays ?? 7)
  );
  const [frequencyTimes, setFrequencyTimes] = useState(
    String(initialItem?.frequencyTimes ?? initialItem?.estimatedUsesPerWeek ?? 5)
  );
  const [inWorkoutPack, setInWorkoutPack] = useState(initialItem?.inWorkoutPack ?? true);

  // Cycle fields
  const [cyclePrice, setCyclePrice] = useState(String(initialItem?.cyclePrice ?? ''));
  const [cycleDays, setCycleDays] = useState(String(initialItem?.cycleDays ?? 30));
  const [cycleStartDate, setCycleStartDate] = useState(
    initialItem?.cycleStartDate || getTodayStr()
  );

  const applyTemplate = (preset: Partial<CostItem>) => {
    const nextMode = preset.mode || mode;
    const nextName = preset.name || name;
    if (preset.mode) setMode(preset.mode);
    if (preset.name) setName(preset.name);
    if (preset.icon) {
      setIcon(preset.icon);
      setIconManuallyPicked(true);
    } else {
      setIcon(inferIconKey(nextName, nextMode));
    }
    if (preset.totalQuantity !== undefined) {
      setTotalQuantity(String(preset.totalQuantity));
      setRemainingQuantity(String(preset.remainingQuantity ?? preset.totalQuantity));
    }
    if (preset.unit) setUnit(preset.unit);
    if (preset.dosePerUse !== undefined) setDosePerUse(String(preset.dosePerUse));
    if (preset.lastPurchasePrice !== undefined) setTotalPrice(String(preset.lastPurchasePrice));
    if (preset.reminderTime !== undefined) setReminderTime(preset.reminderTime);
    if (preset.frequencyDays !== undefined) setFrequencyDays(String(preset.frequencyDays));
    if (preset.frequencyTimes !== undefined) {
      setFrequencyTimes(String(preset.frequencyTimes));
    } else if (preset.estimatedUsesPerWeek !== undefined) {
      setFrequencyDays('7');
      setFrequencyTimes(String(preset.estimatedUsesPerWeek));
    }
    if (preset.inWorkoutPack !== undefined) setInWorkoutPack(preset.inWorkoutPack);
    if (preset.cyclePrice !== undefined) setCyclePrice(String(preset.cyclePrice));
    if (preset.cycleDays !== undefined) setCycleDays(String(preset.cycleDays));
    if (preset.alertThresholdDays !== undefined)
      setAlertThresholdDays(String(preset.alertThresholdDays));
  };

  const preview = useMemo(() => {
    if (mode === 'cycle') {
      const price = Math.max(0, Number(cyclePrice) || 0);
      const days = Math.max(1, Number(cycleDays) || 30);
      const daily = price / days;
      return {
        costPerUse: daily,
        monthlyCost: daily * 30,
        estDays: days,
      };
    }
    const price = Math.max(0, Number(totalPrice) || 0);
    const total = Math.max(0.01, Number(totalQuantity) || 1);
    const rem = Math.max(0, remainingQuantity === '' ? total : Number(remainingQuantity) || 0);
    const dose = Math.max(0.01, Number(dosePerUse) || 1);
    const unitPrice = price / total;
    const costPerUse = unitPrice * dose;
    const usesLeft = Math.floor(rem / dose);

    if (mode === 'daily') {
      return {
        costPerUse,
        monthlyCost: costPerUse * 30,
        estDays: usesLeft,
      };
    }

    const fDays = Math.max(1, Number(frequencyDays) || 7);
    const fTimes = Math.max(0.1, Number(frequencyTimes) || 1);
    const usesPerDay = fTimes / fDays;
    return {
      costPerUse,
      monthlyCost: costPerUse * usesPerDay * 30,
      estDays: usesLeft <= 0 ? 0 : Math.floor(usesLeft / usesPerDay),
    };
  }, [
    mode,
    cyclePrice,
    cycleDays,
    totalPrice,
    totalQuantity,
    remainingQuantity,
    dosePerUse,
    frequencyDays,
    frequencyTimes,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    const threshold = Math.max(0, Number(alertThresholdDays) || 7);

    if (mode === 'cycle') {
      const price = Math.max(0, Number(cyclePrice) || 0);
      const days = Math.max(1, Number(cycleDays) || 30);
      onSave(
        {
          name: trimmed,
          mode: 'cycle',
          icon,
          category: '固定周期',
          note: note.trim() || undefined,
          alertThresholdDays: threshold,
          totalQuantity: days,
          remainingQuantity: days,
          unit: '天',
          dosePerUse: 1,
          lastPurchasePrice: price,
          unitPrice: price / days,
          cyclePrice: price,
          cycleDays: days,
          cycleStartDate: cycleStartDate || getTodayStr(),
        },
        initialItem?.id
      );
      onClose();
      return;
    }

    const price = Math.max(0, Number(totalPrice) || 0);
    const total = Math.max(0.01, Number(totalQuantity) || 1);
    const rem =
      remainingQuantity === '' ? total : Math.max(0, Number(remainingQuantity) || 0);
    const dose = Math.max(0.01, Number(dosePerUse) || 1);
    const unitPrice =
      isEditing &&
      initialItem &&
      Number(totalPrice) === initialItem.lastPurchasePrice &&
      Number(totalQuantity) === initialItem.totalQuantity
        ? initialItem.unitPrice
        : price / total;

    onSave(
      {
        name: trimmed,
        mode,
        icon,
        category: mode === 'daily' ? '日常补剂' : '训练补给',
        note: note.trim() || undefined,
        alertThresholdDays: threshold,
        totalQuantity: total,
        remainingQuantity: rem,
        unit: unit.trim() || '份',
        dosePerUse: dose,
        lastPurchasePrice: price,
        unitPrice,
        reminderTime: mode === 'daily' ? reminderTime : undefined,
        frequencyDays:
          mode === 'ondemand' ? Math.max(1, Number(frequencyDays) || 7) : undefined,
        frequencyTimes:
          mode === 'ondemand' ? Math.max(0.1, Number(frequencyTimes) || 1) : undefined,
        inWorkoutPack: mode === 'ondemand' ? inWorkoutPack : undefined,
      },
      initialItem?.id
    );
    onClose();
  };

  const canSubmit = name.trim().length > 0;

  return (
    <form
      onSubmit={handleSubmit}
      className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] animate-fade-in"
    >
      {/* Fixed Native-Style Top Header (Pinned at top: 0, never jumps when keyboard opens) */}
      <header className="shrink-0 border-b border-[var(--border)] bg-[var(--surface)] safe-top">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 pb-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-2 py-1 text-sm font-medium text-[var(--ink-secondary)] active:opacity-60"
          >
            取消
          </button>
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {isEditing ? '编辑物品' : '添加物品'}
          </h2>
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-fg)] transition active:scale-95 disabled:opacity-40"
          >
            {isEditing ? '保存' : '添加'}
          </button>
        </div>
      </header>

      {/* Full-Height Scrollable Form Body (No shrinking box, no flying footer, smooth bottom buffer) */}
      <div
        style={{ paddingBottom: Math.max(140, keyboardHeight + 56) }}
        className="flex-1 overflow-y-auto px-4 pt-4"
      >
        <div className="mx-auto max-w-md space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
          {/* Quick Templates when creating */}
          {!isEditing && (
            <div>
              <p className="mb-2 text-[11px] text-[var(--ink-muted)]">快捷填充（可任意修改）</p>
              <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => applyTemplate(tpl.preset)}
                    className="shrink-0 rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs text-[var(--ink-secondary)] transition active:scale-95"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mode selector */}
          <div className="grid grid-cols-3 gap-2">
            {MODE_OPTIONS.map((opt) => {
              const active = mode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setMode(opt.key);
                    if (!iconManuallyPicked) {
                      setIcon(inferIconKey(name, opt.key));
                    }
                  }}
                  className={`rounded-2xl border p-2.5 text-left transition ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--ink)]'
                  }`}
                >
                  <p className="text-xs font-medium">{opt.title}</p>
                  <p
                    className={`mt-0.5 text-[10px] ${
                      active ? 'opacity-80' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Name */}
          <div>
            <label className="text-xs font-medium text-[var(--ink-secondary)]">物品名称</label>
            <input
              type="text"
              required
              placeholder="例如：锌镁片、魔爪、练后蛋白粉"
              value={name}
              onChange={(e) => {
                const nextName = e.target.value;
                setName(nextName);
                if (!iconManuallyPicked) {
                  setIcon(inferIconKey(nextName, mode));
                }
              }}
              className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
            />
          </div>

          {/* Minimalist Icon Picker */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[var(--ink-secondary)]">图标</label>
              <span className="text-[11px] text-[var(--ink-muted)]">
                {ITEM_ICON_OPTIONS.find((o) => o.key === icon)?.label}
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-6 gap-2">
              {ITEM_ICON_OPTIONS.map(({ key, label, Icon }) => {
                const active = icon === key;
                return (
                  <button
                    key={key}
                    type="button"
                    title={label}
                    aria-label={label}
                    onClick={() => {
                      setIcon(key);
                      setIconManuallyPicked(true);
                    }}
                    className={`flex h-10 items-center justify-center rounded-xl border transition active:scale-95 ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] stroke-[1.8]" />
                  </button>
                );
              })}
            </div>
          </div>

          {mode === 'cycle' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    周期总价 (¥)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="240"
                    value={cyclePrice}
                    onChange={(e) => setCyclePrice(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    有效天数
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="30"
                    value={cycleDays}
                    onChange={(e) => setCycleDays(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--ink-secondary)]">开始日期</label>
                <input
                  type="date"
                  value={cycleStartDate}
                  onChange={(e) => setCycleStartDate(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    购买总价 (¥)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="89"
                    value={totalPrice}
                    onChange={(e) => setTotalPrice(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    整瓶/整箱总数
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.01"
                    required
                    placeholder="60"
                    value={totalQuantity}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTotalQuantity(val);
                      if (!isEditing) setRemainingQuantity(val);
                    }}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">当前剩余</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    placeholder={totalQuantity || '60'}
                    value={remainingQuantity}
                    onChange={(e) => setRemainingQuantity(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">每次用量</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.01"
                    required
                    value={dosePerUse}
                    onChange={(e) => setDosePerUse(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">单位</label>
                  <input
                    type="text"
                    required
                    placeholder="粒/罐/勺"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                  />
                </div>
              </div>

              {mode === 'daily' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      每日提醒时间
                    </label>
                    <input
                      type="time"
                      value={reminderTime}
                      onChange={(e) => setReminderTime(e.target.value)}
                      className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      低库存提醒 (天)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={alertThresholdDays}
                      onChange={(e) => setAlertThresholdDays(e.target.value)}
                      className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                    />
                  </div>
                </div>
              ) : (
                <>
                  {/* Frequency setting: ONLY shown for non-daily on-demand items */}
                  <div>
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      使用频率（用于折算月费与剩余天数）
                    </label>
                    <div className="mt-1.5 flex items-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--ink)]">
                      <span className="shrink-0 text-xs text-[var(--ink-secondary)]">每</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="1"
                        required
                        aria-label="频率天数"
                        value={frequencyDays}
                        onChange={(e) => setFrequencyDays(e.target.value)}
                        className="w-16 rounded-xl bg-[var(--surface)] px-2.5 py-1 text-center text-sm font-medium tabular-nums text-[var(--ink)] outline-none ring-1 ring-[var(--border-strong)] focus:ring-[var(--ink)]"
                      />
                      <span className="shrink-0 text-xs text-[var(--ink-secondary)]">天用</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0.1"
                        required
                        aria-label="频率次数"
                        value={frequencyTimes}
                        onChange={(e) => setFrequencyTimes(e.target.value)}
                        className="w-16 rounded-xl bg-[var(--surface)] px-2.5 py-1 text-center text-sm font-medium tabular-nums text-[var(--ink)] outline-none ring-1 ring-[var(--border-strong)] focus:ring-[var(--ink)]"
                      />
                      <span className="shrink-0 text-xs text-[var(--ink-secondary)]">次</span>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      低库存提醒 (天)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={alertThresholdDays}
                      onChange={(e) => setAlertThresholdDays(e.target.value)}
                      className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-[var(--surface-subtle)] px-3.5 py-2.5">
                    <div>
                      <p className="text-xs font-medium text-[var(--ink)]">加入「一键记今日训练」</p>
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        点一次即可同时记录练前/练后多件补给
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={inWorkoutPack}
                      onChange={(e) => setInWorkoutPack(e.target.checked)}
                      className="h-4 w-4 accent-[var(--ink)]"
                    />
                  </label>
                </>
              )}
            </>
          )}

          {mode === 'cycle' && (
            <div>
              <label className="text-xs font-medium text-[var(--ink-secondary)]">
                到期前提醒 (天)
              </label>
              <input
                type="number"
                min="1"
                value={alertThresholdDays}
                onChange={(e) => setAlertThresholdDays(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
              />
            </div>
          )}

          {/* Optional note */}
          <div>
            <label className="text-xs font-medium text-[var(--ink-secondary)]">
              备注（可选）
            </label>
            <input
              type="text"
              placeholder="例如：睡前吃 / 练前 20 分钟喝"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)]"
            />
          </div>

          {/* Live Calculation Preview */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--surface-subtle)] px-3.5 py-3 text-center text-xs tabular-nums">
            <div>
              <p className="text-[10px] text-[var(--ink-muted)]">
                {mode === 'cycle' ? '每日成本' : '单次成本'}
              </p>
              <p className="mt-0.5 font-semibold text-[var(--ink)]">
                ¥{formatCurrency(preview.costPerUse)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[var(--ink-muted)]">预计月费</p>
              <p className="mt-0.5 font-semibold text-[var(--ink)]">
                ¥{formatCurrency(preview.monthlyCost)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[var(--ink-muted)]">预计可用</p>
              <p className="mt-0.5 font-semibold text-[var(--ink)]">{preview.estDays} 天</p>
            </div>
          </div>

          {/* Inline Bottom Actions (Non-fixed, stays in scroll flow so it never flies up on keyboard open) */}
          <div className="flex items-center gap-2.5 pt-1">
            {isEditing && initialItem && onDelete && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`确定删除「${initialItem.name}」吗？`)) {
                    onDelete(initialItem.id);
                    onClose();
                  }
                }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-strong)] text-[var(--danger-ink)] transition active:scale-95"
                aria-label="删除物品"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              disabled={!canSubmit}
              className="h-11 flex-1 rounded-2xl bg-[var(--accent)] text-sm font-medium text-[var(--accent-fg)] transition active:scale-[0.98] disabled:opacity-40"
            >
              {isEditing ? '保存修改' : '添加到日耗'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};
