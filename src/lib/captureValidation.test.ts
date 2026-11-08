import { describe, expect, it } from 'vitest';
import { validateCaptureRequest } from './captureValidation';
import { scaleBounds } from './image';

describe('capture request validation', () => {
  it('accepts bounded requests and keeps safe metadata', () => {
    const request = validateCaptureRequest({ sourceUrl: 'https://example.com', pageTitle: 'Example', bounds: { x: 0, y: 0, width: 1, height: 1 }, viewport: { width: 800, height: 600 } });
    expect(request?.sourceUrl).toBe('https://example.com');
    expect(request?.bounds?.width).toBe(1);
  });
  it('drops unsafe urls and rejects invalid bounds or viewports', () => {
    expect(validateCaptureRequest({ sourceUrl: 'javascript:alert(1)' })?.sourceUrl).toBeUndefined();
    expect(validateCaptureRequest({ bounds: { width: 0, height: 1, x: 0, y: 0 } })).toBeUndefined();
    expect(validateCaptureRequest({ bounds: { width: Number.NaN, height: 1, x: 0, y: 0 } })).toBeUndefined();
    expect(validateCaptureRequest({ viewport: { width: 0, height: 10 } })).toBeUndefined();
  });
});

describe('capture bounds scaling', () => {
  it('maps CSS pixels to device pixels on high-DPI screens', () => {
    expect(scaleBounds({ x: 10, y: 20, width: 100, height: 50 }, { width: 1000, height: 500 }, { width: 1500, height: 750 })).toEqual({ x: 15, y: 30, width: 150, height: 75 });
  });
  it('clamps the crop inside the screenshot', () => {
    expect(scaleBounds({ x: 900, y: 0, width: 400, height: 50 }, { width: 1000, height: 500 }, { width: 1000, height: 500 })).toEqual({ x: 900, y: 0, width: 100, height: 50 });
  });
});
