import { DietEntry, DietHabit, MealSlot, RegularMealSlot } from '../types';
import { addDays, getTodayStr } from '../utils/date';

export const MEAL_META: Record<MealSlot, { key: MealSlot; label: string; short: string }> = {
  breakfast: { key: 'breakfast', label: '早餐', short: '早' },
  lunch: { key: 'lunch', label: '午餐', short: '午' },
  dinner: { key: 'dinner', label: '晚餐', short: '晚' },
  snack: { key: 'snack', label: '饮品/加餐', short: '饮/加' },
  day: { key: 'day', label: '全天', short: '全天' },
};

export const REGULAR_MEAL_SLOTS: RegularMealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export const DIET_TAGS: string[] = [
  '外卖',
  '食堂',
  '自己做',
  '轻食',
  '聚餐',
  '咖啡饮品',
  '便利店',
];

export interface DietPreset {
  tag: string;
  note: string;
  cost: number;
}

export const DIET_STARTER_PRESETS: Record<MealSlot, DietPreset[]> = {
  breakfast: [
    { tag: '便利店', note: '包子豆浆', cost: 8 },
    { tag: '食堂', note: '食堂早餐', cost: 7 },
    { tag: '自己做', note: '鸡蛋燕麦', cost: 6 },
    { tag: '咖啡饮品', note: '咖啡+面包', cost: 18 },
  ],
  lunch: [
    { tag: '食堂', note: '食堂打菜', cost: 15 },
    { tag: '外卖', note: '外卖快餐', cost: 26 },
    { tag: '轻食', note: '鸡胸肉轻食', cost: 28 },
    { tag: '自己做', note: '自己带饭', cost: 12 },
  ],
  dinner: [
    { tag: '自己做', note: '在家做饭', cost: 14 },
    { tag: '外卖', note: '外卖晚餐', cost: 28 },
    { tag: '食堂', note: '食堂晚餐', cost: 15 },
    { tag: '聚餐', note: '下馆子/聚餐', cost: 65 },
  ],
  snack: [
    { tag: '咖啡饮品', note: '瑞幸美式', cost: 9.9 },
    { tag: '咖啡饮品', note: '无糖茶/水', cost: 6 },
    { tag: '咖啡饮品', note: '奶茶果茶', cost: 18 },
    { tag: '便利店', note: '水果/酸奶', cost: 12 },
  ],
  day: [
    { tag: '食堂', note: '工作日三餐', cost: 38 },
    { tag: '外卖', note: '三餐外卖', cost: 65 },
    { tag: '自己做', note: '全天自己做', cost: 28 },
    { tag: '聚餐', note: '含聚餐全天', cost: 110 },
  ],
};

export const DIET_QUICK_PRICES: Record<MealSlot, number[]> = {
  breakfast: [6, 8, 10, 12, 15, 20],
  lunch: [12, 15, 18, 22, 28, 35],
  dinner: [12, 15, 22, 28, 45, 65],
  snack: [6, 9.9, 12, 15, 18, 28],
  day: [30, 40, 50, 65, 85, 120],
};

export function createStarterDietSeed(todayStr: string = getTodayStr()): {
  dietLogs: DietEntry[];
  dietHabits: DietHabit[];
} {
  const yesterday = addDays(todayStr, -1);
  const now = Date.now();

  const dietLogs: DietEntry[] = [
    {
      id: 'diet-demo-1',
      date: yesterday,
      meal: 'breakfast',
      tag: '自己做',
      note: '鸡蛋吐司',
      cost: 8,
      timestamp: now - 86400000,
    },
    {
      id: 'diet-demo-2',
      date: yesterday,
      meal: 'lunch',
      tag: '食堂',
      note: '食堂两荤一素',
      cost: 16,
      timestamp: now - 72000000,
    },
    {
      id: 'diet-demo-3',
      date: yesterday,
      meal: 'dinner',
      tag: '轻食',
      note: '鸡胸肉拌饭',
      cost: 21,
      timestamp: now - 54000000,
    },
    {
      id: 'diet-demo-4',
      date: yesterday,
      meal: 'snack',
      tag: '咖啡饮品',
      note: '瑞幸美式',
      cost: 9.9,
      timestamp: now - 68000000,
    },
  ];

  const dietHabits: DietHabit[] = [
    {
      id: 'habit-demo-1',
      meal: 'breakfast',
      tag: '自己做',
      note: '鸡蛋吐司',
      cost: 8,
      count: 3,
      lastUsedAt: now - 86400000,
    },
    {
      id: 'habit-demo-2',
      meal: 'lunch',
      tag: '食堂',
      note: '食堂两荤一素',
      cost: 16,
      count: 3,
      lastUsedAt: now - 72000000,
    },
    {
      id: 'habit-demo-3',
      meal: 'dinner',
      tag: '轻食',
      note: '鸡胸肉拌饭',
      cost: 21,
      count: 2,
      lastUsedAt: now - 54000000,
    },
    {
      id: 'habit-demo-4',
      meal: 'snack',
      tag: '咖啡饮品',
      note: '瑞幸美式',
      cost: 9.9,
      count: 3,
      lastUsedAt: now - 68000000,
    },
    {
      id: 'habit-demo-5',
      meal: 'snack',
      tag: '咖啡饮品',
      note: '无糖茶',
      cost: 6,
      count: 2,
      lastUsedAt: now - 90000000,
    },
  ];

  return { dietLogs, dietHabits };
}
