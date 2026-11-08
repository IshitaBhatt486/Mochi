import type { ExtensionMessage, ExtensionResponse } from '../../types/extension';
import { reportError } from '../../lib/errors';
import { createLocalId } from '../../lib/ids';
import { processCapture } from '../../lib/image';
import { validateCaptureRequest } from '../../lib/captureValidation';
import { appSettingsRepository, collectionRepository, inspirationItemRepository } from '../../storage/repositories';

/** Errors meant for the user (wrong page, no tab); shown in the UI, not logged as failures. */
class UserError extends Error {}

const CONTENT_SCRIPT = 'assets/content.js';
const MENU_ID = 'capture-region';

const friendlyError = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (/cannot access|cannot be scripted|chrome:\/\/|edge:\/\/|about:|extensions gallery|webstore|missing host permission|not allowed/i.test(message))
    return 'This page can’t be captured. Open a regular web page and try again.';
  if (/activeTab|permission/i.test(message)) return 'Open the extension from the toolbar on the page you want to capture, then try again.';
  return message || 'Unable to capture this page.';
};

/**
 * Context-menu and keyboard captures have no popup to show an error in, so a failure (e.g. on a chrome:// page)
 * is shown as a "!" badge on the toolbar icon with the reason in its tooltip, cleared after a few seconds.
 */
async function flagFailure(tabId: number | undefined, error: unknown, context: string) {
  if (!(error instanceof UserError) && !/cannot access|cannot be scripted|chrome:\/\/|edge:\/\/|about:|webstore|gallery|not allowed|permission/i.test(String((error as Error)?.message ?? error)))
    reportError(error, context);
  try {
    await chrome.action.setBadgeBackgroundColor({ color: '#e0566f', tabId });
    await chrome.action.setBadgeText({ text: '!', tabId });
    await chrome.action.setTitle({ title: `Mochi: ${friendlyError(error)}`, tabId });
    setTimeout(() => {
      void chrome.action.setBadgeText({ text: '', tabId }).catch(() => undefined);
      void chrome.action.setTitle({ title: 'Mochi', tabId }).catch(() => undefined);
    }, 5000);
  } catch { /* the tab may have closed */ }
}

/** Context-menu and keyboard captures have no collection picker, so they go to the collection the user last had open. */
async function defaultCollectionId(): Promise<string | undefined> {
  const settings = await appSettingsRepository.get('app-settings');
  const id = settings?.lastOpenedCollectionId;
  return id && (await collectionRepository.get(id)) ? id : undefined;
}

async function startCapture(tabId: number, collectionId?: string, mode: 'region' | 'visible' = 'region') {
  await chrome.scripting.executeScript({ target: { tabId }, files: [CONTENT_SCRIPT] });
  await chrome.tabs.sendMessage(tabId, { type: 'START_CAPTURE', collectionId, mode } satisfies ExtensionMessage);
}

async function handleMessage(message: ExtensionMessage, sender: chrome.MessageSender): Promise<ExtensionResponse> {
  switch (message.type) {
    case 'OPEN_OPTIONS':
      await chrome.runtime.openOptionsPage();
      return { ok: true };
    case 'START_CAPTURE': {
      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      if (!tab?.id) throw new UserError('No active tab to capture.');
      if (tab.url?.startsWith(chrome.runtime.getURL(''))) throw new UserError('Switch to the web page you want to capture, then use the toolbar button or right-click menu.');
      await startCapture(tab.id, message.collectionId, message.mode);
      return { ok: true };
    }
    case 'CAPTURE_REGION': {
      const request = validateCaptureRequest(message);
      if (!request) throw new UserError('The selected area is not valid.');
      const screenshot = await chrome.tabs.captureVisibleTab(sender.tab?.windowId, { format: 'png' });
      const { imageData, thumbnailData } = await processCapture(screenshot, request.bounds, request.viewport);
      const collectionId = request.collectionId && (await collectionRepository.get(request.collectionId)) ? request.collectionId : undefined;
      await inspirationItemRepository.create({
        id: createLocalId(), imageData, thumbnailData,
        sourceUrl: request.sourceUrl, pageTitle: request.pageTitle, domain: request.domain,
        collectionIds: collectionId ? [collectionId] : [], tagIds: [], position: Date.now(),
      });
      return { ok: true };
    }
    default:
      return { ok: false, error: 'Unknown request.' };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Only accept messages from this extension's own pages and injected script.
  if (sender.id && sender.id !== chrome.runtime.id) return;
  handleMessage(message as ExtensionMessage, sender)
    .then(sendResponse)
    .catch(error => { if (!(error instanceof UserError)) reportError(error, 'background'); sendResponse({ ok: false, error: friendlyError(error) }); });
  return true;
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => chrome.contextMenus.create({ id: MENU_ID, title: 'Save to Mochi', contexts: ['page', 'image', 'selection', 'link'] }));
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab?.id) return;
  const tabId = tab.id;
  void defaultCollectionId().then(collectionId => startCapture(tabId, collectionId)).catch(error => flagFailure(tabId, error, 'context-menu'));
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== 'start-capture') return;
  let tabId = tab?.id;
  void (async () => {
    tabId ??= (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.id;
    if (tabId === undefined) throw new UserError('No active tab to capture.');
    await startCapture(tabId, await defaultCollectionId());
  })().catch(error => flagFailure(tabId, error, 'shortcut'));
});
