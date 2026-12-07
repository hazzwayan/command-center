import { getSupabaseClient } from './supabase';
import { WAGatewayConfig } from '../types';
import { DEFAULT_WA_GATEWAY_CONFIG, formatWhatsAppPhoneNumber, getSavedWAGatewayConfig, saveWAGatewayConfig, setBriefingLock } from './whatsapp';
import { getTodayDateString } from './utils';

export const APP_SETTINGS_ROW_ID = 'wa_gateway_global_config';
const BROADCAST_CHANNEL_NAME = 'wa_settings_sync_channel';

function pickLatestDateString(...dates: (string | undefined | null)[]): string | undefined {
  const valid = dates.filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d.trim())));
  if (valid.length === 0) return undefined;
  return valid.sort().reverse()[0];
}

function sanitizeWAGatewayConfig(
  raw: Partial<WAGatewayConfig>,
  lockDate?: string,
  todayAlertedKajianIds?: string[]
): WAGatewayConfig {
  const localCurrent = getSavedWAGatewayConfig();
  const todayStr = getTodayDateString();
  const apiKey = raw.apiKey && String(raw.apiKey).trim()
    ? String(raw.apiKey).trim()
    : DEFAULT_WA_GATEWAY_CONFIG.apiKey;
  const recipientPhone = raw.recipientPhone && String(raw.recipientPhone).trim() && raw.recipientPhone !== '081234567890'
    ? formatWhatsAppPhoneNumber(String(raw.recipientPhone).trim())
    : DEFAULT_WA_GATEWAY_CONFIG.recipientPhone;

  const latestSentDate = pickLatestDateString(
    lockDate,
    raw.lastSent0530Date,
    (raw as any).lastSent0400Date,
    localCurrent.lastSent0530Date
  );

  const mergedAlertedMap: Record<string, string[]> = {
    ...(localCurrent.alertedKajian1hIds || {}),
    ...(raw.alertedKajian1hIds || {}),
  };

  const combinedTodayIds = Array.from(
    new Set([
      ...(localCurrent.alertedKajian1hIds?.[todayStr] || []),
      ...(raw.alertedKajian1hIds?.[todayStr] || []),
      ...(todayAlertedKajianIds || []),
    ])
  );
  if (combinedTodayIds.length > 0) {
    mergedAlertedMap[todayStr] = combinedTodayIds;
  }

  return {
    ...DEFAULT_WA_GATEWAY_CONFIG,
    ...raw,
    apiKey,
    recipientPhone,
    lastSent0530Date: latestSentDate,
    alertedKajian1hIds: mergedAlertedMap,
  };
}

// Multi-tab BroadcastChannel instance
let broadcastChannel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    broadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
  } catch (e) {
    console.warn('BroadcastChannel initialization notice:', e);
  }
}

/**
 * Fetch WA Gateway configuration, daily briefing lock, & 1-hour kajian reminder lock from Supabase 'notes' table
 */
export async function fetchRemoteWAGatewayConfig(): Promise<WAGatewayConfig | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const todayStr = getTodayDateString();
    const lockId = `wa_briefing_lock_${todayStr}`;
    const kajian1hLockId = `wa_kajian_1h_lock_${todayStr}`;

    const { data, error } = await supabase
      .from('notes')
      .select('id, content, updated_at')
      .in('id', [APP_SETTINGS_ROW_ID, lockId, kajian1hLockId]);

    if (error || !data || data.length === 0) {
      return null;
    }

    const lockRow = data.find((r: any) => r.id === lockId);
    const lockDate = lockRow ? todayStr : undefined;

    let todayAlertedKajianIds: string[] = [];
    const kajian1hRow = data.find((r: any) => r.id === kajian1hLockId);
    if (kajian1hRow && kajian1hRow.content) {
      try {
        const parsedLock = JSON.parse(kajian1hRow.content);
        if (Array.isArray(parsedLock.alertedIds)) {
          todayAlertedKajianIds = parsedLock.alertedIds;
        }
      } catch {}
    }

    const configRow = data.find((r: any) => r.id === APP_SETTINGS_ROW_ID);
    const parsed = configRow && configRow.content ? JSON.parse(configRow.content) : {};

    const sanitized = sanitizeWAGatewayConfig(parsed, lockDate, todayAlertedKajianIds);
    saveWAGatewayConfig(sanitized);
    if (lockDate) {
      setBriefingLock(lockDate, 'completed', 'database');
    }
    // Dispatch local event to update all UI badges immediately
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('wa_gateway_config_updated', { detail: sanitized }));
    }
    return sanitized;
  } catch (err) {
    console.warn('Could not fetch remote WA gateway settings:', err);
  }
  return null;
}

/**
 * Save WA Gateway configuration to both local storage, BroadcastChannel, and Supabase 'notes' table
 * This triggers Realtime postgres_changes broadcast to all other active devices & tabs instantly!
 */
export async function broadcastWAGatewayConfig(inputConfig: WAGatewayConfig): Promise<boolean> {
  const config = sanitizeWAGatewayConfig(inputConfig);
  // 1. Save locally
  saveWAGatewayConfig(config);

  // 2. Broadcast to other tabs on the same device immediately
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wa_gateway_config_updated', { detail: config }));
    if (broadcastChannel) {
      try {
        broadcastChannel.postMessage({ type: 'WA_CONFIG_UPDATE', config });
      } catch (e) {
        console.warn('BroadcastChannel postMessage notice:', e);
      }
    }
  }

  // 3. Broadcast to Supabase Cloud for cross-device realtime synchronization
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  try {
    const payload = {
      id: APP_SETTINGS_ROW_ID,
      title: 'WhatsApp Gateway Global System Settings',
      content: JSON.stringify(config),
      category: 'SystemConfig',
      tags: ['system', 'whatsapp_gateway', 'config'],
      is_pinned: false,
      color: '#065f46',
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('notes').upsert(payload);
    if (error) {
      console.warn('Failed to broadcast WA gateway settings to Supabase:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Error broadcasting WA gateway settings:', err);
    return false;
  }
}

/**
 * Register a listener for real-time WhatsApp Gateway config updates across devices
 */
export function onWAGatewayConfigChange(callback: (config: WAGatewayConfig) => void): () => void {
  const handleCustomEvent = (e: Event) => {
    const customEvent = e as CustomEvent<WAGatewayConfig>;
    if (customEvent.detail) {
      callback(customEvent.detail);
    }
  };

  const handleBroadcastMessage = (event: MessageEvent) => {
    if (event.data && event.data.type === 'WA_CONFIG_UPDATE' && event.data.config) {
      callback(event.data.config);
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('wa_gateway_config_updated', handleCustomEvent);
    if (broadcastChannel) {
      broadcastChannel.addEventListener('message', handleBroadcastMessage);
    }
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('wa_gateway_config_updated', handleCustomEvent);
      if (broadcastChannel) {
        broadcastChannel.removeEventListener('message', handleBroadcastMessage);
      }
    }
  };
}

// ==========================================
// TELEGRAM BOT GLOBAL CONFIGURATION SYNC
// ==========================================
export const TELEGRAM_SETTINGS_ROW_ID = 'telegram_bot_global_config';

export async function fetchRemoteTelegramConfig(): Promise<any | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('notes')
      .select('id, content, updated_at')
      .eq('id', TELEGRAM_SETTINGS_ROW_ID)
      .maybeSingle();

    if (error || !data || !data.content) {
      return null;
    }

    return JSON.parse(data.content);
  } catch (err) {
    console.warn('Notice fetching remote Telegram config:', err);
    return null;
  }
}

export async function broadcastTelegramConfig(config: any): Promise<boolean> {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('telegram_config_updated', {
        detail: config,
      })
    );

    if (broadcastChannel) {
      try {
        broadcastChannel.postMessage({
          type: 'TG_CONFIG_UPDATE',
          config,
        });
      } catch (e) {
        console.warn('BroadcastChannel error on telegram update:', e);
      }
    }
  }

  const supabase = getSupabaseClient();
  if (!supabase) return false;

  try {
    const payload = {
      id: TELEGRAM_SETTINGS_ROW_ID,
      title: 'Telegram Bot Global System Settings',
      content: JSON.stringify(config),
      category: 'SystemConfig',
      tags: ['system', 'telegram_bot', 'config'],
      is_pinned: false,
      color: '#0284c7',
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('notes').upsert(payload);
    if (error) {
      console.warn('Failed to broadcast Telegram settings to Supabase:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Error broadcasting Telegram settings:', err);
    return false;
  }
}

export function onTelegramConfigChange(callback: (config: any) => void): () => void {
  const handleCustomEvent = (e: Event) => {
    const customEvent = e as CustomEvent<any>;
    if (customEvent.detail) {
      callback(customEvent.detail);
    }
  };

  const handleBroadcastMessage = (event: MessageEvent) => {
    if (event.data && event.data.type === 'TG_CONFIG_UPDATE' && event.data.config) {
      callback(event.data.config);
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('telegram_config_updated', handleCustomEvent);
    if (broadcastChannel) {
      broadcastChannel.addEventListener('message', handleBroadcastMessage);
    }
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('telegram_config_updated', handleCustomEvent);
      if (broadcastChannel) {
        broadcastChannel.removeEventListener('message', handleBroadcastMessage);
      }
    }
  };
}

