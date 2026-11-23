import {
  createContext,
  useContext,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { AlertDialog, Dialog, DropdownMenu } from 'radix-ui';
import { Icon } from './icon';
import { useLocale } from './preferences';
import { ApiError } from './http';
export function Button({
  variant = 'primary',
  loading,
  children,
  className = '',
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
}) {
  return (
    <button
      {...props}
      className={`button ${variant} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <Icon name="refresh" className="spin" size={16} />}
      {children}
    </button>
  );
}
export function Field({
  label,
  required,
  hint,
  error,
  children,
  id,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: (props: {
    id: string;
    'aria-describedby'?: string;
    'aria-invalid'?: true;
  }) => ReactNode;
  id?: string;
}) {
  const uid = useId();
  const fieldId = id || uid;
  return (
    <div className="field">
      <label htmlFor={fieldId}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children({
        id: fieldId,
        'aria-describedby': error || hint ? `${fieldId}-help` : undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {(error || hint) && (
        <small id={`${fieldId}-help`} className={error ? 'field-error' : 'muted'}>
          {error || hint}
        </small>
      )}
    </div>
  );
}
export function Avatar({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <span aria-hidden="true" className={`avatar ${small ? 'small' : ''}`}>
      {name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')}
    </span>
  );
}
export function Tag({
  children,
  tone = 'neutral',
}: {
  children: string;
  tone?: 'neutral' | 'accent';
}) {
  return (
    <span className={`tag ${tone}`}>
      <bdi>{children}</bdi>
    </span>
  );
}
export function PageHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>
          <bdi>{title}</bdi>
        </h1>
        <p className="muted">{description}</p>
      </div>
      {action}
    </header>
  );
}
export function Loading() {
  const { t } = useLocale();
  return (
    <div role="status" aria-label={t('loading')} className="loading-state">
      <div className="skeleton" />
      <div className="skeleton" />
      <div className="skeleton" />
      <span>{t('loading')}</span>
    </div>
  );
}
export function ErrorState({ error, retry }: { error?: unknown; retry?: () => void }) {
  const { t } = useLocale();
  const key = error instanceof ApiError ? error.code : 'error';
  return (
    <div className="state" role="alert">
      <Icon name="danger" />
      <h2>{t(key)}</h2>
      {retry && (
        <Button variant="secondary" onClick={retry}>
          {t('retry')}
        </Button>
      )}
    </div>
  );
}
export function ActionMenu({
  label,
  items,
  icon = true,
}: {
  label: string;
  items: { label: string; onSelect: () => void; danger?: boolean; disabled?: boolean }[];
  icon?: boolean;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button className={icon ? 'icon-button' : 'button secondary'} aria-label={label}>
          {icon ? (
            <Icon name="more" size={18} />
          ) : (
            <>
              {label}
              <Icon name="arrow-down-1" size={14} />
            </>
          )}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" className="menu" sideOffset={6}>
          {items.map((item) => (
            <DropdownMenu.Item
              key={item.label}
              disabled={item.disabled}
              onSelect={item.onSelect}
              className={item.danger ? 'danger-text' : ''}
            >
              {item.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
export function Confirm({
  open,
  onOpenChange,
  title,
  description,
  confirm,
  onConfirm,
  busy,
  error,
  destructive = true,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirm: string;
  onConfirm: () => void;
  busy?: boolean;
  error?: Error | null;
  destructive?: boolean;
}) {
  const { t } = useLocale();
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!busy) onOpenChange(value);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay" />
        <AlertDialog.Content className="dialog">
          <AlertDialog.Title>{title}</AlertDialog.Title>
          <AlertDialog.Description>{description}</AlertDialog.Description>
          {error && (
            <p className="alert danger" role="alert">
              {t(error instanceof ApiError ? error.code : 'error')}
            </p>
          )}
          <div className="dialog-actions">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary" disabled={busy}>
                {t('cancel')}
              </Button>
            </AlertDialog.Cancel>
            <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm} loading={busy}>
              {confirm}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
export function Modal({
  trigger,
  title,
  description,
  children,
  drawer = false,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
  drawer?: boolean;
}) {
  const { t } = useLocale();
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className={drawer ? 'drawer' : 'dialog'}>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          {children}
          <Dialog.Close asChild>
            <button className="icon-button dialog-close" aria-label={t('close')}>
              <Icon name="close-circle" size={18} />
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
const Notice = createContext<(message: string) => void>(() => {});
export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ id: number; message: string } | null>(null);
  return (
    <Notice.Provider value={(message) => setNotice({ id: Date.now(), message })}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {notice && (
          <div className="toast" key={notice.id}>
            <Icon name="tick-circle" size={18} />
            <span>{notice.message}</span>
            <Dismiss onClick={() => setNotice(null)} />
          </div>
        )}
      </div>
    </Notice.Provider>
  );
}
function Dismiss({ onClick }: { onClick: () => void }) {
  const { t } = useLocale();
  return (
    <button className="icon-button" aria-label={t('close')} onClick={onClick}>
      <Icon name="close-circle" size={16} />
    </button>
  );
}
export const useNotify = () => useContext(Notice);
