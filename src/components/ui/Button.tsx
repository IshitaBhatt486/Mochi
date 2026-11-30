import type { ButtonHTMLAttributes, PropsWithChildren, Ref } from 'react';
import './ui.css';

type ButtonProps = PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement>> & { ref?: Ref<HTMLButtonElement> };

export function Button({ children, className = '', type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={`button ${className}`} {...props}>{children}</button>;
}

export function IconButton({ label, className = '', type = 'button', ...props }: ButtonProps & { label: string }) {
  return <button type={type} className={`icon-button ${className}`} aria-label={label} title={label} {...props} />;
}
