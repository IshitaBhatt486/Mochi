import { appConfig } from '../../config/appConfig';
import { Button } from '../../components/ui/Button';
import { Mascot } from '../../components/ui/Mascot';
import './onboarding.css';

export function Onboarding({ onStart }: { onStart: () => void }) {
  return (
    <main className="onboarding">
      <div className="onboarding-mark"><Mascot size={56} /><span>{appConfig.extensionName}</span></div>
      <h1>Your inspo stays <em>yours<i className="sparkle" aria-hidden="true">✦</i></em></h1>
      <p>Save any part of a web page into private collections. Everything is stored in this browser — no account, no uploads, no tracking.</p>
      <ol className="onboarding-steps">
        <li><b>Capture</b><span>Click <em>Capture</em>, then drag over the part of the page you want.</span></li>
        <li><b>Organize</b><span>File captures into collections, add tags, notes and sticky notes.</span></li>
        <li><b>Shortcuts</b><span><kbd>{appConfig.keyboardShortcuts.newItem}</kbd> captures, <kbd>{appConfig.keyboardShortcuts.palette}</kbd> opens the command palette.</span></li>
      </ol>
      <Button onClick={onStart}>Start collecting ♡</Button>
    </main>
  );
}
