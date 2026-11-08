export const appConfig = {
  extensionName: 'Mochi', collectionName: 'Collection', itemName: 'Item', noteName: 'Note', tagName: 'Tag', textCardName: 'Text card', defaultCollectionName: 'Unsorted',
  animationDuration: 220, animationEasing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', hoverAnimationDuration: 160,
  borderRadius: { small: 12, medium: 18, large: 26, pill: 999 },
  spacingScale: { xxs: 4, xs: 8, sm: 12, md: 16, lg: 24, xl: 32, xxl: 48 },
  typographyScale: { label: 11, body: 13, title: 18, display: 26, fontFamily: '"Nunito Variable", Nunito, ui-rounded, "Segoe UI", system-ui, sans-serif' },
  lightColors: { canvas: '#fff6fa', surface: '#fffafc', surfaceRaised: '#ffffff', ink: '#3b2a40', mutedInk: '#8b7490', accent: '#ff9ccd', accentInk: '#5b1d48', accentDeep: '#ea6faf', border: '#f5dcea', focus: '#ff6fb5', danger: '#e0566f', captureSurface: '#ffebf5', captureBorder: '#ffc2e0', lavender: '#ece4ff', lavenderInk: '#5c4a9e', mint: '#d8f6eb', butter: '#fff2c2', sky: '#ddefff', peach: '#ffe5d6' },
  darkColors: { canvas: '#1d1622', surface: '#251c2c', surfaceRaised: '#2f2438', ink: '#fbeefa', mutedInk: '#bba6c2', accent: '#ff9ccd', accentInk: '#3d0f2f', accentDeep: '#c25590', border: '#3f3149', focus: '#ffb3da', danger: '#ff8095', captureSurface: '#3a2540', captureBorder: '#7a4a6e', lavender: '#342b4d', lavenderInk: '#cbbcff', mint: '#1f3a33', butter: '#3d3520', sky: '#1f2f40', peach: '#3d2a24' },
  shadowPresets: { subtle: '0 2px 8px rgba(214, 110, 165, 0.10)', raised: '0 16px 36px -10px rgba(214, 100, 160, 0.32)', button: '0 4px 0 #ea6faf' },
  buttonDepth: 4, gridGap: 16, defaultGridColumns: 2, maxPinnedTags: 6,
  keyboardShortcuts: { open: 'Alt+Shift+L', newItem: 'Alt+Shift+N', palette: 'Ctrl+K', search: '/' },
  supportedImageFormats: ['image/png', 'image/jpeg', 'image/webp'],
  storage: { databaseName: 'local-library', databaseVersion: 2, objectStores: { collections: 'collections', inspirationItems: 'inspiration-items', stickyNotes: 'sticky-notes', textCards: 'text-cards', tags: 'tags', settings: 'settings', shareCardSettings: 'share-card-settings' }, maxItemCount: 10000, maxAttachmentBytes: 8388608, maxBackupBytes: 268435456 },
  performance: { thumbnailMaxEdge: 480, gridVirtualizationThreshold: 120, gridVirtualizationPageSize: 72, searchDebounceMs: 120, imageDecodeConcurrency: 4 },
  popup: { width: 480, minHeight: 580 },
  interface: { collectionListWidth: 192, compactCollectionListWidth: 56, cardMinWidth: 148, cardImageHeight: 174, gridColumns: { compact: 1, standard: 2, wide: 3 }, fullPageGridColumns: { compact: 2, standard: 4, wide: 6 }, pageCardMinWidth: { compact: 320, standard: 220, wide: 160 }, itemHoverScale: 1.015, dragOpacity: 0.55, maxCollectionNameLength: 48, maxCollectionDescriptionLength: 180, maxCoverImageBytes: 2097152 },
  shareCard: { layouts: ['portrait', 'square', 'landscape'], aspectRatios: { portrait: '4 / 5', square: '1 / 1', landscape: '16 / 9' }, paddingOptions: [16, 24, 32], fontSizeOptions: [16, 20, 26], defaultPadding: 24, defaultFontSize: 20, backgroundOptions: ['#ffebf5', '#ece4ff', '#d8f6eb', '#fffafc', '#3b2a40'] },
  zIndex: { tooltip: 30, toast: 40, modal: 50 },
} as const;

export type AppConfig = typeof appConfig;
