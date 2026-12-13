import React from 'react';
import {
  Coffee,
  CreditCard,
  CupSoda,
  Droplets,
  Dumbbell,
  Flame,
  FlaskConical,
  HeartPulse,
  Package,
  Pill,
  Utensils,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { ItemIconKey, ItemMode } from '../types';

export interface IconOption {
  key: ItemIconKey;
  label: string;
  Icon: LucideIcon;
}

export const ITEM_ICON_OPTIONS: IconOption[] = [
  { key: 'pill', label: '补剂', Icon: Pill },
  { key: 'droplets', label: '鱼油/滴剂', Icon: Droplets },
  { key: 'zap', label: '能量饮', Icon: Zap },
  { key: 'cup', label: '蛋白/冲饮', Icon: CupSoda },
  { key: 'flask', label: '肌酸/粉剂', Icon: FlaskConical },
  { key: 'dumbbell', label: '训练', Icon: Dumbbell },
  { key: 'coffee', label: '咖啡', Icon: Coffee },
  { key: 'card', label: '月卡/会员', Icon: CreditCard },
  { key: 'utensils', label: '饮食', Icon: Utensils },
  { key: 'flame', label: '燃脂', Icon: Flame },
  { key: 'heart', label: '健康', Icon: HeartPulse },
  { key: 'package', label: '通用', Icon: Package },
];

const ICON_MAP: Record<ItemIconKey, LucideIcon> = ITEM_ICON_OPTIONS.reduce(
  (acc, item) => {
    acc[item.key] = item.Icon;
    return acc;
  },
  {} as Record<ItemIconKey, LucideIcon>
);

export function inferIconKey(name: string, mode: ItemMode): ItemIconKey {
  const n = name.toLowerCase();
  if (/鱼油|液体|滴|电解质|水/.test(n)) return 'droplets';
  if (/锌|镁|维|钙|片|粒|胶囊|益生菌/.test(n)) return 'pill';
  if (/魔爪|monster|红牛|氮泵|能量|战马|东鹏|咖啡因/.test(n)) return 'zap';
  if (/蛋白|奶|乳清|增肌|补给|摇/.test(n)) return 'cup';
  if (/肌酸|支链|bcaa|谷氨酰胺|粉/.test(n)) return 'flask';
  if (/咖啡|美式|拿铁|茶/.test(n)) return 'coffee';
  if (/月卡|年卡|季卡|次卡|会员|健身房|订阅|vip/.test(n)) return 'card';
  if (/练|健身|哑铃|护腕|镁粉|腰带/.test(n)) return 'dumbbell';
  if (/鸡胸|餐|蛋|燕麦|面包|饭/.test(n)) return 'utensils';
  if (/燃脂|左旋|热/.test(n)) return 'flame';
  if (/护肝|睡眠|褪黑素|心/.test(n)) return 'heart';

  if (mode === 'daily') return 'pill';
  if (mode === 'ondemand') return 'zap';
  return 'card';
}

export function resolveItemIconKey(
  icon: ItemIconKey | undefined,
  name: string,
  mode: ItemMode
): ItemIconKey {
  if (icon && ICON_MAP[icon]) return icon;
  return inferIconKey(name, mode);
}

interface ItemIconBadgeProps {
  icon?: ItemIconKey;
  name: string;
  mode: ItemMode;
  muted?: boolean;
  size?: 'xs' | 'sm' | 'md';
}

export const ItemIconBadge: React.FC<ItemIconBadgeProps> = ({
  icon,
  name,
  mode,
  muted = false,
  size = 'md',
}) => {
  const key = resolveItemIconKey(icon, name, mode);
  const Icon = ICON_MAP[key];

  const boxClass =
    size === 'xs'
      ? 'h-6 w-6 rounded-lg'
      : size === 'sm'
      ? 'h-8 w-8 rounded-xl'
      : 'h-9 w-9 rounded-xl';

  const iconClass =
    size === 'xs' ? 'h-3.5 w-3.5' : size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]';

  return (
    <span
      className={`flex shrink-0 items-center justify-center transition ${boxClass} ${
        muted
          ? 'bg-[var(--surface-subtle)]/70 text-[var(--ink-muted)]'
          : 'bg-[var(--surface-subtle)] text-[var(--ink)]'
      }`}
    >
      <Icon className={`${iconClass} stroke-[1.8]`} />
    </span>
  );
};
