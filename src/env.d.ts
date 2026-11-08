declare module '*.css';

/** Minimal typings for the WebExtension APIs this project uses (Chrome and Firefox both expose `chrome.*` with promises in MV3). */
declare namespace chrome {
  type Tab = { id?: number; windowId?: number; url?: string; title?: string };
  type MessageSender = { tab?: Tab; id?: string; url?: string };
  namespace runtime {
    const id: string;
    function getURL(path: string): string;
    function openOptionsPage(): Promise<void>;
    function sendMessage<T = unknown>(message: unknown): Promise<T>;
    const onMessage: { addListener(callback: (message: unknown, sender: MessageSender, sendResponse: (response: unknown) => void) => boolean | void): void };
    const onInstalled: { addListener(callback: () => void): void };
  }
  namespace tabs {
    function query(query: { active: boolean; currentWindow?: boolean; lastFocusedWindow?: boolean }): Promise<Tab[]>;
    function captureVisibleTab(windowId?: number, options?: { format: 'png' | 'jpeg' }): Promise<string>;
    function sendMessage<T = unknown>(tabId: number, message: unknown): Promise<T>;
    function create(details: { url: string }): Promise<Tab>;
  }
  namespace scripting {
    function executeScript(details: { target: { tabId: number }; files: string[] }): Promise<Array<{ result?: unknown }>>;
  }
  namespace action {
    function setBadgeText(details: { text: string; tabId?: number }): Promise<void>;
    function setBadgeBackgroundColor(details: { color: string; tabId?: number }): Promise<void>;
    function setTitle(details: { title: string; tabId?: number }): Promise<void>;
  }
  namespace contextMenus {
    function create(details: { id: string; title: string; contexts: string[] }, callback?: () => void): void;
    function removeAll(callback?: () => void): void;
    const onClicked: { addListener(listener: (info: { menuItemId: string | number }, tab?: Tab) => void): void };
  }
  namespace commands {
    const onCommand: { addListener(listener: (command: string, tab?: Tab) => void): void };
  }
}
