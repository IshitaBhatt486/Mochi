import { isSafeHttpUrl, safeIds, safeText } from './security';
import type { Bounds, Viewport } from '../types/extension';

export type CaptureRequest = { sourceUrl?: string; pageTitle?: string; domain?: string; collectionId?: string; bounds?: Bounds; viewport?: Viewport };

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const isBounds = (value: unknown): value is Bounds => {
  if (!value || typeof value !== 'object') return false;
  const bounds = value as Record<string, unknown>;
  return ['x', 'y', 'width', 'height'].every(key => isFiniteNumber(bounds[key])) && (bounds.width as number) >= 1 && (bounds.height as number) >= 1;
};

const isViewport = (value: unknown): value is Viewport => {
  if (!value || typeof value !== 'object') return false;
  const viewport = value as Record<string, unknown>;
  return isFiniteNumber(viewport.width) && isFiniteNumber(viewport.height) && viewport.width > 0 && viewport.height > 0;
};

/** Validates a capture request coming from the content script before the background acts on it. */
export function validateCaptureRequest(value: unknown): CaptureRequest | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const payload = value as Record<string, unknown>;
  if (payload.bounds !== undefined && !isBounds(payload.bounds)) return undefined;
  if (payload.viewport !== undefined && !isViewport(payload.viewport)) return undefined;
  return {
    sourceUrl: isSafeHttpUrl(payload.sourceUrl) ? payload.sourceUrl : undefined,
    pageTitle: safeText(payload.pageTitle, 500),
    domain: safeText(payload.domain, 255),
    collectionId: safeIds([payload.collectionId])[0],
    bounds: payload.bounds as Bounds | undefined,
    viewport: payload.viewport as Viewport | undefined,
  };
}
