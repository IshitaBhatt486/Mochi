import { createRoot } from 'react-dom/client';
import { AppShell } from '../../components/AppShell';
import { LibraryWorkspace } from '../../features/library/LibraryWorkspace';
import { appConfig } from '../../config/appConfig';

document.title = appConfig.extensionName;
createRoot(document.getElementById('root')!).render(<AppShell surface="popup"><LibraryWorkspace surface="popup" /></AppShell>);
