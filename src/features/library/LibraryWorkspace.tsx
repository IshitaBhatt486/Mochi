import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { appConfig } from '../../config/appConfig';
import type { Collection, InspirationItem, StickyNote, Tag as TagType, TextCard } from '../../types/domain';
import type { ExtensionResponse } from '../../types/extension';
import { createLocalId } from '../../lib/ids';
import { collectionRepository, inspirationItemRepository, stickyNoteRepository, tagRepository, textCardRepository } from '../../storage/repositories';
import { getAppSettings, saveAppSettings } from '../../storage/settings';
import { Button, IconButton } from '../../components/ui/Button';
import { EmptyState, LoadingState } from '../../components/ui/Primitives';
import { ConfirmDialog, useToast } from '../../components/ui/Feedback';
import { Icon } from '../../components/ui/Icons';
import { Mascot } from '../../components/ui/Mascot';
import { LazyImage } from '../../components/ui/LazyImage';
import { OrganizationPanel } from './OrganizationPanel';
import { ItemDetail } from './ItemDetail';
import { Onboarding } from './Onboarding';
import { CommandPalette } from './CommandPalette';
import { CollectionEditor } from './CollectionEditor';
import './workspace.css';

export const ALL_VIEW = '__all';
export const UNSORTED_VIEW = '__unsorted';
type LayoutMode = keyof typeof appConfig.interface.gridColumns;
type SortMode = 'manual' | 'newest';
type Surface = 'popup' | 'page';
type GridEntry = { kind: 'item'; record: InspirationItem } | { kind: 'text'; record: TextCard } | { kind: 'note'; record: StickyNote };
type PendingConfirm = { title: string; body: string; label: string; run: () => Promise<void> | void };

const blankCollection = (): Collection => ({ id: createLocalId(), name: '', description: '', itemOrder: [], createdAt: '', updatedAt: '' });
const entryId = (entry: GridEntry) => `${entry.kind}:${entry.record.id}`;
const manualOrder = (record: { position?: unknown; createdAt?: string }) => typeof record.position === 'number' ? record.position : Date.parse(record.createdAt ?? '') || 0;
const noteTints = ['butter', 'mint', 'sky', 'lavender', 'peach'] as const;
const tintFor = (id: string) => noteTints[[...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % noteTints.length];
const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

export function LibraryWorkspace({ initialCollectionId, surface = 'popup' }: { initialCollectionId?: string; surface?: Surface }) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [items, setItems] = useState<InspirationItem[]>([]);
  const [cards, setCards] = useState<TextCard[]>([]);
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [tags, setTags] = useState<TagType[]>([]);
  const [view, setView] = useState<string>();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortMode>('manual');
  const [layout, setLayout] = useState<LayoutMode>('standard');
  const [isLoading, setIsLoading] = useState(true);
  const [editing, setEditing] = useState<Collection>();
  const [draggedId, setDraggedId] = useState<string>();
  const [dropTargetId, setDropTargetId] = useState<string>();
  const [tagFilters, setTagFilters] = useState<string[]>([]);
  const [detailId, setDetailId] = useState<string>();
  const [onboarded, setOnboarded] = useState<boolean>();
  const [confirm, setConfirm] = useState<PendingConfirm>();
  const [focusEntry, setFocusEntry] = useState<string>();
  const [mainEl, setMainEl] = useState<HTMLElement | null>(null);
  const [boardWidth, setBoardWidth] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const toast = useToast();

  const refresh = useCallback(async () => {
    try {
      const [nextCollections, nextItems, nextCards, nextNotes, nextTags] = await Promise.all([
        collectionRepository.list({ orderBy: 'name' }), inspirationItemRepository.list(), textCardRepository.list(), stickyNoteRepository.list(), tagRepository.list({ orderBy: 'name' }),
      ]);
      setCollections(nextCollections); setItems(nextItems); setCards(nextCards); setNotes(nextNotes); setTags(nextTags);
      setView(current => current && (current === ALL_VIEW || current === UNSORTED_VIEW || nextCollections.some(collection => collection.id === current)) ? current : ALL_VIEW);
      setTagFilters(current => current.filter(id => nextTags.some(tag => tag.id === id)));
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Local data could not be loaded.', { tone: 'error' });
    } finally {
      setIsLoading(false);
    }
  }, [toast.show]);

  useEffect(() => {
    void getAppSettings().then(settings => {
      setOnboarded(settings?.onboardingComplete ?? false);
      setView(initialCollectionId ?? settings?.lastOpenedCollectionId ?? ALL_VIEW);
    }).catch(() => setOnboarded(true)).finally(() => void refresh());
  }, [initialCollectionId, refresh]);

  const collectionIds = useMemo(() => new Set(collections.map(collection => collection.id)), [collections]);
  const activeCollection = collections.find(collection => collection.id === view);
  const isUnsorted = (ids: string[]) => !ids.some(id => collectionIds.has(id));
  const inView = useCallback((ids: string[]) => view === ALL_VIEW || !view ? true : view === UNSORTED_VIEW ? !ids.some(id => collectionIds.has(id)) : ids.includes(view), [view, collectionIds]);
  const needle = query.trim().toLowerCase();
  const tagNames = useMemo(() => new Map(tags.map(tag => [tag.id, tag.name])), [tags]);

  const visibleItems = useMemo(() => items.filter(item =>
    inView(item.collectionIds)
    && (!needle || [item.pageTitle, item.domain, item.note, ...item.tagIds.map(id => tagNames.get(id))].some(value => value?.toLowerCase().includes(needle)))
    && tagFilters.every(tag => item.tagIds.includes(tag))), [items, inView, needle, tagFilters, tagNames]);

  const entries = useMemo<GridEntry[]>(() => {
    const visibleIds = new Set(visibleItems.map(item => item.id));
    const textMatches = (text: string) => !needle || text.toLowerCase().includes(needle);
    const showLoose = tagFilters.length === 0; // tag filters only apply to captures
    const all: GridEntry[] = [
      ...visibleItems.map(record => ({ kind: 'item' as const, record })),
      ...(showLoose ? cards.filter(card => inView(card.collectionId ? [card.collectionId] : []) && textMatches(card.text)).map(record => ({ kind: 'text' as const, record })) : []),
      ...(showLoose ? notes.filter(note => (note.associatedItemId ? visibleIds.has(note.associatedItemId) : inView(note.collectionId ? [note.collectionId] : [])) && textMatches(note.text)).map(record => ({ kind: 'note' as const, record })) : []),
    ];
    return sort === 'newest'
      ? all.sort((a, b) => (b.record.updatedAt ?? '').localeCompare(a.record.updatedAt ?? ''))
      : all.sort((a, b) => manualOrder(a.record) - manualOrder(b.record));
  }, [visibleItems, cards, notes, inView, needle, sort, tagFilters.length]);

  const detail = items.find(item => item.id === detailId);
  const counts = useMemo(() => ({
    all: items.length,
    unsorted: items.filter(item => isUnsorted(item.collectionIds)).length,
    byCollection: new Map(collections.map(collection => [collection.id, items.filter(item => item.collectionIds.includes(collection.id)).length])),
  }), [items, collections]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectView = (next: string) => {
    setView(next); setDetailId(undefined);
    if (next !== ALL_VIEW && next !== UNSORTED_VIEW) void saveAppSettings({ lastOpenedCollectionId: next }).catch(() => undefined);
  };

  const capture = async () => {
    if (surface === 'page') {
      toast.show(`Switch to the page you want to save, then click the toolbar button or press ${appConfig.keyboardShortcuts.newItem}.`);
      return;
    }
    try {
      const response = await chrome.runtime.sendMessage<ExtensionResponse>({ type: 'START_CAPTURE', collectionId: activeCollection?.id });
      if (response?.ok) window.close(); // close the popup so the page is free for selecting
      else toast.show(response?.error ?? 'Unable to start capture.', { tone: 'error' });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Unable to start capture.', { tone: 'error' });
    }
  };

  const saveCollection = async (draft: Collection) => {
    const exists = collections.some(collection => collection.id === draft.id);
    if (exists) await collectionRepository.update(draft.id, draft);
    else await collectionRepository.create({ ...draft, createdAt: undefined, updatedAt: undefined });
    setEditing(undefined);
    await refresh();
    if (!exists) selectView(draft.id);
    toast.show(exists ? 'Collection updated.' : `Created “${draft.name}”.`);
  };

  const askDeleteCollection = (collection: Collection) => setConfirm({
    title: `Delete “${collection.name}”?`,
    body: `The collection is removed. Its ${counts.byCollection.get(collection.id) ?? 0} captures stay in your library under All, or Unsorted if they aren’t in another collection.`,
    label: 'Delete collection',
    run: async () => {
      await collectionRepository.remove(collection.id);
      await Promise.all([
        ...items.filter(item => item.collectionIds.includes(collection.id)).map(item => inspirationItemRepository.update(item.id, { collectionIds: item.collectionIds.filter(id => id !== collection.id) })),
        ...cards.filter(card => card.collectionId === collection.id).map(card => textCardRepository.update(card.id, { collectionId: undefined })),
        ...notes.filter(note => note.collectionId === collection.id).map(note => stickyNoteRepository.update(note.id, { collectionId: undefined })),
      ]);
      selectView(ALL_VIEW);
      await refresh();
      toast.show('Collection deleted.');
    },
  });

  const deleteEntry = async (entry: GridEntry) => {
    const label = entry.kind === 'item' ? 'Capture' : entry.kind === 'text' ? 'Text card' : 'Sticky note';
    if (entry.kind === 'item') await inspirationItemRepository.remove(entry.record.id);
    if (entry.kind === 'text') await textCardRepository.remove(entry.record.id);
    if (entry.kind === 'note') await stickyNoteRepository.remove(entry.record.id);
    if (entry.kind === 'item' && detailId === entry.record.id) setDetailId(undefined);
    await refresh();
    toast.show(`${label} deleted.`, { action: { label: 'Undo', run: () => {
      const restore = entry.kind === 'item' ? inspirationItemRepository.bulkPut([entry.record]) : entry.kind === 'text' ? textCardRepository.bulkPut([entry.record]) : stickyNoteRepository.bulkPut([entry.record]);
      void restore.then(refresh);
    } } });
  };

  const addTextCard = async () => {
    const id = createLocalId();
    await textCardRepository.create({ id, collectionId: activeCollection?.id, text: '', position: Date.now(), typography: {} });
    setSort('manual'); setFocusEntry(`text:${id}`); await refresh();
  };
  const addNote = async (associatedItemId?: string) => {
    const id = createLocalId();
    await stickyNoteRepository.create({ id, text: '', collectionId: activeCollection?.id, associatedItemId, position: Date.now(), size: { width: 150, height: 84 } });
    setSort('manual'); setFocusEntry(`note:${id}`); await refresh();
  };

  const reorder = async (target: GridEntry) => {
    const moving = draggedId;
    setDraggedId(undefined); setDropTargetId(undefined);
    if (!moving || moving === entryId(target)) return;
    const ordered = [...entries];
    const from = ordered.findIndex(entry => entryId(entry) === moving);
    const to = ordered.findIndex(entry => entryId(entry) === entryId(target));
    if (from < 0 || to < 0) return;
    const [entry] = ordered.splice(from, 1);
    ordered.splice(to, 0, entry);
    // Keep the moved block inside the range it already occupied so entries in other views keep their relative order.
    const positions = entries.map(item => manualOrder(item.record)).sort((a, b) => a - b);
    await Promise.all(ordered.map((item, index) => {
      const position = positions[index];
      return item.kind === 'item' ? inspirationItemRepository.update(item.record.id, { position }) : item.kind === 'text' ? textCardRepository.update(item.record.id, { position }) : stickyNoteRepository.update(item.record.id, { position });
    }));
    await refresh();
  };

  const openFullPage = async () => {
    const url = chrome.runtime.getURL(`src/entrypoints/library/index.html${activeCollection ? `?collectionId=${encodeURIComponent(activeCollection.id)}` : ''}`);
    await chrome.tabs.create({ url });
    if (surface === 'popup') window.close();
  };
  const toggleFullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); };

  // Masonry: measure the board so the full-page view fits as many columns as the chosen density allows.
  useEffect(() => {
    if (!mainEl) return;
    const observer = new ResizeObserver(([entry]) => setBoardWidth(entry.contentRect.width));
    observer.observe(mainEl);
    return () => observer.disconnect();
  }, [mainEl]);
  const gap = appConfig.gridGap;
  const columnCount = surface === 'popup'
    ? appConfig.interface.gridColumns[layout]
    : Math.max(1, Math.floor((boardWidth + gap) / (appConfig.interface.pageCardMinWidth[layout] + gap)));
  // Deal entries left-to-right into columns so manual order still reads row by row, Pinterest style.
  const columns = useMemo(() => Array.from({ length: columnCount }, (_, column) => entries.filter((_, index) => index % columnCount === column)), [entries, columnCount]);

  // Keep the active collection chip visible in the popup's horizontal strip.
  useEffect(() => { navRef.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [view, collections.length]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === '/' && !isTyping(event.target)) { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key === 'Escape' && document.activeElement === searchRef.current && query) setQuery('');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [query]);

  const paletteCommands = [
    { label: 'Capture screenshot', shortcut: appConfig.keyboardShortcuts.newItem, run: () => void capture() },
    { label: 'Create collection', run: () => setEditing(blankCollection()) },
    { label: 'Add text card', run: () => void addTextCard() },
    { label: 'Add sticky note', run: () => void addNote() },
    ...(surface === 'popup' ? [{ label: 'Open library in a tab', run: () => void openFullPage() }] : [{ label: 'Toggle fullscreen', run: toggleFullscreen }]),
    { label: 'Show all captures', run: () => selectView(ALL_VIEW) },
    { label: 'Open settings', run: () => void chrome.runtime.openOptionsPage() },
  ];

  if (onboarded === undefined) return <div className="workspace-state is-full"><LoadingState /></div>;
  if (onboarded === false) return <Onboarding onStart={() => void saveAppSettings({ onboardingComplete: true }).then(() => setOnboarded(true))} />;

  const viewTitle = view === UNSORTED_VIEW ? 'Unsorted' : activeCollection?.name ?? 'All captures';
  const viewDescription = view === UNSORTED_VIEW ? 'Captures that aren’t in any collection yet.' : activeCollection ? activeCollection.description : 'Everything you’ve saved, across collections.';
  const viewCount = view === UNSORTED_VIEW ? counts.unsorted : activeCollection ? counts.byCollection.get(activeCollection.id) ?? 0 : counts.all;
  const canReorder = sort === 'manual' && !needle;
  const nav = (id: string, name: string, count: number, swatch?: string) => (
    <button type="button" className={`collection-nav ${view === id ? 'is-active' : ''}`} key={id} onClick={() => selectView(id)} aria-current={view === id ? 'page' : undefined} title={name}>
      {swatch ? <img className="collection-swatch" src={swatch} alt="" /> : <span className="collection-dot" />}
      <span className="collection-name">{name}</span>
      <span className="collection-count">{count}</span>
    </button>
  );

  return (
    <div className="library-workspace" data-layout={layout} data-surface={surface}>
      <aside className="collection-sidebar" aria-label={`${appConfig.collectionName}s`}>
        <div className="brand-mark"><Mascot size={34} /><span>{appConfig.extensionName}</span>
          <IconButton className="sidebar-settings" label="Settings" onClick={() => void chrome.runtime.openOptionsPage()}><Icon.settings /></IconButton>
        </div>
        <nav ref={navRef}>
          {nav(ALL_VIEW, 'All captures', counts.all)}
          {counts.unsorted > 0 && nav(UNSORTED_VIEW, 'Unsorted', counts.unsorted)}
          {collections.length > 0 && <div className="sidebar-label">{appConfig.collectionName}s</div>}
          {collections.map(collection => nav(collection.id, collection.name, counts.byCollection.get(collection.id) ?? 0, collection.coverImage))}
          <button type="button" className="new-collection" onClick={() => setEditing(blankCollection())}><Icon.plus /><span>New {appConfig.collectionName.toLowerCase()}</span></button>
        </nav>
        <div className="sidebar-footer"><Mascot size={28} mood="wink" /><span>Saved only on this device ♡</span><span><kbd>{appConfig.keyboardShortcuts.palette}</kbd> for commands</span></div>
      </aside>

      <section className="library-main" ref={setMainEl}>
        <header className="workspace-header">
          <div className="collection-heading">
            {activeCollection?.coverImage && <img className="collection-cover" src={activeCollection.coverImage} alt="" />}
            <div>
              <span className="eyebrow"><i className="sparkle">✦</i>{viewCount} {viewCount === 1 ? 'capture' : 'captures'}</span>
              <h1>{viewTitle}</h1>
              {viewDescription && <p>{viewDescription}</p>}
            </div>
          </div>
          <div className="header-actions">
            <Button onClick={() => void capture()} title={`Capture (${appConfig.keyboardShortcuts.newItem})`}><Icon.capture />Capture</Button>
            {surface === 'popup'
              ? <IconButton label="Open library in a tab" onClick={() => void openFullPage()}><Icon.external /></IconButton>
              : <IconButton label="Toggle fullscreen" onClick={toggleFullscreen}><Icon.fullscreen /></IconButton>}
            {activeCollection && <IconButton label="Edit collection" onClick={() => setEditing(activeCollection)}><Icon.edit /></IconButton>}
            {activeCollection && <IconButton label="Delete collection" onClick={() => askDeleteCollection(activeCollection)}><Icon.trash /></IconButton>}
          </div>
        </header>

        <div className="collection-controls">
          <label className="search-field">
            <Icon.search />
            <span className="visually-hidden">Search</span>
            <input ref={searchRef} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={surface === 'popup' ? 'Search captures' : 'Search titles, sites, notes and tags'} />
            <kbd>/</kbd>
          </label>
          <select aria-label="Sort" value={sort} onChange={event => setSort(event.target.value as SortMode)}>
            <option value="manual">Manual order</option>
            <option value="newest">Recently updated</option>
          </select>
          <div className="layout-toggle" role="group" aria-label="Grid density">
            {(Object.keys(appConfig.interface.gridColumns) as LayoutMode[]).map((mode, index) => (
              <button type="button" key={mode} aria-label={`${mode} grid`} title={`${mode[0].toUpperCase()}${mode.slice(1)} grid`} aria-pressed={layout === mode} className={layout === mode ? 'is-active' : ''} onClick={() => setLayout(mode)}>{Icon.columns(index + 1)}</button>
            ))}
          </div>
        </div>

        <OrganizationPanel tags={tags} active={tagFilters} onActiveChange={setTagFilters} onAddTextCard={() => void addTextCard()} onAddNote={() => void addNote()} onChanged={() => void refresh()} />

        {isLoading ? <div className="workspace-state"><LoadingState /></div>
          : entries.length === 0 ? (
            needle || tagFilters.length
              ? <EmptyState mood="wow" title="No matches" description="Try a different search or clear the tag filters." actions={<Button className="secondary-button" onClick={() => { setQuery(''); setTagFilters([]); }}>Clear filters</Button>} />
              : <EmptyState title={view === ALL_VIEW ? 'Start your library' : 'Nothing here yet'} description={surface === 'popup' ? 'Capture part of this page, or jot down a text card or sticky note.' : `Capture from any page with the toolbar button, the right-click menu or ${appConfig.keyboardShortcuts.newItem}.`}
                  actions={<>{surface === 'popup' && <Button onClick={() => void capture()}><Icon.capture />Capture this page</Button>}<Button className="secondary-button" onClick={() => void addTextCard()}>Add text card</Button></>} />
          ) : (
            <div className="inspiration-grid">
              {columns.map((column, columnIndex) => <div className="masonry-column" key={columnIndex}>{column.map(entry => {
                const id = entryId(entry);
                return (
                  <article key={id}
                    data-tint={entry.kind === 'note' ? tintFor(entry.record.id) : undefined}
                    className={`inspiration-card ${entry.kind}-card ${draggedId === id ? 'is-dragging' : ''} ${dropTargetId === id ? 'is-drop-target' : ''}`}
                    draggable={canReorder}
                    onDragStart={(event: DragEvent) => { setDraggedId(id); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id); }}
                    onDragEnd={() => { setDraggedId(undefined); setDropTargetId(undefined); }}
                    onDragOver={event => { if (!draggedId) return; event.preventDefault(); if (dropTargetId !== id) setDropTargetId(id); }}
                    onDrop={event => { event.preventDefault(); void reorder(entry); }}>
                    <div className="card-actions">
                      <button type="button" onClick={() => void deleteEntry(entry)} aria-label={`Delete ${entry.kind === 'item' ? 'capture' : entry.kind === 'text' ? 'text card' : 'sticky note'}`} title="Delete"><Icon.close /></button>
                    </div>
                    {entry.kind === 'item' ? (
                      <button type="button" className="card-open" onClick={() => setDetailId(entry.record.id)} aria-label={`Open ${entry.record.pageTitle || 'capture'}`}>
                        <div className="card-image">
                          {entry.record.imageData || entry.record.thumbnailData
                            ? <LazyImage src={entry.record.thumbnailData ?? entry.record.imageData} alt="" />
                            : <div className="image-placeholder"><Mascot size={48} mood="sleepy" /></div>}
                        </div>
                        <div className="card-copy">
                          <span>{entry.record.domain || 'Local capture'}</span>
                          <strong>{entry.record.pageTitle || 'Untitled capture'}</strong>
                          {entry.record.tagIds.some(tagId => tagNames.has(tagId)) && (
                            <div className="card-tags">{entry.record.tagIds.filter(tagId => tagNames.has(tagId)).slice(0, 3).map(tagId => <em key={tagId}>#{tagNames.get(tagId)}</em>)}</div>
                          )}
                        </div>
                      </button>
                    ) : (
                      <textarea
                        aria-label={entry.kind === 'text' ? 'Text card' : 'Sticky note'}
                        placeholder={entry.kind === 'text' ? 'Write a thought…' : 'Sticky note…'}
                        autoFocus={focusEntry === id}
                        value={entry.record.text}
                        onFocus={() => setFocusEntry(undefined)}
                        onChange={event => entry.kind === 'text'
                          ? setCards(value => value.map(card => card.id === entry.record.id ? { ...card, text: event.target.value } : card))
                          : setNotes(value => value.map(note => note.id === entry.record.id ? { ...note, text: event.target.value } : note))}
                        onBlur={event => void (entry.kind === 'text' ? textCardRepository.update(entry.record.id, { text: event.target.value }) : stickyNoteRepository.update(entry.record.id, { text: event.target.value }))} />
                    )}
                  </article>
                );
              })}</div>)}
            </div>
          )}
        {entries.length > 1 && !canReorder && <p className="grid-hint">Switch to manual order and clear search to drag cards into place.</p>}
      </section>

      {editing && <CollectionEditor collection={editing} isNew={!collections.some(collection => collection.id === editing.id)} onClose={() => setEditing(undefined)} onSave={saveCollection} onError={message => toast.show(message, { tone: 'error' })} />}
      {detail && <ItemDetail item={detail} collections={collections} tags={tags} onClose={() => setDetailId(undefined)} onChanged={() => void refresh()} onDelete={() => void deleteEntry({ kind: 'item', record: detail })} onAddNote={() => void addNote(detail.id).then(() => setDetailId(undefined))} onToast={toast.show} />}
      {confirm && <ConfirmDialog title={confirm.title} confirmLabel={confirm.label} onCancel={() => setConfirm(undefined)} onConfirm={() => { const pending = confirm; setConfirm(undefined); void Promise.resolve(pending.run()).catch(error => toast.show(error instanceof Error ? error.message : 'Something went wrong.', { tone: 'error' })); }}><p>{confirm.body}</p></ConfirmDialog>}
      <CommandPalette collections={collections} items={items} tags={tags} cards={cards} commands={paletteCommands} onPick={result => {
        if (result.type === 'collection' && result.id) selectView(result.id);
        if (result.type === 'item') setDetailId(result.id);
        if (result.type === 'tag' && result.id) setTagFilters([result.id]);
        if (result.type === 'text-card') { selectView(ALL_VIEW); setFocusEntry(`text:${result.id}`); }
      }} />
      {toast.element}
    </div>
  );
}
