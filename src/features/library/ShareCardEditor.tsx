import { useEffect, useState } from 'react';
import { appConfig } from '../../config/appConfig';
import type { InspirationItem, ShareCardSettings } from '../../types/domain';
import { shareCardSettingsRepository } from '../../storage/repositories';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icons';
import type { ToastMessage } from '../../components/ui/Feedback';
import './shareCard.css';

const SETTINGS_ID = 'share-card-settings' as const;
const defaults: ShareCardSettings = {
  id: SETTINGS_ID, includeSource: true, includeDate: false, includeTags: false, layout: 'portrait', bottomText: '', textAlign: 'left',
  padding: appConfig.shareCard.defaultPadding, fontSize: appConfig.shareCard.defaultFontSize, imagePosition: 'contain',
  backgroundColor: appConfig.shareCard.backgroundOptions[0], textColor: '#3b2a40', createdAt: '', updatedAt: '',
};
const canvasSize = { portrait: [1080, 1350], square: [1080, 1080], landscape: [1920, 1080] } as const;
const textColorFor = (background: string) => background === '#3b2a40' ? '#fffafc' : '#3b2a40';

function wrapLines(context: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width > maxWidth && line) { lines.push(line); line = word; } else line = next;
    if (lines.length === maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

/** Draws the share card at export resolution using the same layout rules as the on-screen preview. */
async function renderCard(item: InspirationItem, settings: ShareCardSettings, type: 'png' | 'jpeg'): Promise<string> {
  const [width, height] = canvasSize[settings.layout ?? 'portrait'];
  const scale = width / 420; // preview is 420px wide
  const padding = (settings.padding ?? 24) * scale;
  const fontSize = (settings.fontSize ?? 20) * scale;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.fillStyle = settings.backgroundColor ?? defaults.backgroundColor!;
  context.fillRect(0, 0, width, height);

  const caption = settings.bottomText || item.pageTitle || '';
  context.font = `800 ${fontSize}px "Nunito Variable", Nunito, system-ui, sans-serif`;
  const lines = caption ? wrapLines(context, caption, width - padding * 2, 3) : [];
  const sourceSize = 11 * scale;
  const footer = lines.length * fontSize * 1.25 + (settings.includeSource && item.domain ? sourceSize * 1.8 : 0) + (lines.length || settings.includeSource ? padding * 0.6 : 0);
  const box = { x: padding, y: padding, width: width - padding * 2, height: height - padding * 2 - footer };

  const image = new Image();
  image.src = item.imageData ?? '';
  await image.decode();
  const fit = settings.imagePosition === 'cover' ? Math.max : Math.min;
  const ratio = fit(box.width / image.naturalWidth, box.height / image.naturalHeight);
  const drawWidth = image.naturalWidth * ratio, drawHeight = image.naturalHeight * ratio;
  context.save();
  context.beginPath(); context.roundRect(box.x, box.y, box.width, box.height, 10 * scale); context.clip();
  context.drawImage(image, box.x + (box.width - drawWidth) / 2, box.y + (box.height - drawHeight) / 2, drawWidth, drawHeight);
  context.restore();

  const align = settings.textAlign ?? 'left';
  const textX = align === 'center' ? width / 2 : align === 'right' ? width - padding : padding;
  context.textAlign = align;
  context.textBaseline = 'top';
  context.fillStyle = textColorFor(settings.backgroundColor ?? '');
  let y = box.y + box.height + padding * 0.6;
  for (const line of lines) { context.fillText(line, textX, y); y += fontSize * 1.25; }
  if (settings.includeSource && item.domain) {
    context.globalAlpha = 0.65;
    context.font = `700 ${sourceSize}px "Nunito Variable", Nunito, system-ui, sans-serif`;
    context.fillText(item.domain, textX, y + sourceSize * 0.4);
  }
  return canvas.toDataURL(`image/${type}`, 0.92);
}

export function ShareCardEditor({ item, onClose, onToast }: { item: InspirationItem; onClose: () => void; onToast: (text: string, options?: Omit<ToastMessage, 'id' | 'text'>) => void }) {
  const [settings, setSettings] = useState(defaults);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void shareCardSettingsRepository.get(SETTINGS_ID).then(value => value && setSettings({ ...defaults, ...value })); }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // bulkPut is an upsert, so settings save correctly whether or not a record exists yet.
  const change = (next: Partial<ShareCardSettings>) => setSettings(current => {
    const value = { ...current, ...next };
    void shareCardSettingsRepository.bulkPut([value]);
    return value;
  });

  const exportImage = async (type: 'png' | 'jpeg') => {
    setBusy(true);
    try {
      const anchor = document.createElement('a');
      anchor.href = await renderCard(item, settings, type);
      anchor.download = `share-card.${type === 'jpeg' ? 'jpg' : 'png'}`;
      anchor.click();
      onToast(`Share card saved as ${type.toUpperCase()}.`);
    } catch {
      onToast('Could not render the share card.', { tone: 'error' });
    } finally { setBusy(false); }
  };

  const caption = settings.bottomText || item.pageTitle;
  return (
    <section className="share-editor" role="dialog" aria-modal="true" aria-label="Share card">
      <header>
        <button type="button" className="back-button" onClick={onClose}><Icon.back />Detail</button>
        <strong>Share card</strong>
        <span />
      </header>
      <main>
        <div className="share-preview" data-layout={settings.layout} style={{ padding: settings.padding, background: settings.backgroundColor, color: textColorFor(settings.backgroundColor ?? ''), textAlign: settings.textAlign }}>
          <div className="share-image"><img src={item.imageData} alt="" style={{ objectFit: settings.imagePosition }} /></div>
          {caption && <p style={{ fontSize: settings.fontSize }}>{caption}</p>}
          {settings.includeSource && item.domain && <small>{item.domain}</small>}
        </div>
        <aside>
          <label>Layout
            <div className="segmented">{appConfig.shareCard.layouts.map(layout => <button type="button" key={layout} aria-pressed={settings.layout === layout} className={settings.layout === layout ? 'is-on' : ''} onClick={() => change({ layout })}>{layout}</button>)}</div>
          </label>
          <label>Caption
            <textarea value={settings.bottomText} placeholder={item.pageTitle || 'Add a caption'} onChange={event => change({ bottomText: event.target.value })} />
          </label>
          <label>Image
            <div className="segmented">{(['contain', 'cover'] as const).map(position => <button type="button" key={position} aria-pressed={settings.imagePosition === position} className={settings.imagePosition === position ? 'is-on' : ''} onClick={() => change({ imagePosition: position })}>{position === 'contain' ? 'Fit' : 'Fill'}</button>)}</div>
          </label>
          <label>Alignment
            <div className="segmented">{(['left', 'center', 'right'] as const).map(align => <button type="button" key={align} aria-pressed={settings.textAlign === align} className={settings.textAlign === align ? 'is-on' : ''} onClick={() => change({ textAlign: align })}>{align}</button>)}</div>
          </label>
          <div className="share-row">
            <label>Padding
              <select value={settings.padding} onChange={event => change({ padding: Number(event.target.value) })}>{appConfig.shareCard.paddingOptions.map(value => <option key={value} value={value}>{value}px</option>)}</select>
            </label>
            <label>Text size
              <select value={settings.fontSize} onChange={event => change({ fontSize: Number(event.target.value) })}>{appConfig.shareCard.fontSizeOptions.map(value => <option key={value} value={value}>{value}px</option>)}</select>
            </label>
          </div>
          <label>Background
            <div className="swatches">{appConfig.shareCard.backgroundOptions.map(color => <button type="button" key={color} aria-label={`Background ${color}`} aria-pressed={settings.backgroundColor === color} className={settings.backgroundColor === color ? 'is-on' : ''} style={{ background: color }} onClick={() => change({ backgroundColor: color })} />)}</div>
          </label>
          <label className="checkbox"><input type="checkbox" checked={settings.includeSource} onChange={event => change({ includeSource: event.target.checked })} /> Show source site</label>
          <div className="share-actions">
            <Button disabled={busy} onClick={() => void exportImage('png')}><Icon.download />Export PNG</Button>
            <Button className="secondary-button" disabled={busy} onClick={() => void exportImage('jpeg')}>JPEG</Button>
          </div>
        </aside>
      </main>
    </section>
  );
}
