import type { CSSProperties } from 'react';
import { appConfig } from '../config/appConfig';

const px = (value: number) => `${value}px`;
const prefixed = (prefix: string, values: Record<string, string | number>, unit: (value: never) => string = String) =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [`--${prefix}-${key}`, unit(value as never)]));

export const createDesignTokens = (theme: 'light' | 'dark' = 'light') => {
  const colors = theme === 'dark' ? appConfig.darkColors : appConfig.lightColors;
  const columns = appConfig.interface.gridColumns;
  const fullPage = appConfig.interface.fullPageGridColumns;
  return {
    ...prefixed('color', colors),
    ...prefixed('space', appConfig.spacingScale, px),
    ...prefixed('radius', appConfig.borderRadius, px),
    '--font-sans': appConfig.typographyScale.fontFamily,
    '--shadow-subtle': theme === 'dark' ? '0 2px 8px rgba(0, 0, 0, 0.3)' : appConfig.shadowPresets.subtle,
    '--shadow-raised': theme === 'dark' ? '0 16px 36px -10px rgba(0, 0, 0, 0.6)' : appConfig.shadowPresets.raised,
    '--shadow-button': theme === 'dark' ? '0 4px 0 #a8447a' : appConfig.shadowPresets.button,
    '--duration-base': `${appConfig.animationDuration}ms`,
    '--duration-hover': `${appConfig.hoverAnimationDuration}ms`,
    '--easing-standard': appConfig.animationEasing,
    '--button-depth': px(appConfig.buttonDepth),
    '--grid-gap': px(appConfig.gridGap),
    '--grid-columns-compact': String(columns.compact),
    '--grid-columns-standard': String(columns.standard),
    '--grid-columns-wide': String(columns.wide),
    '--page-grid-columns-compact': String(fullPage.compact),
    '--page-grid-columns-standard': String(fullPage.standard),
    '--page-grid-columns-wide': String(fullPage.wide),
    '--popup-width': px(appConfig.popup.width),
    '--popup-min-height': px(appConfig.popup.minHeight),
    '--collection-sidebar-width': px(appConfig.interface.collectionListWidth),
    '--collection-sidebar-compact-width': px(appConfig.interface.compactCollectionListWidth),
    '--item-hover-scale': String(appConfig.interface.itemHoverScale),
    '--drag-opacity': String(appConfig.interface.dragOpacity),
    '--z-modal': String(appConfig.zIndex.modal),
    '--z-toast': String(appConfig.zIndex.toast),
  } as CSSProperties;
};
