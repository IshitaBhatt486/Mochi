import { useEffect, useState } from 'react';
import { createLocalId } from '../../lib/ids';
import { isSafeHttpUrl } from '../../lib/security';
import type { Collection, InspirationItem, Tag } from '../../types/domain';
import { inspirationItemRepository, tagRepository } from '../../storage/repositories';
import { Button, IconButton } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icons';
import { Mascot } from '../../components/ui/Mascot';
import type { ToastMessage } from '../../components/ui/Feedback';
import { ShareCardEditor } from './ShareCardEditor';
import './itemDetail.css';

type Props = {
  item: InspirationItem; collections: Collection[]; tags: Tag[];
  onClose: () => void; onChanged: () => void; onDelete: () => void; onAddNote: () => void;
  onToast: (text: string, options?: Omit<ToastMessage, 'id' | 'text'>) => void;
};

const extensionFor = (dataUrl?: string) => dataUrl?.match(/^data:image\/(png|jpeg|webp)/)?.[1]?.replace('jpeg', 'jpg') ?? 'png';
const slug = (value?: string) => (value ?? 'capture').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'capture';

export function ItemDetail({ item, collections, tags, onClose, onChanged, onDelete, onAddNote, onToast }: Props) {
  const [note, setNote] = useState(item.note ?? '');
  const [newTag, setNewTag] = useState('');
  const [share, setShare] = useState(false);
  const safeSource = isSafeHttpUrl(item.sourceUrl) ? item.sourceUrl : undefined;

  useEffect(() => setNote(item.note ?? ''), [item.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !share) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, share]);

  const update = (changes: Partial<InspirationItem>) => void inspirationItemRepository.update(item.id, changes).then(onChanged).catch(error => onToast(error instanceof Error ? error.message : 'Could not save.', { tone: 'error' }));
  const saveNote = () => { if (note !== (item.note ?? '')) { update({ note }); onToast('Note saved.'); } };
  const toggleCollection = (id: string) => update({ collectionIds: item.collectionIds.includes(id) ? item.collectionIds.filter(x => x !== id) : [...item.collectionIds, id] });
  const toggleTag = (id: string) => update({ tagIds: item.tagIds.includes(id) ? item.tagIds.filter(x => x !== id) : [...item.tagIds, id] });
  const addTag = async () => {
    const name = newTag.trim();
    if (!name) return;
    const existing = tags.find(tag => tag.name.toLowerCase() === name.toLowerCase());
    const tag = existing ?? await tagRepository.create({ id: createLocalId(), name });
    setNewTag('');
    if (!item.tagIds.includes(tag.id)) update({ tagIds: [...item.tagIds, tag.id] }); else onChanged();
  };
  const download = () => {
    if (!item.imageData) return;
    const anchor = document.createElement('a');
    anchor.href = item.imageData;
    anchor.download = `${slug(item.pageTitle)}.${extensionFor(item.imageData)}`;
    anchor.click();
  };
  const copyUrl = async () => {
    if (!safeSource) return;
    try { await navigator.clipboard.writeText(safeSource); onToast('Link copied.'); } catch { onToast('Could not copy the link.', { tone: 'error' }); }
  };
  const duplicate = () => void inspirationItemRepository.create({ ...item, id: createLocalId(), position: item.position + 0.5, createdAt: undefined, updatedAt: undefined }).then(() => { onChanged(); onToast('Duplicated.'); });

  return (
    <section className="item-detail" role="dialog" aria-modal="true" aria-label={item.pageTitle || 'Capture details'}>
      <header>
        <button type="button" className="back-button" onClick={onClose}><Icon.back />Back</button>
        <div className="detail-toolbar">
          {safeSource && <IconButton label="Open source page" onClick={() => window.open(safeSource, '_blank', 'noopener,noreferrer')}><Icon.external /></IconButton>}
          {safeSource && <IconButton label="Copy source link" onClick={() => void copyUrl()}><Icon.copy /></IconButton>}
          <IconButton label="Download image" onClick={download} disabled={!item.imageData}><Icon.download /></IconButton>
          <IconButton label="Delete capture" onClick={onDelete}><Icon.trash /></IconButton>
        </div>
      </header>
      <main>
        <div className="detail-image">{item.imageData ? <img src={item.imageData} alt={item.pageTitle ?? 'Capture'} /> : <Mascot size={96} mood="sleepy" />}</div>
        <article className="detail-copy">
          <span className="eyebrow">{item.domain || 'Local capture'} · {new Date(item.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          <h2>{item.pageTitle || 'Untitled capture'}</h2>
          {safeSource && <a href={safeSource} target="_blank" rel="noopener noreferrer">{safeSource}</a>}

          <label className="field">Note
            <textarea value={note} placeholder="Why did you save this?" onChange={event => setNote(event.target.value)} onBlur={saveNote} />
          </label>

          <fieldset className="field">
            <legend>Tags</legend>
            <div className="chip-set">
              {tags.map(tag => <button type="button" key={tag.id} aria-pressed={item.tagIds.includes(tag.id)} className={item.tagIds.includes(tag.id) ? 'is-on' : ''} onClick={() => toggleTag(tag.id)}>#{tag.name}</button>)}
              <form onSubmit={event => { event.preventDefault(); void addTag(); }}>
                <input value={newTag} onChange={event => setNewTag(event.target.value)} placeholder="+ add tag" aria-label="Add tag" maxLength={40} />
              </form>
            </div>
          </fieldset>

          <fieldset className="field">
            <legend>Collections</legend>
            {collections.length === 0 ? <p className="field-hint">Create a collection from the sidebar to file this capture.</p> : (
              <div className="chip-set">
                {collections.map(collection => <button type="button" key={collection.id} aria-pressed={item.collectionIds.includes(collection.id)} className={item.collectionIds.includes(collection.id) ? 'is-on' : ''} onClick={() => toggleCollection(collection.id)}>{collection.name}</button>)}
              </div>
            )}
          </fieldset>

          <div className="detail-actions">
            <Button onClick={() => setShare(true)} disabled={!item.imageData}><Icon.share />Share card</Button>
            <Button className="secondary-button" onClick={duplicate}>Duplicate</Button>
            <Button className="secondary-button" onClick={onAddNote}>Add sticky note</Button>
          </div>
        </article>
      </main>
      {share && <ShareCardEditor item={item} onClose={() => setShare(false)} onToast={onToast} />}
    </section>
  );
}
