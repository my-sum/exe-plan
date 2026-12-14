export type ItemMode = 'daily' | 'ondemand' | 'cycle';

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'day';
export type RegularMealSlot = Exclude<MealSlot, 'day'>;

export type ItemIconKey =
  | 'pill'
  | 'droplets'
  | 'zap'
  | 'cup'
  | 'flask'
  | 'dumbbell'
  | 'coffee'
  | 'card'
  | 'utensils'
  | 'flame'
  | 'heart'
  | 'package';

export interface CostItem {
  id: string;
  name: string;
  mode: ItemMode;
  icon?: ItemIconKey;
  category: string;
  note?: string;
  createdAt: string;
  alertThresholdDays: number;

  // Quantity-based items ('daily' | 'ondemand')
  totalQuantity: number;
  remainingQuantity: number;
  unit: string;
  dosePerUse: number;
  lastPurchasePrice: number;
  unitPrice: number; // cost per 1 unit (e.g. per pill / can / scoop)

  // Daily fixed items ('daily')
  reminderTime?: string; // "HH:mm"

  // On-demand / workout items ('ondemand')
  frequencyDays?: number; // e.g., every 7 days
  frequencyTimes?: number; // e.g., 5 times
  estimatedUsesPerWeek?: number; // legacy fallback
  inWorkoutPack?: boolean;

  // Cycle amortized items ('cycle')
  cyclePrice?: number;
  cycleDays?: number;
  cycleStartDate?: string; // "YYYY-MM-DD"
}

export interface ConsumptionLog {
  id: string;
  date: string; // "YYYY-MM-DD"
  itemId: string;
  itemName: string;
  mode: 'daily' | 'ondemand';
  quantityUsed: number;
  cost: number;
  timestamp: number;
}

export interface DietEntry {
  id: string;
  date: string; // "YYYY-MM-DD"
  meal: MealSlot;
  tag: string;
  note: string;
  cost: number;
  timestamp: number;
}

export interface DietHabit {
  id: string;
  meal: RegularMealSlot;
  tag: string;
  note: string;
  cost: number;
  count: number;
  lastUsedAt: number;
}

export interface AppSettings {
  notificationsEnabled: boolean;
  theme: 'system' | 'light' | 'dark';
}

export interface PersistedState {
  version: number;
  items: CostItem[];
  logs: ConsumptionLog[];
  dietLogs: DietEntry[];
  dietHabits: DietHabit[];
  settings: AppSettings;
}

export interface ItemMetrics {
  costPerUse: number; // single consumption cost (or daily cost for cycle)
  dailyEstimatedCost: number; // amortized daily cost
  monthlyEstimatedCost: number; // 30-day estimated cost based on frequency
  remainingUses: number; // remaining servings (or remaining days for cycle)
  remainingDays: number; // estimated remaining days
  progressPercent: number; // 0-100
  isLowStock: boolean;
  isDepleted: boolean;
  cycleEndDate?: string;
}
