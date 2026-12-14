import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { BarChart3, CalendarCheck2, Package } from 'lucide-react';
import { CostItem, DietHabit, MealSlot } from './types';
import { MEAL_META } from './data/dietPresets';
import { useDailyCostStore } from './store/useDailyCostStore';
import { getCurrentTimeHHMM, formatShortDate, getTodayStr } from './utils/date';
import { formatCompactCurrency, formatCurrency, getItemMetrics } from './utils/calculations';
import {
  dispatchPendingBrowserNotifications,
  getDueDailyReminders,
  syncNativeDailyReminders,
} from './utils/reminders';
import { TodayView } from './components/TodayView';
import { InventoryView } from './components/InventoryView';
import { StatsSettingsView } from './components/StatsSettingsView';
import { ItemFormSheet } from './components/ItemFormSheet';
import { RestockSheet } from './components/RestockSheet';
import { DietQuickSheet } from './components/DietQuickSheet';
import { DayEditSheet } from './components/DayEditSheet';

type TabKey = 'today' | 'inventory' | 'stats';

export const App: React.FC = () => {
  const store = useDailyCostStore();
  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [todayStr, setTodayStr] = useState(getTodayStr);
  const [nowHHMM, setNowHHMM] = useState(getCurrentTimeHHMM);

  // Modal sheets
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CostItem | null>(null);
  const [restockItemTarget, setRestockItemTarget] = useState<CostItem | null>(null);
  const [dietSheetTarget, setDietSheetTarget] = useState<{
    meal: MealSlot;
    dateStr: string;
  } | null>(null);
  const [editingDayDate, setEditingDayDate] = useState<string | null>(null);

  // Toast (with optional quick Undo action)
  const [toast, setToast] = useState<{ msg: string; onUndo?: () => void } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string, onUndo?: () => void) => {
    setToast({ msg, onUndo });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), onUndo ? 3400 : 2200);
  };

  // Sync theme class
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const dark =
        store.settings.theme === 'dark' ||
        (store.settings.theme === 'system' && mq.matches);
      root.classList.toggle('dark', dark);
      if (Capacitor.isNativePlatform()) {
        void StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
      }
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [store.settings.theme]);

  // Keep clock & date fresh every 30s
  useEffect(() => {
    const id = window.setInterval(() => {
      setTodayStr(getTodayStr());
      setNowHHMM(getCurrentTimeHHMM());
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const checkedDailyIds = useMemo(() => {
    const set = new Set<string>();
    for (const l of store.logs) {
      if (l.date === todayStr && l.mode === 'daily') set.add(l.itemId);
    }
    return set;
  }, [store.logs, todayStr]);

  const dueReminders = useMemo(
    () => getDueDailyReminders(store.items, checkedDailyIds, nowHHMM),
    [store.items, checkedDailyIds, nowHHMM]
  );

  // Dispatch browser notifications for due daily items
  useEffect(() => {
    if (dueReminders.length > 0 && store.settings.notificationsEnabled) {
      void dispatchPendingBrowserNotifications(
        dueReminders,
        store.settings.notificationsEnabled,
        todayStr
      );
    }
  }, [dueReminders, store.settings.notificationsEnabled, todayStr]);

  // Keep native Android repeating OS-level daily notifications synced
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      void syncNativeDailyReminders(store.items, store.settings.notificationsEnabled);
    }
  }, [store.items, store.settings.notificationsEnabled]);

  const lowStockCount = useMemo(
    () => store.items.filter((i) => getItemMetrics(i, todayStr).isLowStock).length,
    [store.items, todayStr]
  );

  const handleSwitchTab = (tab: TabKey) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormSheetOpen(true);
  };

  const handleOpenEdit = (item: CostItem) => {
    setEditingItem(item);
    setFormSheetOpen(true);
  };

  const handleSaveItem = (payload: Omit<CostItem, 'id' | 'createdAt'>, existingId?: string) => {
    if (existingId) {
      store.updateItem(existingId, payload);
      showToast(`已更新「${payload.name}」`);
    } else {
      store.addItem(payload);
      showToast(`已添加「${payload.name}」`);
    }
  };

  const handleToggleDaily = (itemId: string, dateStr: string = todayStr) => {
    const item = store.items.find((i) => i.id === itemId);
    const wasChecked = store.logs.some(
      (l) => l.date === dateStr && l.mode === 'daily' && l.itemId === itemId
    );
    store.toggleDailyCheckIn(itemId, dateStr);
    if (item) {
      const m = getItemMetrics(item, dateStr);
      const dayTag = dateStr === todayStr ? '今日' : formatShortDate(dateStr);
      showToast(
        wasChecked
          ? `已撤销「${item.name}」${dayTag}打卡`
          : `已打卡「${item.name}」· ¥${formatCurrency(m.costPerUse)}`
      );
    }
  };

  const handleCheckAllDaily = () => {
    store.checkAllDaily(todayStr);
    showToast('已全部打卡今日每日补剂');
  };

  const checkedOnDemandIds = useMemo(() => {
    const set = new Set<string>();
    for (const l of store.logs) {
      if (l.date === todayStr && l.mode === 'ondemand') set.add(l.itemId);
    }
    return set;
  }, [store.logs, todayStr]);

  const handleToggleOnDemand = (itemId: string, dateStr: string = todayStr) => {
    const item = store.items.find((i) => i.id === itemId);
    const wasChecked = store.logs.some(
      (l) => l.date === dateStr && l.mode === 'ondemand' && l.itemId === itemId
    );
    store.toggleOnDemandCheckIn(itemId, dateStr);
    if (item) {
      const m = getItemMetrics(item, dateStr);
      const dayTag = dateStr === todayStr ? '今日' : formatShortDate(dateStr);
      showToast(
        wasChecked
          ? `已取消「${item.name}」${dayTag}标记`
          : `已标记「${item.name}」· ¥${formatCurrency(m.costPerUse)}`
      );
    }
  };

  const handleToggleWorkoutPack = () => {
    const packItems = store.items.filter((i) => i.mode === 'ondemand' && i.inWorkoutPack);
    const allMarked =
      packItems.length > 0 && packItems.every((i) => checkedOnDemandIds.has(i.id));
    store.toggleWorkoutPack(todayStr);
    showToast(allMarked ? '已取消今日训练补给标记' : '已标记今日训练补给');
  };

  const dietSheetEntries = useMemo(() => {
    if (!dietSheetTarget) return [];
    return store.dietLogs.filter((e) => e.date === dietSheetTarget.dateStr);
  }, [store.dietLogs, dietSheetTarget]);

  const handleAddDietEntry = (
    payload: {
      meal: MealSlot;
      tag: string;
      note: string;
      cost: number;
    },
    dateStr: string = todayStr
  ) => {
    const created = store.addDietEntry({ ...payload, date: dateStr });
    const display = created.note || created.tag;
    const mealLabel = MEAL_META[created.meal].label;
    const prefix = dateStr === todayStr ? '' : `${formatShortDate(dateStr)} `;
    showToast(
      `已记${prefix}${mealLabel} · ${display} ¥${formatCompactCurrency(created.cost)}`,
      () => {
        store.deleteDietEntries([created.id]);
        showToast('已撤销刚才的饮食记录');
      }
    );
  };

  const handleDeleteDietEntry = (entryId: string) => {
    store.deleteDietEntries([entryId]);
    showToast('已删除该笔饮食记录');
  };

  const handleCopyPreviousDiet = (dateStr: string = todayStr) => {
    const res = store.copyPreviousDayDiet(dateStr);
    if (!res) return;
    showToast(
      `已沿用${res.isYesterday ? '前一天' : '上次'}饮食 · ¥${formatCompactCurrency(res.totalCost)}`,
      () => {
        store.deleteDietEntries(res.addedIds);
        showToast('已撤销沿用记录');
      }
    );
  };

  const handleInstantBuyHabit = (habit: DietHabit, dateStr: string = todayStr) => {
    const created = store.addDietEntry({
      date: dateStr,
      meal: habit.meal,
      tag: habit.tag,
      note: habit.note,
      cost: habit.cost,
    });
    const display = created.note || created.tag;
    showToast(
      `已现买直加 · ${display} +¥${formatCompactCurrency(created.cost)}`,
      () => {
        store.deleteDietEntries([created.id]);
        showToast(`已撤销「${display}」`);
      }
    );
  };

  const handleRemoveDietHabit = (habitId: string) => {
    store.removeDietHabit(habitId);
    showToast('已移出常吃/现买列表');
  };

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
      {/* Main Mobile-First Container */}
      <main className="mx-auto max-w-md px-4 safe-top">
        {activeTab === 'today' && (
          <TodayView
            todayStr={todayStr}
            items={store.items}
            logs={store.logs}
            dietLogs={store.dietLogs}
            dietHabits={store.dietHabits}
            dueReminders={dueReminders}
            onToggleDaily={(id) => handleToggleDaily(id, todayStr)}
            onCheckAllDaily={handleCheckAllDaily}
            onToggleOnDemand={(id) => handleToggleOnDemand(id, todayStr)}
            onToggleWorkoutPack={handleToggleWorkoutPack}
            onOpenDietSheet={(meal) => setDietSheetTarget({ meal, dateStr: todayStr })}
            onCopyPreviousDiet={() => handleCopyPreviousDiet(todayStr)}
            onInstantBuyHabit={(habit) => handleInstantBuyHabit(habit, todayStr)}
            onOpenRestock={setRestockItemTarget}
            onOpenEdit={handleOpenEdit}
            onOpenAdd={handleOpenAdd}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryView
            todayStr={todayStr}
            items={store.items}
            onOpenAdd={handleOpenAdd}
            onOpenEdit={handleOpenEdit}
            onOpenRestock={setRestockItemTarget}
          />
        )}

        {activeTab === 'stats' && (
          <StatsSettingsView
            todayStr={todayStr}
            items={store.items}
            logs={store.logs}
            dietLogs={store.dietLogs}
            dietHabits={store.dietHabits}
            settings={store.settings}
            onUpdateSettings={store.updateSettings}
            onRemoveDietHabit={handleRemoveDietHabit}
            onExportData={store.exportData}
            onImportData={store.importData}
            onResetDemo={store.resetToDemo}
            onClearAll={store.clearAllData}
            onOpenEdit={handleOpenEdit}
            onOpenDayEdit={setEditingDayDate}
            onToast={(msg) => showToast(msg)}
          />
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 animate-fade-in">
          <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-[var(--ink)] px-4 py-2 text-xs font-medium text-[var(--bg)] shadow-lg">
            <span>{toast.msg}</span>
            {toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  const undo = toast.onUndo;
                  setToast(null);
                  undo?.();
                }}
                className="rounded-full border border-current/25 px-2.5 py-0.5 text-[11px] font-semibold text-current active:opacity-75"
              >
                撤销
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Tab Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur-md safe-bottom">
        <div className="mx-auto grid max-w-md grid-cols-3 px-2 pt-2">
          {(
            [
              { key: 'today', label: '今日', Icon: CalendarCheck2, badge: 0 },
              { key: 'inventory', label: '库存', Icon: Package, badge: lowStockCount },
              { key: 'stats', label: '统计', Icon: BarChart3, badge: 0 },
            ] as const
          ).map(({ key, label, Icon, badge }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSwitchTab(key)}
                className={`relative flex flex-col items-center gap-1 py-1 text-[11px] font-medium transition ${
                  active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                <span className="relative">
                  <Icon className={`h-5 w-5 ${active ? 'stroke-[2.2]' : 'stroke-[1.7]'}`} />
                  {badge > 0 && (
                    <span className="absolute -right-1.5 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--warn-ink)] px-1 text-[9px] font-semibold text-white">
                      {badge}
                    </span>
                  )}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Add / Edit Bottom Sheet */}
      {formSheetOpen && (
        <ItemFormSheet
          initialItem={editingItem}
          onClose={() => setFormSheetOpen(false)}
          onSave={handleSaveItem}
          onDelete={(id) => {
            store.deleteItem(id);
            showToast('已删除物品');
          }}
        />
      )}

      {/* Past/Selected Day Edit Full-Screen Page */}
      {editingDayDate && (
        <DayEditSheet
          dateStr={editingDayDate}
          todayStr={todayStr}
          items={store.items}
          logs={store.logs}
          dietLogs={store.dietLogs}
          dietHabits={store.dietHabits}
          onClose={() => setEditingDayDate(null)}
          onToggleDaily={handleToggleDaily}
          onToggleOnDemand={handleToggleOnDemand}
          onOpenDietSheet={(meal, dateStr) => setDietSheetTarget({ meal, dateStr })}
          onCopyPreviousDiet={handleCopyPreviousDiet}
          onInstantBuyHabit={handleInstantBuyHabit}
          onDeleteDietEntry={handleDeleteDietEntry}
        />
      )}

      {/* Diet Quick Entry Sheet (works for both Today and Past Day editing) */}
      {dietSheetTarget && (
        <DietQuickSheet
          initialMeal={dietSheetTarget.meal}
          dateLabel={
            dietSheetTarget.dateStr === todayStr
              ? undefined
              : formatShortDate(dietSheetTarget.dateStr)
          }
          todayEntries={dietSheetEntries}
          habits={store.dietHabits}
          onClose={() => setDietSheetTarget(null)}
          onAddEntry={(payload) => handleAddDietEntry(payload, dietSheetTarget.dateStr)}
          onDeleteEntry={handleDeleteDietEntry}
        />
      )}

      {/* Restock Bottom Sheet */}
      {restockItemTarget && (
        <RestockSheet
          item={restockItemTarget}
          onClose={() => setRestockItemTarget(null)}
          onConfirm={(payload) => {
            store.restockItem(restockItemTarget.id, payload);
            showToast(
              restockItemTarget.mode === 'cycle'
                ? `已续期「${restockItemTarget.name}」`
                : `已补货「${restockItemTarget.name}」`
            );
          }}
        />
      )}
    </div>
  );
};
export default App;
