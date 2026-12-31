'use client';

import React from 'react';

/* Small set of flat controls shared by the shell and apps. */

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'standard' | 'accent' | 'subtle';
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'standard',
  className = '',
  children,
  ...rest
}) => {
  const look =
    variant === 'accent'
      ? 'fluent-accent'
      : variant === 'subtle'
      ? 'bg-transparent hover:bg-subtle-hover active:bg-subtle-press active:text-fg-2'
      : 'fluent-control text-fg';
  return (
    <button
      type="button"
      className={`inline-flex h-8 items-center justify-center gap-2 rounded px-3 text-sm transition-colors disabled:pointer-events-none disabled:opacity-40 ${look} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

type LinkButtonProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: 'standard' | 'accent';
};

export const LinkButton: React.FC<LinkButtonProps> = ({
  variant = 'standard',
  className = '',
  children,
  ...rest
}) => (
  <a
    className={`inline-flex h-8 items-center justify-center gap-2 rounded px-3 text-sm transition-colors ${
      variant === 'accent' ? 'fluent-accent' : 'fluent-control text-fg'
    } ${className}`}
    {...rest}
  >
    {children}
  </a>
);

export const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({
  className = '',
  children,
  ...rest
}) => (
  <button
    type="button"
    className={`inline-flex h-8 w-8 items-center justify-center rounded text-fg transition-colors hover:bg-subtle-hover active:bg-subtle-press active:text-fg-2 disabled:pointer-events-none disabled:text-fg-disabled ${className}`}
    {...rest}
  >
    {children}
  </button>
);

type TextBoxProps = React.InputHTMLAttributes<HTMLInputElement> & {
  icon?: React.ReactNode;
  wrapperClassName?: string;
  pill?: boolean;
};

export const TextBox = React.forwardRef<HTMLInputElement, TextBoxProps>(
  ({ icon, wrapperClassName = '', pill = false, className = '', ...rest }, ref) => (
    <label
      className={`fluent-textbox flex h-8 items-center gap-2 px-3 text-sm transition-colors ${
        pill ? '' : 'rounded'
      } ${wrapperClassName}`}
    >
      {icon && <span className="flex shrink-0 text-fg-2">{icon}</span>}
      <input
        ref={ref}
        autoComplete="off"
        className={`min-w-0 flex-1 bg-transparent text-fg placeholder:text-fg-3 ${className}`}
        {...rest}
      />
    </label>
  )
);
TextBox.displayName = 'TextBox';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: () => void;
  label?: string;
  showState?: boolean;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  showState = true,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onChange}
    className="group flex items-center gap-3 text-sm text-fg"
  >
    {showState && <span className="w-6 text-right">{checked ? 'On' : 'Off'}</span>}
    <span
      className={`relative flex h-5 w-10 items-center border transition-colors ${
        checked
          ? 'border-transparent bg-accent group-hover:bg-accent/90'
          : 'border-control-strong bg-control group-hover:bg-control-hover'
      }`}
    >
      <span
        className={`absolute h-3 w-3 transition-[left] duration-100 ${
          checked ? 'left-[22px] bg-on-accent' : 'left-[3px] bg-fg-2'
        }`}
      />
    </span>
  </button>
);

interface NavItemProps {
  icon?: React.ReactNode;
  label: string;
  selected?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  trailing?: React.ReactNode;
}

/** NavigationView item: the selected item is filled. */
export const NavItem: React.FC<NavItemProps> = ({
  icon,
  label,
  selected,
  onClick,
  onDoubleClick,
  trailing,
}) => (
  <button
    type="button"
    onClick={onClick}
    onDoubleClick={onDoubleClick}
    aria-current={selected ? 'page' : undefined}
    className={`relative flex h-9 w-full items-center gap-3 rounded px-3 text-left text-sm transition-colors ${
      selected ? 'bg-control-stroke text-fg' : 'text-fg hover:bg-subtle-hover active:bg-subtle-press'
    }`}
  >
    {icon && <span className="flex w-4 shrink-0 justify-center">{icon}</span>}
    <span className="truncate">{label}</span>
    {trailing && <span className="ml-auto">{trailing}</span>}
  </button>
);

interface SettingsCardProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
}

export const SettingsCard: React.FC<SettingsCardProps> = ({
  icon,
  title,
  description,
  children,
  className = '',
}) => (
  <div
    className={`flex min-h-[68px] items-center gap-4 rounded border border-card-stroke bg-card px-4 py-3 ${className}`}
  >
    {icon && <span className="flex w-5 shrink-0 justify-center text-fg">{icon}</span>}
    <div className="min-w-0 flex-1">
      <p className="text-sm text-fg">{title}</p>
      {description && <p className="text-xs text-fg-2">{description}</p>}
    </div>
    {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
  </div>
);

/** SelectorBar: text tabs, the selected one is filled. */
export const SelectorBar: React.FC<{
  items: string[];
  value: string;
  onChange: (v: string) => void;
}> = ({ items, value, onChange }) => (
  <div role="tablist" className="flex items-center gap-1">
    {items.map((item) => {
      const selected = item === value;
      return (
        <button
          key={item}
          role="tab"
          aria-selected={selected}
          onClick={() => onChange(item)}
          className={`relative h-8 rounded px-3 text-sm transition-colors ${
            selected ? 'bg-control-stroke text-fg' : 'text-fg-2 hover:bg-subtle-hover hover:text-fg'
          }`}
        >
          {item}
        </button>
      );
    })}
  </div>
);

export const Avatar: React.FC<{ initials: string; size?: number; className?: string }> = ({
  initials,
  size = 32,
  className = '',
}) => (
  <span
    className={`inline-flex shrink-0 items-center justify-center border border-control-stroke bg-control font-mono text-fg ${className}`}
    style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
  >
    {initials}
  </span>
);
