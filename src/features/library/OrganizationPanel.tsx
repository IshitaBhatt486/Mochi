import { useState } from 'react';
import { appConfig } from '../../config/appConfig';
import { createLocalId } from '../../lib/ids';
import { inspirationItemRepository, tagRepository } from '../../storage/repositories';
import type { Tag } from '../../types/domain';
import { Icon } from '../../components/ui/Icons';
import './organization.css';

function TagRow({ tag, onChanged }: { tag: Tag; onChanged: () => void }) {
  const [name, setName] = useState(tag.name);
  const commit = () => { const next = name.trim(); if (next && next !== tag.name) void tagRepository.update(tag.id, { name: next }).then(onChanged); else setName(tag.name); };
  const remove = async () => {
    await tagRepository.remove(tag.id);
    const items = await inspirationItemRepository.list({ filter: item => item.tagIds.includes(tag.id) });
    await Promise.all(items.map(item => inspirationItemRepository.update(item.id, { tagIds: item.tagIds.filter(id => id !== tag.id) })));
    onChanged();
  };
  return (
    <div className="tag-row">
      <input aria-label={`Rename tag ${tag.name}`} value={name} onChange={event => setName(event.target.value)} onBlur={commit} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
      <button type="button" onClick={() => void remove()} aria-label={`Delete tag ${tag.name}`} title="Delete tag"><Icon.trash /></button>
    </div>
  );
}

export function OrganizationPanel({ tags, active, onActiveChange, onAddTextCard, onAddNote, onChanged }: { tags: Tag[]; active: string[]; onActiveChange: (ids: string[]) => void; onAddTextCard: () => void; onAddNote: () => void; onChanged: () => void }) {
  const [draft, setDraft] = useState('');
  const [manage, setManage] = useState(false);
  const toggle = (id: string) => onActiveChange(active.includes(id) ? active.filter(x => x !== id) : [...active, id]);
  const addTag = async () => {
    const name = draft.trim();
    if (!name) return;
    if (!tags.some(tag => tag.name.toLowerCase() === name.toLowerCase())) await tagRepository.create({ id: createLocalId(), name });
    setDraft('');
    onChanged();
  };
  const pinned = tags.slice(0, appConfig.maxPinnedTags);
  const rest = tags.slice(appConfig.maxPinnedTags);

  return (
    <>
      <div className="organization-bar">
        <div className="tag-slicer" role="group" aria-label="Filter by tag">
          {tags.length === 0 && <span className="tag-hint"><Icon.tag />Tags help you filter captures</span>}
          {pinned.map(tag => <button type="button" aria-pressed={active.includes(tag.id)} className={active.includes(tag.id) ? 'active' : ''} key={tag.id} onClick={() => toggle(tag.id)}>#{tag.name}</button>)}
          {rest.length > 0 && (
            <select aria-label="More tags" value="" onChange={event => event.target.value && toggle(event.target.value)}>
              <option value="">+{rest.length} more</option>
              {rest.map(tag => <option key={tag.id} value={tag.id}>{active.includes(tag.id) ? '✓ ' : ''}{tag.name}</option>)}
            </select>
          )}
          {active.length > 0 && <button type="button" className="clear" onClick={() => onActiveChange([])}>Clear</button>}
        </div>
        <div className="organization-actions">
          <button type="button" className="ghost-button" onClick={onAddTextCard}><Icon.text />Text</button>
          <button type="button" className="ghost-button" onClick={onAddNote}><Icon.note />Note</button>
          <button type="button" className={`ghost-button ${manage ? 'is-active' : ''}`} aria-expanded={manage} onClick={() => setManage(!manage)}><Icon.tag />Tags</button>
        </div>
      </div>
      {manage && (
        <div className="tag-manager">
          <form className="tag-create" onSubmit={event => { event.preventDefault(); void addTag(); }}>
            <input value={draft} onChange={event => setDraft(event.target.value)} placeholder={`New ${appConfig.tagName.toLowerCase()} name`} aria-label="New tag name" maxLength={40} />
            <button type="submit" disabled={!draft.trim()}>Add tag</button>
          </form>
          {tags.length > 0 ? <div className="tag-list">{tags.map(tag => <TagRow key={`${tag.id}:${tag.name}`} tag={tag} onChanged={onChanged} />)}</div>
            : <p className="tag-hint">Create a tag, then add it to a capture from its detail view.</p>}
        </div>
      )}
    </>
  );
}
