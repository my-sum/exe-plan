import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { CostItem } from '../types';
import { getCurrentTimeHHMM, getTodayStr } from './date';

const NOTIFIED_KEY = 'daily_cost_notified_v1';
const ANDROID_CHANNEL_ID = 'daily-supplements';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function isNotificationSupported(): boolean {
  if (Capacitor.isNativePlatform()) return true;
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function getNotificationPermissionAsync(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotifications.checkPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'default';
    }
  }
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (Capacitor.isNativePlatform()) return 'default';
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function ensureAndroidChannel(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await LocalNotifications.createChannel({
      id: ANDROID_CHANNEL_ID,
      name: '每日补剂提醒',
      description: '每天定时提醒服用补剂并记录每日成本',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
  } catch {
    // Channel may already exist
  }
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (Capacitor.isNativePlatform()) {
    try {
      await ensureAndroidChannel();
      const res = await LocalNotifications.requestPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'denied';
    }
  }
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

function stableNotificationId(itemId: string): number {
  let hash = 0;
  for (let i = 0; i < itemId.length; i++) {
    hash = (hash * 31 + itemId.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 800000) + 1000;
}

/**
 * On native Android, schedule repeating OS-level local notifications
 * so daily reminders fire even when the app is completely closed.
 */
export async function syncNativeDailyReminders(
  items: CostItem[],
  enabled: boolean
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }

    if (!enabled) return;

    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    await ensureAndroidChannel();

    const dailyWithTime = items.filter(
      (i) => i.mode === 'daily' && i.reminderTime && /^\d{2}:\d{2}$/.test(i.reminderTime)
    );
    if (dailyWithTime.length === 0) return;

    const notifications = dailyWithTime.map((item) => {
      const [hStr, mStr] = (item.reminderTime || '09:00').split(':');
      const hour = Math.max(0, Math.min(23, Number(hStr) || 9));
      const minute = Math.max(0, Math.min(59, Number(mStr) || 0));
      return {
        id: stableNotificationId(item.id),
        title: `该服用「${item.name}」了`,
        body: `每次 ${item.dosePerUse}${item.unit}${item.note ? ` · ${item.note}` : ''}，打开日耗一键打卡`,
        channelId: ANDROID_CHANNEL_ID,
        smallIcon: 'ic_stat_dailycost',
        schedule: {
          on: { hour, minute },
          repeats: true,
          allowWhileIdle: true,
        },
      };
    });

    await LocalNotifications.schedule({ notifications });
  } catch {
    // Ignore native scheduling errors if permission revoked
  }
}

export async function sendBrowserNotification(
  title: string,
  body: string,
  tag?: string
): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return false;
      await ensureAndroidChannel();
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 100000) + 900000,
            title,
            body,
            channelId: ANDROID_CHANNEL_ID,
            smallIcon: 'ic_stat_dailycost',
            schedule: { at: new Date(Date.now() + 800), allowWhileIdle: true },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          tag,
          icon: './icon.svg',
          badge: './icon.svg',
        });
        return true;
      }
    }
    new Notification(title, { body, tag, icon: './icon.svg' });
    return true;
  } catch {
    return false;
  }
}

function getNotifiedMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function markNotified(itemId: string, dateStr: string) {
  try {
    const map = getNotifiedMap();
    map[itemId] = dateStr;
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getDueDailyReminders(
  items: CostItem[],
  checkedDailyIds: Set<string>,
  nowHHMM: string = getCurrentTimeHHMM()
): CostItem[] {
  return items
    .filter((item) => {
      if (item.mode !== 'daily') return false;
      if (!item.reminderTime) return false;
      if (checkedDailyIds.has(item.id)) return false;
      return nowHHMM >= item.reminderTime;
    })
    .sort((a, b) => (a.reminderTime || '').localeCompare(b.reminderTime || ''));
}

export async function dispatchPendingBrowserNotifications(
  dueItems: CostItem[],
  notificationsEnabled: boolean,
  todayStr: string = getTodayStr()
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    // Native Android handles scheduled repeating OS notifications via AlarmManager
    return;
  }
  if (!notificationsEnabled || !isNotificationSupported() || Notification.permission !== 'granted') {
    return;
  }
  const notifiedMap = getNotifiedMap();
  for (const item of dueItems) {
    if (notifiedMap[item.id] === todayStr) continue;
    const sent = await sendBrowserNotification(
      `该服用「${item.name}」了`,
      `设定提醒 ${item.reminderTime} · 用量 ${item.dosePerUse}${item.unit}，打开日耗一键打卡`,
      `daily-${item.id}-${todayStr}`
    );
    if (sent) {
      markNotified(item.id, todayStr);
    }
  }
}
