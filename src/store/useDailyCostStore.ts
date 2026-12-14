import { useCallback, useEffect, useState } from 'react';
import {
  AppSettings,
  ConsumptionLog,
  CostItem,
  DietEntry,
  DietHabit,
  MealSlot,
  PersistedState,
  RegularMealSlot,
} from '../types';
import { createStarterItems } from '../data/presets';
import { createStarterDietSeed } from '../data/dietPresets';
import {
  calculateRestockedUnitPrice,
  findRecentPreviousDietDay,
  getItemMetrics,
} from '../utils/calculations';
import { getTodayStr } from '../utils/date';

const STORAGE_KEY = 'daily_cost_app_v1';

const DEFAULT_SETTINGS: AppSettings = {
  notificationsEnabled: false,
  theme: 'system',
};

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.items) && Array.isArray(parsed.logs)) {
        return {
          version: 2,
          items: parsed.items,
          logs: parsed.logs,
          dietLogs: Array.isArray(parsed.dietLogs) ? parsed.dietLogs : [],
          dietHabits: Array.isArray(parsed.dietHabits) ? parsed.dietHabits : [],
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
        };
      }
    }
  } catch {
    // Ignore storage errors and fall back to starter state
  }

  return {
    version: 2,
    items: [],
    logs: [],
    dietLogs: [],
    dietHabits: [],
    settings: DEFAULT_SETTINGS,
  };
}

function upsertDietHabit(
  habits: DietHabit[],
  meal: RegularMealSlot,
  tag: string,
  note: string,
  cost: number,
  now: number
): DietHabit[] {
  const cleanNote = note.trim();
  const idx = habits.findIndex(
    (h) =>
      h.meal === meal &&
      h.tag === tag &&
      h.note === cleanNote &&
      Math.abs(h.cost - cost) < 0.01
  );

  let next: DietHabit[];
  if (idx >= 0) {
    next = habits.map((h, i) =>
      i === idx ? { ...h, count: h.count + 1, lastUsedAt: now } : h
    );
  } else {
    next = [
      {
        id: generateId('habit'),
        meal,
        tag,
        note: cleanNote,
        cost,
        count: 1,
        lastUsedAt: now,
      },
      ...habits,
    ];
  }

  return next
    .sort((a, b) => b.count - a.count || b.lastUsedAt - a.lastUsedAt)
    .slice(0, 40);
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useDailyCostStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const addItem = useCallback((itemInput: Omit<CostItem, 'id' | 'createdAt'>) => {
    const newItem: CostItem = {
      ...itemInput,
      id: generateId('item'),
      createdAt: getTodayStr(),
    };
    setState((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    return newItem;
  }, []);

  const updateItem = useCallback((id: string, patch: Partial<CostItem>) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }, []);

  const deleteItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  }, []);

  const toggleDailyCheckIn = useCallback((itemId: string, dateStr: string = getTodayStr()) => {
    setState((prev) => {
      const item = prev.items.find((i) => i.id === itemId && i.mode === 'daily');
      if (!item) return prev;

      const existingLog = prev.logs.find(
        (l) => l.itemId === itemId && l.date === dateStr && l.mode === 'daily'
      );

      if (existingLog) {
        // Undo today's check-in and restore stock
        return {
          ...prev,
          items: prev.items.map((i) =>
            i.id === itemId
              ? {
                  ...i,
                  remainingQuantity: Math.round((i.remainingQuantity + existingLog.quantityUsed) * 1000) / 1000,
                }
              : i
          ),
          logs: prev.logs.filter((l) => l.id !== existingLog.id),
        };
      }

      // Check-in and deduct stock
      const metrics = getItemMetrics(item, dateStr);
      const qtyUsed = Math.max(0.01, item.dosePerUse || 1);
      const newLog: ConsumptionLog = {
        id: generateId('log'),
        date: dateStr,
        itemId: item.id,
        itemName: item.name,
        mode: 'daily',
        quantityUsed: qtyUsed,
        cost: metrics.costPerUse,
        timestamp: Date.now(),
      };

      return {
        ...prev,
        items: prev.items.map((i) =>
          i.id === itemId
            ? {
                ...i,
                remainingQuantity: Math.max(0, Math.round((i.remainingQuantity - qtyUsed) * 1000) / 1000),
              }
            : i
        ),
        logs: [...prev.logs, newLog],
      };
    });
  }, []);

  const checkAllDaily = useCallback((dateStr: string = getTodayStr()) => {
    setState((prev) => {
      const checkedIds = new Set(
        prev.logs.filter((l) => l.date === dateStr && l.mode === 'daily').map((l) => l.itemId)
      );
      const newLogs: ConsumptionLog[] = [];
      const updatedItems = prev.items.map((item) => {
        if (item.mode !== 'daily' || checkedIds.has(item.id)) return item;
        const metrics = getItemMetrics(item, dateStr);
        const qtyUsed = Math.max(0.01, item.dosePerUse || 1);
        newLogs.push({
          id: generateId('log'),
          date: dateStr,
          itemId: item.id,
          itemName: item.name,
          mode: 'daily',
          quantityUsed: qtyUsed,
          cost: metrics.costPerUse,
          timestamp: Date.now(),
        });
        return {
          ...item,
          remainingQuantity: Math.max(0, Math.round((item.remainingQuantity - qtyUsed) * 1000) / 1000),
        };
      });

      if (newLogs.length === 0) return prev;
      return {
        ...prev,
        items: updatedItems,
        logs: [...prev.logs, ...newLogs],
      };
    });
  }, []);

  const toggleOnDemandCheckIn = useCallback((itemId: string, dateStr: string = getTodayStr()) => {
    setState((prev) => {
      const item = prev.items.find((i) => i.id === itemId && i.mode === 'ondemand');
      if (!item) return prev;

      const existingLogs = prev.logs.filter(
        (l) => l.itemId === itemId && l.date === dateStr && l.mode === 'ondemand'
      );

      if (existingLogs.length > 0) {
        const totalRestored = existingLogs.reduce((sum, l) => sum + l.quantityUsed, 0);
        const existingIds = new Set(existingLogs.map((l) => l.id));
        return {
          ...prev,
          items: prev.items.map((i) =>
            i.id === itemId
              ? {
                  ...i,
                  remainingQuantity: Math.round((i.remainingQuantity + totalRestored) * 1000) / 1000,
                }
              : i
          ),
          logs: prev.logs.filter((l) => !existingIds.has(l.id)),
        };
      }

      const metrics = getItemMetrics(item, dateStr);
      const qtyUsed = Math.max(0.01, item.dosePerUse || 1);
      const newLog: ConsumptionLog = {
        id: generateId('log'),
        date: dateStr,
        itemId: item.id,
        itemName: item.name,
        mode: 'ondemand',
        quantityUsed: qtyUsed,
        cost: metrics.costPerUse,
        timestamp: Date.now(),
      };

      return {
        ...prev,
        items: prev.items.map((i) =>
          i.id === itemId
            ? {
                ...i,
                remainingQuantity: Math.max(0, Math.round((i.remainingQuantity - qtyUsed) * 1000) / 1000),
              }
            : i
        ),
        logs: [...prev.logs, newLog],
      };
    });
  }, []);

  const toggleWorkoutPack = useCallback((dateStr: string = getTodayStr()) => {
    setState((prev) => {
      const packItems = prev.items.filter((i) => i.mode === 'ondemand' && i.inWorkoutPack);
      if (packItems.length === 0) return prev;

      const loggedTodayIds = new Set(
        prev.logs.filter((l) => l.date === dateStr && l.mode === 'ondemand').map((l) => l.itemId)
      );
      const allMarked = packItems.every((i) => loggedTodayIds.has(i.id));

      if (allMarked) {
        // Unmark all pack items for today
        const packIds = new Set(packItems.map((i) => i.id));
        const restoredMap = new Map<string, number>();
        const remainingLogs = prev.logs.filter((l) => {
          if (l.date === dateStr && l.mode === 'ondemand' && packIds.has(l.itemId)) {
            restoredMap.set(l.itemId, (restoredMap.get(l.itemId) || 0) + l.quantityUsed);
            return false;
          }
          return true;
        });

        return {
          ...prev,
          items: prev.items.map((item) => {
            const restored = restoredMap.get(item.id);
            if (!restored) return item;
            return {
              ...item,
              remainingQuantity: Math.round((item.remainingQuantity + restored) * 1000) / 1000,
            };
          }),
          logs: remainingLogs,
        };
      }

      // Mark only the unmarked pack items
      const targetIds = new Set(packItems.filter((i) => !loggedTodayIds.has(i.id)).map((i) => i.id));
      const newLogs: ConsumptionLog[] = [];

      const updatedItems = prev.items.map((item) => {
        if (!targetIds.has(item.id)) return item;
        const metrics = getItemMetrics(item, dateStr);
        const qtyUsed = Math.max(0.01, item.dosePerUse || 1);
        newLogs.push({
          id: generateId('log'),
          date: dateStr,
          itemId: item.id,
          itemName: item.name,
          mode: 'ondemand',
          quantityUsed: qtyUsed,
          cost: metrics.costPerUse,
          timestamp: Date.now(),
        });
        return {
          ...item,
          remainingQuantity: Math.max(0, Math.round((item.remainingQuantity - qtyUsed) * 1000) / 1000),
        };
      });

      return {
        ...prev,
        items: updatedItems,
        logs: [...prev.logs, ...newLogs],
      };
    });
  }, []);

  const restockItem = useCallback(
    (
      itemId: string,
      payload: {
        addedQuantity?: number;
        purchasePrice: number;
        cycleDays?: number;
        cycleStartDate?: string;
      }
    ) => {
      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          if (item.id !== itemId) return item;

          if (item.mode === 'cycle') {
            const days = Math.max(1, payload.cycleDays || item.cycleDays || 30);
            const price = Math.max(0, payload.purchasePrice);
            return {
              ...item,
              cyclePrice: price,
              cycleDays: days,
              cycleStartDate: payload.cycleStartDate || getTodayStr(),
              lastPurchasePrice: price,
              unitPrice: price / days,
              totalQuantity: days,
              remainingQuantity: days,
            };
          }

          const addedQty = Math.max(0.01, payload.addedQuantity || item.totalQuantity || 1);
          const newUnitPrice = calculateRestockedUnitPrice(
            item.remainingQuantity,
            item.unitPrice,
            addedQty,
            payload.purchasePrice
          );
          const nextRemaining = Math.round((item.remainingQuantity + addedQty) * 1000) / 1000;

          return {
            ...item,
            totalQuantity: Math.max(addedQty, nextRemaining),
            remainingQuantity: nextRemaining,
            lastPurchasePrice: payload.purchasePrice,
            unitPrice: newUnitPrice,
          };
        }),
      }));
    },
    []
  );

  const addDietEntry = useCallback(
    (payload: {
      date?: string;
      meal: MealSlot;
      tag: string;
      note: string;
      cost: number;
    }): DietEntry => {
      const now = Date.now();
      const dateStr = payload.date || getTodayStr();
      const safeCost = Math.max(0, Math.round(payload.cost * 100) / 100);
      const cleanNote = payload.note.trim();
      const newEntry: DietEntry = {
        id: generateId('diet'),
        date: dateStr,
        meal: payload.meal,
        tag: payload.tag,
        note: cleanNote,
        cost: safeCost,
        timestamp: now,
      };

      setState((prev) => {
        if (payload.meal === 'day') {
          const others = prev.dietLogs.filter((e) => e.date !== dateStr);
          return {
            ...prev,
            dietLogs: [...others, newEntry],
          };
        }

        const filtered = prev.dietLogs.filter(
          (e) => !(e.date === dateStr && e.meal === 'day')
        );
        const nextHabits = upsertDietHabit(
          prev.dietHabits,
          payload.meal,
          payload.tag,
          cleanNote,
          safeCost,
          now
        );

        return {
          ...prev,
          dietLogs: [...filtered, newEntry],
          dietHabits: nextHabits,
        };
      });

      return newEntry;
    },
    []
  );

  const deleteDietEntries = useCallback((entryIds: string[]) => {
    if (entryIds.length === 0) return;
    const idSet = new Set(entryIds);
    setState((prev) => ({
      ...prev,
      dietLogs: prev.dietLogs.filter((e) => !idSet.has(e.id)),
    }));
  }, []);

  const copyPreviousDayDiet = useCallback(
    (
      targetDateStr: string = getTodayStr()
    ): { addedIds: string[]; totalCost: number; count: number; isYesterday: boolean } | null => {
      const recent = findRecentPreviousDietDay(state.dietLogs, targetDateStr, 3);
      if (!recent || recent.entries.length === 0) return null;

      const now = Date.now();
      const copied: DietEntry[] = recent.entries.map((entry, idx) => ({
        ...entry,
        id: generateId(`dietc${idx}`),
        date: targetDateStr,
        timestamp: now + idx,
      }));

      setState((prev) => ({
        ...prev,
        dietLogs: [
          ...prev.dietLogs.filter((e) => e.date !== targetDateStr),
          ...copied,
        ],
      }));

      return {
        addedIds: copied.map((c) => c.id),
        totalCost: recent.totalCost,
        count: copied.length,
        isYesterday: recent.isYesterday,
      };
    },
    [state.dietLogs]
  );

  const removeDietHabit = useCallback((habitId: string) => {
    setState((prev) => ({
      ...prev,
      dietHabits: prev.dietHabits.filter((h) => h.id !== habitId),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const exportData = useCallback((): string => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importData = useCallback((jsonText: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<PersistedState>;
      if (!Array.isArray(parsed.items) || !Array.isArray(parsed.logs)) {
        return { ok: false, error: '文件格式不正确，缺少 items 或 logs 字段' };
      }
      setState({
        version: 2,
        items: parsed.items,
        logs: parsed.logs,
        dietLogs: Array.isArray(parsed.dietLogs) ? parsed.dietLogs : [],
        dietHabits: Array.isArray(parsed.dietHabits) ? parsed.dietHabits : [],
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      });
      return { ok: true };
    } catch {
      return { ok: false, error: '无法解析 JSON 文件' };
    }
  }, []);

  const resetToDemo = useCallback(() => {
    const today = getTodayStr();
    const dietSeed = createStarterDietSeed(today);
    setState({
      version: 2,
      items: createStarterItems(today),
      logs: [],
      dietLogs: dietSeed.dietLogs,
      dietHabits: dietSeed.dietHabits,
      settings: state.settings,
    });
  }, [state.settings]);

  const clearAllData = useCallback(() => {
    setState({
      version: 2,
      items: [],
      logs: [],
      dietLogs: [],
      dietHabits: [],
      settings: state.settings,
    });
  }, [state.settings]);

  return {
    items: state.items,
    logs: state.logs,
    dietLogs: state.dietLogs,
    dietHabits: state.dietHabits,
    settings: state.settings,
    addItem,
    updateItem,
    deleteItem,
    toggleDailyCheckIn,
    checkAllDaily,
    toggleOnDemandCheckIn,
    toggleWorkoutPack,
    restockItem,
    addDietEntry,
    deleteDietEntries,
    copyPreviousDayDiet,
    removeDietHabit,
    updateSettings,
    exportData,
    importData,
    resetToDemo,
    clearAllData,
  };
}
