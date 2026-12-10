import { useEffect, useMemo, useState } from 'react';
import { appConfig } from '../../config/appConfig';
import type { Collection, InspirationItem, Tag, TextCard } from '../../types/domain';
import { Mascot } from '../../components/ui/Mascot';
import './commandPalette.css';

type Entry = { label: string; type: 'command' | 'collection' | 'item' | 'tag' | 'text-card'; id?: string; shortcut?: string; run?: () => void };
type Command = { label: string; shortcut?: string; run: () => void };
const typeLabel: Record<Entry['type'], string> = { command: 'Command', collection: 'Collection', item: 'Capture', tag: 'Tag', 'text-card': 'Text card' };

/** Subsequence match ("cpt" matches "capture"). */
const fuzzy = (value: string, query: string) => {
  const needle = query.toLowerCase();
  let index = 0;
  for (const char of value.toLowerCase()) if (char === needle[index]) index++;
  return index === needle.length;
};

export function CommandPalette({ collections, items, tags, cards, commands, onPick }: { collections: Collection[]; items: InspirationItem[]; tags: Tag[]; cards: TextCard[]; commands: Command[]; onPick: (entry: Entry) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const results = useMemo<Entry[]>(() => [
    ...commands.map(command => ({ label: command.label, type: 'command' as const, shortcut: command.shortcut, run: command.run })),
    ...collections.map(collection => ({ label: collection.name, type: 'collection' as const, id: collection.id })),
    ...items.map(item => ({ label: item.pageTitle || item.domain || 'Untitled capture', type: 'item' as const, id: item.id })),
    ...tags.map(tag => ({ label: `#${tag.name}`, type: 'tag' as const, id: tag.id })),
    ...cards.filter(card => card.text.trim()).map(card => ({ label: card.text.slice(0, 80), type: 'text-card' as const, id: card.id })),
  ].filter(entry => !query || fuzzy(entry.label, query)).slice(0, 10), [query, commands, collections, items, tags, cards]);

  const close = () => { setOpen(false); setQuery(''); setActive(0); };
  const choose = (entry?: Entry) => { if (!entry) return; close(); if (entry.run) entry.run(); else onPick(entry); };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setOpen(value => !value); return; }
      if (!open) return;
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      if (event.key === 'ArrowDown') { event.preventDefault(); setActive(value => Math.min(value + 1, results.length - 1)); }
      if (event.key === 'ArrowUp') { event.preventDefault(); setActive(value => Math.max(value - 1, 0)); }
      if (event.key === 'Enter') { event.preventDefault(); choose(results[active]); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  if (!open) return null;
  return (
    <div className="command-backdrop" onMouseDown={close}>
      <section className="command-palette" role="dialog" aria-modal="true" aria-label="Command palette" onMouseDown={event => event.stopPropagation()}>
        <div className="command-input"><Mascot size={28} mood="wink" /><input autoFocus value={query} onChange={event => { setQuery(event.target.value); setActive(0); }} placeholder="Search or run a command…" aria-label="Search commands" role="combobox" aria-expanded="true" aria-controls="command-results" aria-activedescendant={results[active] ? `command-${active}` : undefined} /></div>
        <div id="command-results" role="listbox">
          {results.length === 0 && <p className="command-empty">No results for “{query}”.</p>}
          {results.map((entry, index) => (
            <button type="button" role="option" id={`command-${index}`} aria-selected={index === active} className={index === active ? 'selected' : ''} key={`${entry.type}:${entry.id ?? entry.label}`} onMouseEnter={() => setActive(index)} onClick={() => choose(entry)}>
              <span>{entry.label}</span><small>{entry.shortcut || typeLabel[entry.type]}</small>
            </button>
          ))}
        </div>
        <footer><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span><span><kbd>{appConfig.keyboardShortcuts.palette}</kbd> toggle</span></footer>
      </section>
    </div>
  );
}
