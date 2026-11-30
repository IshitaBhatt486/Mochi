import type { PropsWithChildren, ReactNode } from 'react';
import { Mascot, type MascotMood } from './Mascot';
import './ui.css';

export const Card = ({ children }: PropsWithChildren) => <section className="card">{children}</section>;
export const Tag = ({ children }: PropsWithChildren) => <span className="tag">{children}</span>;
export const Chip = ({ children }: PropsWithChildren) => <span className="chip">{children}</span>;
export const EmptyState = ({ title, description, actions, mood = 'sleepy' }: { title: string; description: string; actions?: ReactNode; mood?: MascotMood }) => (
  <div className="empty-state"><Mascot size={64} mood={mood} /><strong>{title}</strong><span>{description}</span>{actions && <div className="inline">{actions}</div>}</div>
);
export const LoadingState = () => <div className="loading-state" role="status" aria-label="Loading"><Mascot size={44} /><span>loading…</span></div>;
