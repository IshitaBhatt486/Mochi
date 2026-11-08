export type Bounds = { x: number; y: number; width: number; height: number };
export type Viewport = { width: number; height: number };

export type ExtensionMessage =
  | { type: 'OPEN_OPTIONS' }
  | { type: 'START_CAPTURE'; collectionId?: string; mode?: 'region' | 'visible' }
  | { type: 'CAPTURE_REGION'; bounds?: Bounds; viewport?: Viewport; collectionId?: string; sourceUrl?: string; pageTitle?: string; domain?: string };

export type ExtensionResponse = { ok: true } | { ok: false; error: string };
