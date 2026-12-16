import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog, useToast } from '../../components/ui/Feedback';
import { Icon } from '../../components/ui/Icons';
import { Mascot } from '../../components/ui/Mascot';
import { appConfig } from '../../config/appConfig';
import { collectionRepository, inspirationItemRepository, shareCardSettingsRepository, stickyNoteRepository, tagRepository, textCardRepository } from '../../storage/repositories';
import { getAppSettings, saveAppSettings, type ThemePreference } from '../../storage/settings';
import { exportBackup, importBackup } from '../../storage/portability';
import './options.css';

const formatBytes = (bytes: number) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const shortcuts: Array<[string, string]> = [
  [appConfig.keyboardShortcuts.open, 'Open the toolbar popup'],
  [appConfig.keyboardShortcuts.newItem, 'Capture part of the current page'],
  [appConfig.keyboardShortcuts.palette, 'Command palette (inside the library)'],
  [appConfig.keyboardShortcuts.search, 'Focus search (inside the library)'],
];

function Settings() {
  const [counts, setCounts] = useState<{ collections: number; items: number; tags: number }>();
  const [usage, setUsage] = useState<number>();
  const [theme, setTheme] = useState<ThemePreference>('system');
  const [confirmClear, setConfirmClear] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    const [collections, items, tags] = await Promise.all([collectionRepository.list(), inspirationItemRepository.list(), tagRepository.list()]);
    setCounts({ collections: collections.length, items: items.length, tags: tags.length });
    const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
    setUsage(estimate?.usage ?? new Blob([JSON.stringify(items)]).size);
  }, []);
  useEffect(() => { void load(); void getAppSettings().then(settings => setTheme(settings?.theme ?? 'system')); }, [load]);

  const changeTheme = (next: ThemePreference) => { setTheme(next); void saveAppSettings({ theme: next }); };
  const download = async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await exportBackup())], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `mochi-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.show('Backup downloaded.');
  };
  const importFile = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const result = await importBackup(await file.text());
      toast.show(`Imported ${result.collections} collections and ${result.items} captures.${result.warnings.length ? ` ${result.warnings.length} images were skipped.` : ''}`);
      await load();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : 'Import failed.', { tone: 'error' });
    }
  };
  const clearAll = async () => {
    setConfirmClear(false);
    await Promise.all([collectionRepository.clear(), inspirationItemRepository.clear(), stickyNoteRepository.clear(), textCardRepository.clear(), tagRepository.clear(), shareCardSettingsRepository.clear()]);
    await load();
    toast.show('All local data was deleted.');
  };

  return (
    <div className="settings">
      <header className="settings-header">
        <Mascot size={60} mood="wink" />
        <div><span className="eyebrow">Settings</span><h1 className="display">{appConfig.extensionName}</h1></div>
      </header>

      <section className="settings-section">
        <div><h2>Appearance</h2><p>Choose a theme. “System” follows your operating system.</p></div>
        <div className="segmented" role="radiogroup" aria-label="Theme">
          {(['system', 'light', 'dark'] as const).map(option => <button type="button" role="radio" aria-checked={theme === option} key={option} className={theme === option ? 'is-on' : ''} onClick={() => changeTheme(option)}>{option[0].toUpperCase() + option.slice(1)}</button>)}
        </div>
      </section>

      <section className="settings-section">
        <div><h2>Your data</h2><p>Everything is stored in this browser only. Nothing is uploaded.</p></div>
        <dl className="stats">
          <div><dt>Captures</dt><dd>{counts?.items ?? '–'}</dd></div>
          <div><dt>Collections</dt><dd>{counts?.collections ?? '–'}</dd></div>
          <div><dt>Tags</dt><dd>{counts?.tags ?? '–'}</dd></div>
          <div><dt>Storage used</dt><dd>{usage === undefined ? '–' : formatBytes(usage)}</dd></div>
        </dl>
      </section>

      <section className="settings-section">
        <div><h2>Backup</h2><p>Export everything to a JSON file, or restore from one. Imported items are added alongside what you already have.</p></div>
        <div className="inline">
          <Button onClick={() => void download()}><Icon.download />Export backup</Button>
          <label className="button secondary-button file-button">Import backup…<input type="file" accept="application/json,.json" onChange={event => void importFile(event.currentTarget)} /></label>
        </div>
      </section>

      <section className="settings-section">
        <div><h2>Keyboard shortcuts</h2><p>Browser-level shortcuts can be changed on your browser’s extension shortcuts page.</p></div>
        <dl className="shortcuts">{shortcuts.map(([key, label]) => <div key={key}><dt><kbd>{key}</kbd></dt><dd>{label}</dd></div>)}</dl>
      </section>

      <section className="settings-section danger-zone">
        <div><h2>Delete all data</h2><p>Permanently removes every capture, collection, tag and note from this browser. Export a backup first if you might need it.</p></div>
        <Button className="danger-button" onClick={() => setConfirmClear(true)}><Icon.trash />Delete all data</Button>
      </section>

      {confirmClear && (
        <ConfirmDialog title="Delete all local data?" confirmLabel="Delete everything" onCancel={() => setConfirmClear(false)} onConfirm={() => void clearAll()}>
          <p>This removes {counts?.items ?? 0} captures and {counts?.collections ?? 0} collections. It can’t be undone.</p>
        </ConfirmDialog>
      )}
      {toast.element}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<AppShell surface="page"><Settings /></AppShell>);
