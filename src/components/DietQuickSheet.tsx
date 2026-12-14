import React, { useMemo, useState } from 'react';
import { Trash2, X, Zap } from 'lucide-react';
import { DietEntry, DietHabit, MealSlot } from '../types';
import {
  DIET_QUICK_PRICES,
  DIET_STARTER_PRESETS,
  DIET_TAGS,
  MEAL_META,
} from '../data/dietPresets';
import { formatCompactCurrency } from '../utils/calculations';
import { useLockBodyScroll, useViewportMetrics } from '../utils/useVisualViewport';

interface DietQuickSheetProps {
  initialMeal: MealSlot;
  dateLabel?: string;
  todayEntries: DietEntry[];
  habits: DietHabit[];
  onClose: () => void;
  onAddEntry: (payload: {
    meal: MealSlot;
    tag: string;
    note: string;
    cost: number;
  }) => void;
  onDeleteEntry: (entryId: string) => void;
}

const SHEET_MEAL_TABS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack', 'day'];

export const DietQuickSheet: React.FC<DietQuickSheetProps> = ({
  initialMeal,
  dateLabel,
  todayEntries,
  habits,
  onClose,
  onAddEntry,
  onDeleteEntry,
}) => {
  useLockBodyScroll();
  const { initialHeight, keyboardHeight } = useViewportMetrics();

  const [meal, setMeal] = useState<MealSlot>(initialMeal);
  const [priceStr, setPriceStr] = useState('');
  const [tag, setTag] = useState('');
  const [note, setNote] = useState('');

  const mealEntries = useMemo(
    () => todayEntries.filter((e) => e.meal === meal),
    [todayEntries, meal]
  );

  const learnedForMeal = useMemo(() => {
    if (meal === 'day') return [];
    return habits.filter((h) => h.meal === meal).slice(0, 6);
  }, [habits, meal]);

  const starterPresets = DIET_STARTER_PRESETS[meal];
  const quickPrices = DIET_QUICK_PRICES[meal];

  const parsedPrice = parseFloat(priceStr);
  const isValidPrice = Number.isFinite(parsedPrice) && parsedPrice > 0;

  // Stable upper-center pixel position (never changes when soft keyboard opens)
  const topOffset = Math.round(Math.min(126, Math.max(76, initialHeight * 0.13)));
  const cardMaxHeight = Math.round(Math.max(360, initialHeight - topOffset - 24));

  const handleSwitchMeal = (nextMeal: MealSlot) => {
    setMeal(nextMeal);
    setPriceStr('');
    setTag('');
    setNote('');
  };

  const handleInstantLogHabit = (habit: DietHabit) => {
    onAddEntry({
      meal: habit.meal,
      tag: habit.tag,
      note: habit.note,
      cost: habit.cost,
    });
    onClose();
  };

  const handleApplyPreset = (preset: { tag: string; note: string; cost: number }) => {
    setPriceStr(String(preset.cost));
    setTag(preset.tag);
    setNote(preset.note);
  };

  const handleAdjustPrice = (delta: number) => {
    const current = parseFloat(priceStr) || 0;
    const next = Math.max(0, Math.round((current + delta) * 10) / 10);
    setPriceStr(next > 0 ? String(next) : '');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPrice) return;
    const resolvedTag = tag || (meal === 'snack' ? '咖啡饮品' : '外卖');
    const resolvedNote = note.trim() || (meal === 'day' ? '今日总餐费' : '');
    onAddEntry({
      meal,
      tag: resolvedTag,
      note: resolvedNote,
      cost: parsedPrice,
    });
    onClose();
  };

  const meta = MEAL_META[meal];
  const dayWord = dateLabel ? `${dateLabel} ` : '今日';
  const submitLabel =
    meal === 'day'
      ? isValidPrice
        ? `记为${dayWord}总餐费 · ¥${formatCompactCurrency(parsedPrice)}`
        : `记为${dayWord}总餐费`
      : isValidPrice
      ? `记入${dateLabel ? `${dateLabel} ` : ''}${meta.label} · ¥${formatCompactCurrency(parsedPrice)}`
      : `记入${dateLabel ? `${dateLabel} ` : ''}${meta.label}`;

  return (
    <div
      style={{ paddingTop: topOffset }}
      className="fixed inset-0 z-[60] flex items-start justify-center bg-black/40 px-3 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        style={{ maxHeight: cardMaxHeight }}
        className="flex w-full max-w-md flex-col overflow-hidden rounded-3xl bg-[var(--surface)] shadow-2xl animate-card-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header with quick Save pill (always reachable even while keyboard is open) */}
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-[var(--ink)]">
              {meal === 'day'
                ? `速记${dayWord}总餐费`
                : `${dateLabel ? `补记 ${dateLabel}` : '记一笔'} · ${meta.label}`}
            </h2>
            {mealEntries.length > 0 && (
              <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--ink-secondary)]">
                已记 {mealEntries.length} 笔
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isValidPrice && (
              <button
                type="submit"
                className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-semibold tabular-nums text-[var(--accent-fg)] transition active:scale-95"
              >
                记入 ¥{formatCompactCurrency(parsedPrice)}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--ink-secondary)] active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body (Card height never shrinks when keyboard opens; bottom padding expands cleanly if scrolled) */}
        <div
          style={{ paddingBottom: keyboardHeight > 0 ? Math.max(20, keyboardHeight - 30) : 18 }}
          className="flex-1 space-y-3.5 overflow-y-auto px-4 pt-3 no-scrollbar"
        >
          {/* Meal Switcher */}
          <div className="grid grid-cols-5 gap-1 rounded-2xl bg-[var(--surface-subtle)] p-1">
            {SHEET_MEAL_TABS.map((slot) => {
              const active = slot === meal;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => handleSwitchMeal(slot)}
                  className={`rounded-xl py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-[var(--surface)] font-semibold text-[var(--ink)] shadow-sm'
                      : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {MEAL_META[slot].short}
                </button>
              );
            })}
          </div>

          {/* Learned Frequent Habits (Single-row horizontal strip — 1-tap instant commit) */}
          {learnedForMeal.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                <Zap className="h-3 w-3 text-[var(--ok-ink)]" />
                常吃直记
              </span>
              {learnedForMeal.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => handleInstantLogHabit(h)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--ok-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--ok-ink)] transition active:scale-95"
                >
                  <span>{h.note || h.tag}</span>
                  <span className="tabular-nums opacity-80">¥{formatCompactCurrency(h.cost)}</span>
                </button>
              ))}
            </div>
          )}

          {/* Upper Typing Zone: Amount + Optional Note (Sits cleanly above soft keyboard) */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 py-2">
              <span className="text-lg font-semibold text-[var(--ink-secondary)]">¥</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder="输入金额"
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                className="w-full bg-transparent text-2xl font-semibold tabular-nums text-[var(--ink)] outline-none placeholder:text-base placeholder:font-normal placeholder:text-[var(--ink-muted)]"
              />
              <div className="flex shrink-0 items-center gap-1">
                {[-2, 2, 5].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => handleAdjustPrice(delta)}
                    className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-[11px] font-semibold tabular-nums text-[var(--ink)] active:scale-95"
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              maxLength={24}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="可选短备注：如 牛肉面 / 瑞幸生椰拿铁（不填也能存）"
              className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)] focus:border-[var(--ink)] focus:bg-[var(--surface)]"
            />

            {/* Quick Price Row */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {quickPrices.map((p) => {
                const selected = parsedPrice === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriceStr(String(p))}
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-xs tabular-nums transition active:scale-95 ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent)] font-medium text-[var(--accent-fg)]'
                        : 'border-[var(--border-strong)] bg-[var(--surface-subtle)] text-[var(--ink)]'
                    }`}
                  >
                    ¥{p}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lower Pure-Tap Zone: Qualitative Tags */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">大概怎么吃的</span>
              <span className="text-[11px] text-[var(--ink-muted)]">定性标签 · 不算热量</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DIET_TAGS.map((t) => {
                const selected = tag === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTag(selected ? '' : t)}
                    className={`rounded-full border px-3 py-1 text-xs transition active:scale-95 ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent)] font-medium text-[var(--accent-fg)]'
                        : 'border-[var(--border-strong)] bg-[var(--surface-subtle)] text-[var(--ink)]'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lower Pure-Tap Zone: Starter Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--ink-secondary)]">
                {learnedForMeal.length === 0 ? '点一下快速填入（不用打字）' : '快捷模板'}
              </span>
              <span className="text-[11px] text-[var(--ink-muted)]">填入后可改价</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {starterPresets.map((preset) => {
                const selected = tag === preset.tag && note === preset.note;
                return (
                  <button
                    key={`${preset.tag}-${preset.note}`}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition active:scale-95 ${
                      selected
                        ? 'border-[var(--accent)] bg-[var(--accent)] font-medium text-[var(--accent-fg)]'
                        : 'border-[var(--border-strong)] bg-[var(--surface-subtle)] text-[var(--ink)]'
                    }`}
                  >
                    <span>{preset.note}</span>
                    <span className="tabular-nums opacity-75">¥{formatCompactCurrency(preset.cost)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Submit button in normal flow (never flies up when keyboard opens) */}
          <button
            type="submit"
            disabled={!isValidPrice}
            className="w-full rounded-2xl bg-[var(--accent)] py-3 text-sm font-semibold text-[var(--accent-fg)] transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitLabel}
          </button>

          {/* Existing entries in this meal today */}
          {mealEntries.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--ink-secondary)]">
                  今日{meta.label}已记明细
                </span>
                <span className="text-[11px] text-[var(--ink-muted)]">上方可直接再记一笔</span>
              </div>
              <div className="space-y-1.5">
                {mealEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                  >
                    <span className="truncate text-[var(--ink)]">
                      {entry.note ? `${entry.tag} · ${entry.note}` : entry.tag}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-semibold tabular-nums text-[var(--ink)]">
                        ¥{formatCompactCurrency(entry.cost)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        className="inline-flex items-center text-[var(--danger-ink)] active:opacity-60"
                        aria-label="删除"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Contextual Hint for Buy-as-you-go Snack/Drinks */}
          {meal === 'snack' && (
            <p className="rounded-2xl bg-[var(--surface-subtle)] px-3 py-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
              适合每天现买、不囤货的咖啡/饮品：买了直接记，没买今天就是 0，不进库存；记过 1 次后会自动出现在首页「现买直加」栏。
            </p>
          )}
        </div>
      </form>
    </div>
  );
};
