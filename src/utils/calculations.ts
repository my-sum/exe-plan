import { ConsumptionLog, CostItem, DietEntry, ItemMetrics } from '../types';
import { addDays, diffDays, getTodayStr } from './date';

export function formatCurrency(value: number): string {
  if (!Number.isFinite(value)) return '0.00';
  return value.toFixed(2);
}

export function formatCompactCurrency(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function getOnDemandFrequency(item: CostItem): { days: number; times: number } {
  const days = Math.max(1, item.frequencyDays ?? 7);
  const times = Math.max(0.1, item.frequencyTimes ?? item.estimatedUsesPerWeek ?? 5);
  return { days, times };
}

export function formatFrequencyLabel(item: CostItem): string {
  if (item.mode === 'daily') return '每天 1 次';
  if (item.mode === 'cycle') return `每 ${Math.max(1, item.cycleDays || 30)} 天周期`;
  const { days, times } = getOnDemandFrequency(item);
  return `每 ${days} 天 ${times} 次`;
}

export function getItemMetrics(item: CostItem, todayStr: string = getTodayStr()): ItemMetrics {
  if (item.mode === 'cycle') {
    const cycleDays = Math.max(1, item.cycleDays || 30);
    const cyclePrice = Math.max(0, item.cyclePrice || 0);
    const startDate = item.cycleStartDate || todayStr;
    const endDate = addDays(startDate, cycleDays);
    const elapsed = diffDays(startDate, todayStr);
    const remainingDays = Math.max(0, cycleDays - Math.max(0, elapsed));
    const dailyCost = cyclePrice / cycleDays;
    const progressPercent = Math.max(0, Math.min(100, Math.round((remainingDays / cycleDays) * 100)));
    const isDepleted = remainingDays <= 0;
    const isLowStock = remainingDays <= item.alertThresholdDays;

    const dailyEstimatedCost = isDepleted ? 0 : dailyCost;

    return {
      costPerUse: dailyCost,
      dailyEstimatedCost,
      monthlyEstimatedCost: dailyEstimatedCost * 30,
      remainingUses: remainingDays,
      remainingDays,
      progressPercent,
      isLowStock,
      isDepleted,
      cycleEndDate: endDate,
    };
  }

  const dose = Math.max(0.01, item.dosePerUse || 1);
  const remainingQty = Math.max(0, item.remainingQuantity || 0);
  const totalQty = Math.max(dose, item.totalQuantity || dose);
  const costPerUse = Math.max(0, item.unitPrice || 0) * dose;
  const remainingUses = Math.floor(remainingQty / dose + 1e-9);
  const progressPercent = Math.max(0, Math.min(100, Math.round((remainingQty / totalQty) * 100)));

  if (item.mode === 'daily') {
    const remainingDays = remainingUses;
    const isDepleted = remainingUses <= 0;
    const isLowStock = remainingDays <= item.alertThresholdDays;
    return {
      costPerUse,
      dailyEstimatedCost: costPerUse,
      monthlyEstimatedCost: costPerUse * 30,
      remainingUses,
      remainingDays,
      progressPercent,
      isLowStock,
      isDepleted,
    };
  }

  // 'ondemand': compute accurately from "every X days, Y times"
  const { days, times } = getOnDemandFrequency(item);
  const usesPerDay = times / days;
  const remainingDays = remainingUses <= 0 ? 0 : Math.floor(remainingUses / usesPerDay);
  const dailyEstimatedCost = costPerUse * usesPerDay;
  const monthlyEstimatedCost = dailyEstimatedCost * 30;
  const isDepleted = remainingUses <= 0;
  const isLowStock = remainingDays <= item.alertThresholdDays || remainingUses <= 1;

  return {
    costPerUse,
    dailyEstimatedCost,
    monthlyEstimatedCost,
    remainingUses,
    remainingDays,
    progressPercent,
    isLowStock,
    isDepleted,
  };
}

export function getCycleCostForDate(items: CostItem[], dateStr: string): number {
  return items.reduce((sum, item) => {
    if (item.mode !== 'cycle') return sum;
    const start = item.cycleStartDate || dateStr;
    const days = Math.max(1, item.cycleDays || 30);
    const elapsed = diffDays(start, dateStr);
    if (elapsed >= 0 && elapsed < days) {
      return sum + (item.cyclePrice || 0) / days;
    }
    return sum;
  }, 0);
}

export function getDateTotalCost(
  items: CostItem[],
  logs: ConsumptionLog[],
  dateStr: string,
  dietLogs: DietEntry[] = []
): {
  total: number;
  dailyCost: number;
  ondemandCost: number;
  cycleCost: number;
  dietCost: number;
} {
  let dailyCost = 0;
  let ondemandCost = 0;
  let dietCost = 0;

  for (const log of logs) {
    if (log.date !== dateStr) continue;
    if (log.mode === 'daily') dailyCost += log.cost;
    else ondemandCost += log.cost;
  }

  for (const entry of dietLogs) {
    if (entry.date === dateStr) {
      dietCost += entry.cost;
    }
  }

  const cycleCost = getCycleCostForDate(items, dateStr);
  return {
    total: dailyCost + ondemandCost + cycleCost + dietCost,
    dailyCost,
    ondemandCost,
    cycleCost,
    dietCost,
  };
}

export function getMonthTotalCost(
  items: CostItem[],
  logs: ConsumptionLog[],
  todayStr: string = getTodayStr(),
  dietLogs: DietEntry[] = []
): number {
  const [y, m, d] = todayStr.split('-').map(Number);
  const monthPrefix = `${y}-${String(m).padStart(2, '0')}`;

  let logSum = 0;
  for (const log of logs) {
    if (log.date.startsWith(monthPrefix) && log.date <= todayStr) {
      logSum += log.cost;
    }
  }

  let dietSum = 0;
  for (const entry of dietLogs) {
    if (entry.date.startsWith(monthPrefix) && entry.date <= todayStr) {
      dietSum += entry.cost;
    }
  }

  let cycleSum = 0;
  for (let day = 1; day <= d; day++) {
    const dt = `${monthPrefix}-${String(day).padStart(2, '0')}`;
    cycleSum += getCycleCostForDate(items, dt);
  }

  return logSum + dietSum + cycleSum;
}

export function getRecentDailyDietAvg(
  dietLogs: DietEntry[],
  todayStr: string = getTodayStr(),
  windowDays: number = 14
): number {
  const startDate = addDays(todayStr, -(Math.max(1, windowDays) - 1));
  const byDay = new Map<string, number>();
  for (const entry of dietLogs) {
    if (entry.date >= startDate && entry.date <= todayStr) {
      byDay.set(entry.date, (byDay.get(entry.date) || 0) + entry.cost);
    }
  }
  if (byDay.size === 0) return 0;
  let sum = 0;
  for (const val of byDay.values()) sum += val;
  return sum / byDay.size;
}

export function getMonthDietSummary(
  dietLogs: DietEntry[],
  todayStr: string = getTodayStr()
): {
  monthDietTotal: number;
  activeDietDays: number;
  dailyDietAvg: number;
  tagCounts: Array<{ tag: string; count: number; totalCost: number }>;
} {
  const [y, m] = todayStr.split('-').map(Number);
  const monthPrefix = `${y}-${String(m).padStart(2, '0')}`;

  let monthDietTotal = 0;
  const activeDates = new Set<string>();
  const tagMap = new Map<string, { count: number; totalCost: number }>();

  for (const entry of dietLogs) {
    if (!entry.date.startsWith(monthPrefix) || entry.date > todayStr) continue;
    monthDietTotal += entry.cost;
    activeDates.add(entry.date);
    const prev = tagMap.get(entry.tag) || { count: 0, totalCost: 0 };
    tagMap.set(entry.tag, { count: prev.count + 1, totalCost: prev.totalCost + entry.cost });
  }

  const activeDietDays = activeDates.size;
  const dailyDietAvg = activeDietDays > 0 ? monthDietTotal / activeDietDays : 0;
  const tagCounts = Array.from(tagMap.entries())
    .map(([tag, data]) => ({ tag, count: data.count, totalCost: data.totalCost }))
    .sort((a, b) => b.count - a.count || b.totalCost - a.totalCost);

  return {
    monthDietTotal,
    activeDietDays,
    dailyDietAvg,
    tagCounts,
  };
}

export function findRecentPreviousDietDay(
  dietLogs: DietEntry[],
  todayStr: string = getTodayStr(),
  lookbackDays: number = 3
): {
  date: string;
  isYesterday: boolean;
  entries: DietEntry[];
  totalCost: number;
  preview: string;
} | null {
  for (let offset = 1; offset <= lookbackDays; offset++) {
    const candidateDate = addDays(todayStr, -offset);
    const allForDay = dietLogs.filter((e) => e.date === candidateDate);
    if (allForDay.length === 0) continue;

    // Prefer copying main meals (breakfast/lunch/dinner/day) so optional buy-as-you-go drinks stay optional
    const mainMeals = allForDay.filter((e) => e.meal !== 'snack');
    const chosen = mainMeals.length > 0 ? mainMeals : allForDay;
    const totalCost = chosen.reduce((s, e) => s + e.cost, 0);
    const preview = chosen.map((e) => e.note || e.tag).join(' · ');

    return {
      date: candidateDate,
      isYesterday: offset === 1,
      entries: chosen,
      totalCost,
      preview,
    };
  }
  return null;
}

export function getEstimatedDailyBaseline(items: CostItem[], todayStr: string = getTodayStr()): number {
  return items.reduce((sum, item) => sum + getItemMetrics(item, todayStr).dailyEstimatedCost, 0);
}

export function calculateRestockedUnitPrice(
  currentRemainingQty: number,
  currentUnitPrice: number,
  addedQty: number,
  addedPrice: number
): number {
  const safeRem = Math.max(0, currentRemainingQty);
  const safeAdd = Math.max(0.01, addedQty);
  const totalQty = safeRem + safeAdd;
  const totalValue = safeRem * Math.max(0, currentUnitPrice) + Math.max(0, addedPrice);
  return totalValue / totalQty;
}
