import { useEffect, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { FieldError, FieldValues, Path, SubmitHandler, UseFormReturn } from 'react-hook-form';
import { ApiError } from './http';
import { Icon } from './icon';
import type { MessageKey } from './i18n/messages';
import { useLocale } from './preferences';
import { Button, PageHeader, useNotify } from './ui';
import { UnsavedChanges } from './unsaved-changes';

export function useFieldError() {
  const { t } = useLocale();
  return (error: FieldError | undefined) =>
    error && t((error.message as MessageKey | undefined) ?? 'invalidRequest');
}

export function Editor<T extends FieldValues>({
  title,
  description,
  back,
  form,
  save,
  children,
  submitLabel,
  required = true,
}: {
  title: string;
  description: string;
  back: string;
  form: UseFormReturn<T>;
  save: (values: T) => Promise<unknown>;
  children: ReactNode;
  submitLabel?: string;
  required?: boolean;
}) {
  const { t } = useLocale();
  const notify = useNotify();
  const navigate = useNavigate();
  const saved = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const { errors, isDirty, isSubmitting } = form.formState;
  const submit: SubmitHandler<T> = async (values) => {
    try {
      await save(values);
      if (!mounted.current) return;
      saved.current = true;
      notify(t('saved'));
      void navigate(back, { replace: true });
    } catch (error) {
      if (!mounted.current) return;
      if (error instanceof ApiError && error.status === 400) {
        const fields = Object.keys(error.fields).filter((key) => Object.hasOwn(values, key));
        if (fields.length) {
          fields.forEach((key, index) => {
            form.setError(
              key as Path<T>,
              { type: 'server', message: 'invalidRequest' },
              { shouldFocus: index === 0 },
            );
          });
          return;
        }
      }
      form.setError('root', { type: error instanceof ApiError ? error.code : 'error' });
    }
  };

  return (
    <>
      <PageHeader title={title} description={description} />
      <form
        className="workspace-form"
        noValidate
        onSubmit={(event) => void form.handleSubmit(submit)(event)}
      >
        <fieldset className="panel settings-section" disabled={isSubmitting}>
          <legend className="sr-only">{title}</legend>
          {required && <p className="muted">{t('required')}</p>}
          <div className="form-grid">{children}</div>
          {errors.root && (
            <p className="alert danger" role="alert">
              {t((errors.root.type as MessageKey | undefined) ?? 'error')}
            </p>
          )}
          <div className="form-actions">
            <Button type="button" variant="secondary" onClick={() => void navigate(back)}>
              {t('cancel')}
            </Button>
            <Button type="submit" loading={isSubmitting}>
              <Icon name="clipboard-tick" size={16} /> {submitLabel ?? t('save')}
            </Button>
          </div>
        </fieldset>
      </form>
      {isDirty && <UnsavedChanges hasChanges={() => !saved.current} />}
    </>
  );
}
