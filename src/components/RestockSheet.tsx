import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { CostItem } from '../types';
import { calculateRestockedUnitPrice, formatCurrency } from '../utils/calculations';
import { getTodayStr } from '../utils/date';
import { useLockBodyScroll, useViewportMetrics } from '../utils/useVisualViewport';

interface RestockSheetProps {
  item: CostItem;
  onClose: () => void;
  onConfirm: (payload: {
    addedQuantity?: number;
    purchasePrice: number;
    cycleDays?: number;
    cycleStartDate?: string;
  }) => void;
}

export const RestockSheet: React.FC<RestockSheetProps> = ({ item, onClose, onConfirm }) => {
  useLockBodyScroll();
  const { initialHeight } = useViewportMetrics();
  const topOffset = Math.round(Math.min(148, Math.max(88, initialHeight * 0.14)));
  const isCycle = item.mode === 'cycle';
  const [addedQty, setAddedQty] = useState(String(item.totalQuantity || 30));
  const [price, setPrice] = useState(
    String(isCycle ? item.cyclePrice || item.lastPurchasePrice : item.lastPurchasePrice)
  );
  const [cycleDays, setCycleDays] = useState(String(item.cycleDays || 30));
  const [cycleStartDate, setCycleStartDate] = useState(getTodayStr());

  const preview = useMemo(() => {
    const numPrice = Math.max(0, Number(price) || 0);
    if (isCycle) {
      const days = Math.max(1, Number(cycleDays) || 30);
      return {
        newRemainingLabel: `${days} 天`,
        newCostPerUse: numPrice / days,
      };
    }
    const add = Math.max(0.01, Number(addedQty) || 1);
    const nextQty = item.remainingQuantity + add;
    const nextUnitPrice = calculateRestockedUnitPrice(
      item.remainingQuantity,
      item.unitPrice,
      add,
      numPrice
    );
    const nextCostPerUse = nextUnitPrice * Math.max(0.01, item.dosePerUse || 1);
    return {
      newRemainingLabel: `${Math.round(nextQty * 100) / 100} ${item.unit}`,
      newCostPerUse: nextCostPerUse,
    };
  }, [isCycle, price, cycleDays, addedQty, item]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm({
      addedQuantity: isCycle ? undefined : Math.max(0.01, Number(addedQty) || 1),
      purchasePrice: Math.max(0, Number(price) || 0),
      cycleDays: isCycle ? Math.max(1, Number(cycleDays) || 30) : undefined,
      cycleStartDate: isCycle ? cycleStartDate : undefined,
    });
    onClose();
  };

  return (
    <div
      style={{ paddingTop: topOffset }}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-3 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <div
        style={{ maxHeight: Math.round(Math.max(280, initialHeight - topOffset - 24)) }}
        className="w-full max-w-md overflow-y-auto rounded-3xl bg-[var(--surface)] px-5 pb-5 pt-4 shadow-2xl animate-card-in no-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink)]">
              {isCycle ? '续期' : '快速补货'} · {item.name}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              {isCycle
                ? '重新开始一个新周期并更新每日分摊'
                : `当前余量 ${item.remainingQuantity} ${item.unit}，补货后自动加权均摊成本`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--ink-secondary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {isCycle ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    本次费用 (¥)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    周期天数
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={cycleDays}
                    onChange={(e) => setCycleDays(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--ink-secondary)]">生效日期</label>
                <input
                  type="date"
                  value={cycleStartDate}
                  onChange={(e) => setCycleStartDate(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                />
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[var(--ink-secondary)]">
                  新购数量 ({item.unit})
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.01"
                  required
                  value={addedQty}
                  onChange={(e) => setAddedQty(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--ink-secondary)]">
                  本次总价 (¥)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-sm tabular-nums text-[var(--ink)] outline-none focus:border-[var(--ink)]"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between rounded-2xl bg-[var(--surface-subtle)] px-4 py-3 text-xs tabular-nums">
            <span className="text-[var(--ink-secondary)]">
              更新后库存 <strong className="text-[var(--ink)]">{preview.newRemainingLabel}</strong>
            </span>
            <span className="text-[var(--ink-secondary)]">
              折合 <strong className="text-[var(--ink)]">¥{formatCurrency(preview.newCostPerUse)}</strong>
              {isCycle ? '/天' : '/次'}
            </span>
          </div>

          <button
            type="submit"
            className="h-11 w-full rounded-2xl bg-[var(--accent)] text-sm font-medium text-[var(--accent-fg)] transition active:scale-[0.98]"
          >
            确认{isCycle ? '续期' : '补货'}
          </button>
        </form>
      </div>
    </div>
  );
};
