import { useEffect, useRef, useState } from 'react';
import { appConfig } from '../../config/appConfig';
import type { Collection } from '../../types/domain';
import { isSafeDataImage } from '../../lib/security';
import { Button } from '../../components/ui/Button';

const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

export function CollectionEditor({ collection, isNew, onClose, onSave, onError }: { collection: Collection; isNew: boolean; onClose: () => void; onSave: (collection: Collection) => Promise<void>; onError: (message: string) => void }) {
  const [draft, setDraft] = useState(collection);
  const [saving, setSaving] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    nameRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pickCover = async (file?: File) => {
    if (!file) return;
    if (!(appConfig.supportedImageFormats as readonly string[]).includes(file.type)) return onError('Choose a PNG, JPEG or WebP image.');
    if (file.size > appConfig.interface.maxCoverImageBytes) return onError('Cover images must be under 2 MB.');
    const dataUrl = await readAsDataUrl(file);
    if (!isSafeDataImage(dataUrl)) return onError('That image could not be used.');
    setDraft(value => ({ ...value, coverImage: dataUrl }));
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form className="modal collection-form" role="dialog" aria-modal="true" aria-labelledby="collection-title" onMouseDown={event => event.stopPropagation()}
        onSubmit={event => {
          event.preventDefault();
          setSaving(true);
          void onSave({ ...draft, name: draft.name.trim() || appConfig.defaultCollectionName, description: draft.description?.trim() }).finally(() => setSaving(false));
        }}>
        <h2 id="collection-title">{isNew ? `New ${appConfig.collectionName.toLowerCase()}` : `Edit ${appConfig.collectionName.toLowerCase()}`}</h2>
        <label>Name
          <input ref={nameRef} className="input" required maxLength={appConfig.interface.maxCollectionNameLength} value={draft.name} placeholder="e.g. Kitchen ideas" onChange={event => setDraft({ ...draft, name: event.target.value })} />
        </label>
        <label>Description <span className="optional">optional</span>
          <textarea className="input" rows={2} maxLength={appConfig.interface.maxCollectionDescriptionLength} value={draft.description ?? ''} placeholder="What is this collection for?" onChange={event => setDraft({ ...draft, description: event.target.value })} />
        </label>
        <div className="cover-field">
          <span>Cover image <span className="optional">optional</span></span>
          <div className="cover-row">
            {draft.coverImage ? <img src={draft.coverImage} alt="Cover preview" /> : <div className="cover-empty">No cover</div>}
            <label className="button secondary-button file-button">
              {draft.coverImage ? 'Replace' : 'Choose image'}
              <input type="file" accept={appConfig.supportedImageFormats.join(',')} onChange={event => void pickCover(event.target.files?.[0])} />
            </label>
            {draft.coverImage && <Button className="secondary-button" onClick={() => setDraft({ ...draft, coverImage: undefined })}>Remove</Button>}
          </div>
        </div>
        <div className="modal-actions">
          <Button className="secondary-button" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving || !draft.name.trim()}>{isNew ? 'Create' : 'Save'}</Button>
        </div>
      </form>
    </div>
  );
}
