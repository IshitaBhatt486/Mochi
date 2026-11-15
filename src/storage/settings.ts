import type { AppSettings } from '../types/domain';
import { appSettingsRepository } from './repositories';

export const SETTINGS_ID = 'app-settings' as const;
const CHANNEL = 'local-library-settings';

export type ThemePreference = AppSettings['theme'];

export async function getAppSettings(): Promise<AppSettings | undefined> {
  return appSettingsRepository.get(SETTINGS_ID);
}

/** Creates or merges the singleton settings record, then tells other open extension pages it changed. */
export async function saveAppSettings(changes: Partial<Omit<AppSettings, 'id' | 'createdAt' | 'updatedAt'>>): Promise<AppSettings> {
  const current = await getAppSettings();
  const next = current
    ? await appSettingsRepository.update(SETTINGS_ID, changes)
    : await appSettingsRepository.create({ id: SETTINGS_ID, theme: 'system', ...changes });
  try {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage(next);
    channel.close();
  } catch { /* BroadcastChannel unavailable: other pages pick the change up on next open. */ }
  return next;
}

export function onSettingsChanged(listener: (settings: AppSettings) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => undefined;
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = event => listener(event.data as AppSettings);
  return () => channel.close();
}
