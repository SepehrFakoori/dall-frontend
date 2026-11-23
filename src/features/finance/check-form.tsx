import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, useParams } from 'react-router';
import { z } from 'zod';
import { amountInUnit, parseAmountInRials } from '../../shared/amount';
import { useAmounts } from '../../shared/amount-preference';
import { dateInputValue, toApiDate } from '../../shared/date-time';
import { latinDigits } from '../../shared/digits';
import { Editor, useFieldError } from '../../shared/editor';
import { ApiError } from '../../shared/http';
import { useLocale } from '../../shared/preferences';
import { ErrorState, Field, Loading, PageHeader, Tag } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { tenantsQuery } from '../organization/api';
import { catalogQuery, checkKey, checkQuery, checksApi } from './api';
import { checkAmountSchema, recordId, routeId, type Check, type CheckOption } from './model';
import {
  checkOptionsPath,
  checkParty,
  checksPath,
  isCheckDirection,
  type CheckDirection,
} from './routes';

export function Component() {
  return <CheckRoute />;
}

export function Details() {
  return <CheckRoute details />;
}

function CheckRoute({ details = false }: { details?: boolean }) {
  const { direction, id } = useParams();
  const recordIdResult = recordId.safeParse(routeId(id));
  if (!isCheckDirection(direction) || (id !== undefined && !recordIdResult.success)) {
    return <ErrorState error={new ApiError('notFound', 404)} />;
  }
  return (
    <CheckData
      key={`${direction}-${id ?? 'new'}`}
      direction={direction}
      id={recordIdResult.data}
      details={details}
    />
  );
}

function CheckData({
  direction,
  id,
  details,
}: {
  direction: CheckDirection;
  id?: number;
  details: boolean;
}) {
  const { t } = useLocale();
  const check = useQuery({ ...checkQuery(id ?? 0), enabled: id !== undefined });
  const types = useQuery(catalogQuery('types'));
  const statuses = useQuery(catalogQuery('statuses'));
  if (types.isPending || statuses.isPending || (id !== undefined && check.isPending))
    return <Loading />;
  const error = check.error ?? types.error ?? statuses.error;
  const back = checksPath(direction);
  if (error)
    return (
      <>
        <Link to={back} className="back-link">
          {t('backToChecks')}
        </Link>
        <ErrorState
          error={error}
          retry={() => {
            if (check.isError) void check.refetch();
            if (types.isError) void types.refetch();
            if (statuses.isError) void statuses.refetch();
          }}
        />
      </>
    );
  const availableTypes = (types.data ?? []).filter((option) => option.type === direction);
  const availableStatuses = (statuses.data ?? []).filter((option) => option.type === direction);
  const checkType = availableTypes.find((option) => option.id === check.data?.type);
  if (check.data && !checkType) return <ErrorState error={new ApiError('notFound', 404)} />;
  if (details && check.data && checkType)
    return (
      <CheckDetails
        check={check.data}
        direction={direction}
        type={checkType.name}
        status={statuses.data?.find((option) => option.id === check.data?.status)?.name}
      />
    );
  const editorTypes = checkType
    ? availableTypes.filter((option) => option.tenant === checkType.tenant)
    : availableTypes;
  const statusTenants = new Set(availableStatuses.map((option) => option.tenant));
  const readyTypes = editorTypes.filter((option) => statusTenants.has(option.tenant));
  if (!readyTypes.length) {
    const setupPath = (catalog: 'types' | 'statuses', counterparts: CheckOption[]) => {
      const params = new URLSearchParams({ direction });
      if (id !== undefined) params.set('checkId', String(id));
      const tenants = new Set(counterparts.map((option) => option.tenant));
      const tenant = checkType?.tenant ?? (tenants.size === 1 ? counterparts[0].tenant : undefined);
      if (tenant !== undefined) params.set('tenant', String(tenant));
      return `${checkOptionsPath}/${catalog}/new?${params}`;
    };
    return (
      <>
        <PageHeader
          title={t(
            check.data ? 'editCheck' : direction === 'received' ? 'addReceived' : 'addIssued',
          )}
          description={t('missingCheckOptions')}
        />
        <div className="panel state">
          <h2>{t('checkOptions')}</h2>
          <div className="button-group">
            {!checkType && (!availableTypes.length || availableStatuses.length > 0) && (
              <Link className="button primary" to={setupPath('types', availableStatuses)}>
                {t('addCheckType')}
              </Link>
            )}
            {(editorTypes.length > 0 || !availableStatuses.length) && (
              <Link className="button primary" to={setupPath('statuses', editorTypes)}>
                {t('addCheckStatus')}
              </Link>
            )}
          </div>
          <Link to={back}>{t('backToChecks')}</Link>
        </div>
      </>
    );
  }
  return (
    <CheckEditor
      check={check.data}
      direction={direction}
      types={readyTypes}
      statuses={availableStatuses}
    />
  );
}

function CheckDetails({
  check,
  direction,
  type,
  status,
}: {
  check: Check;
  direction: CheckDirection;
  type: string;
  status?: string;
}) {
  const { t, date } = useLocale();
  const { can } = useWorkspaceAccess();
  const { formatAmount } = useAmounts();
  const back = checksPath(direction);
  const party = checkParty(direction);
  return (
    <>
      <Link to={back} className="back-link">
        {t('backToChecks')}
      </Link>
      <PageHeader
        title={t('checkDetails')}
        description={check.sayad_id}
        action={
          can('finance.check.write') && (
            <Link className="button primary" to={`${back}/${check.id}/edit`}>
              {t('editCheck')}
            </Link>
          )
        }
      />
      <div className="panel settings-section workspace-form">
        <dl className="form-grid check-details">
          <div>
            <dt>{t('purpose')}</dt>
            <dd>
              <bdi>{check.purpose || '—'}</bdi>
            </dd>
          </div>
          <div>
            <dt>{t('amount')}</dt>
            <dd>
              <bdi>{formatAmount(check.amount)}</bdi>
            </dd>
          </div>
          <div>
            <dt>{t('dueDate')}</dt>
            <dd>
              <time dateTime={check.due_date}>{date(check.due_date)}</time>
            </dd>
          </div>
          <div>
            <dt>{t('checkType')}</dt>
            <dd>
              <Tag tone="accent">{type}</Tag>
            </dd>
          </div>
          <div>
            <dt>{t(party)}</dt>
            <dd>
              <bdi>{check[party] || '—'}</bdi>
            </dd>
          </div>
          <div>
            <dt>{t('status')}</dt>
            <dd>
              <Tag>{status ?? t('unknownCheckOption', { id: check.status })}</Tag>
            </dd>
          </div>
          <div className="span-all">
            <dt>{t('description')}</dt>
            <dd dir="auto">{check.description || '—'}</dd>
          </div>
        </dl>
      </div>
    </>
  );
}

function CheckEditor({
  check,
  direction,
  types,
  statuses,
}: {
  check?: Check;
  direction: CheckDirection;
  types: CheckOption[];
  statuses: CheckOption[];
}) {
  const {
    t,
    number,
    preferences: { calendar, numbering },
  } = useLocale();
  const { unit } = useAmounts();
  const fieldError = useFieldError();
  const client = useQueryClient();
  const title = check ? 'editCheck' : direction === 'received' ? 'addReceived' : 'addIssued';
  const party = checkParty(direction);
  const multipleTenants = new Set(types.map((option) => option.tenant)).size > 1;
  const tenants = useQuery({ ...tenantsQuery(), enabled: multipleTenants });
  const tenantNames = new Map(tenants.data?.map(({ id, name }) => [id, name]));
  const typeFor = (id: string) => types.find((option) => String(option.id) === id);
  const statusesFor = (id: string) => {
    const tenant = typeFor(id)?.tenant;
    return statuses.filter((status) => status.tenant === tenant);
  };
  const persianCalendar = calendar === 'persian';
  const dateExample = dateInputValue('2026-03-21', calendar, numbering);
  const selectOption = (options: CheckOption[]) =>
    z
      .string()
      .refine((value) => options.some(({ id }) => String(id) === value), 'chooseCheckOption');
  const schema = z
    .object({
      purpose: z.string().trim().min(1, 'requiredValue').max(255, 'tooLong'),
      sayad_id: z
        .string()
        .trim()
        .min(1, 'requiredValue')
        .max(100, 'tooLong')
        .transform(latinDigits),
      drawer: z.string().trim().max(255, 'tooLong').optional(),
      payee: z.string().trim().max(255, 'tooLong').optional(),
      description: z.string(),
      type: selectOption(types),
      status: selectOption(statuses),
      amount: z.string().transform((value, ctx) => {
        const amount = checkAmountSchema.safeParse(parseAmountInRials(value, unit));
        if (amount.success) return amount.data;
        ctx.addIssue({
          code: 'custom',
          message: unit === 'toman' ? 'invalidTomanAmount' : 'invalidRialAmount',
        });
        return z.NEVER;
      }),
      due_date: z.string().transform((value, ctx) => {
        const date = toApiDate(value, calendar);
        if (date !== null) return date;
        ctx.addIssue({ code: 'custom', message: 'invalidDate' });
        return z.NEVER;
      }),
    })
    .refine(({ type, status }) => statusesFor(type).some(({ id }) => String(id) === status), {
      path: ['status'],
      error: 'chooseCheckOption',
    });
  const initialType = String(check?.type ?? (types.length === 1 ? types[0].id : ''));
  const initialStatuses = statusesFor(initialType);
  const initialStatus =
    initialStatuses.find((status) => status.id === check?.status)?.id ??
    (initialStatuses.length === 1 ? initialStatuses[0].id : '');
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      purpose: check?.purpose ?? '',
      sayad_id: check?.sayad_id ?? '',
      amount: check ? amountInUnit(check.amount, unit) : '',
      due_date: check ? dateInputValue(check.due_date, calendar, numbering) : '',
      [party]: check?.[party] ?? '',
      description: check?.description ?? '',
      type: initialType,
      status: String(initialStatus),
    },
  });
  const {
    register,
    control,
    getValues,
    setValue,
    formState: { errors },
  } = form;
  const selectedType = useWatch({ control, name: 'type' });
  const availableStatuses = statusesFor(selectedType);
  return (
    <Editor
      title={t(title)}
      description={t('checkFormIntro')}
      back={checksPath(direction)}
      form={form}
      save={async ({ drawer, payee, type, status, ...values }) => {
        const saved = await checksApi.save(
          {
            ...values,
            ...(party === 'drawer' ? { drawer: drawer || null } : { payee: payee || null }),
            type: Number(type),
            status: Number(status),
          },
          check?.id,
        );
        client.setQueryData([...checkKey, saved.id], saved);
        void client.invalidateQueries({ queryKey: checkKey });
      }}
    >
      <Field label={t('sayadId')} required error={fieldError(errors.sayad_id)}>
        {(props) => (
          <input {...props} {...register('sayad_id')} dir="ltr" required maxLength={100} />
        )}
      </Field>
      <Field label={t('purpose')} required error={fieldError(errors.purpose)}>
        {(props) => (
          <input {...props} {...register('purpose')} dir="auto" required maxLength={255} />
        )}
      </Field>
      <Field
        label={t(unit === 'toman' ? 'tomanAmount' : 'rialAmount')}
        required
        error={fieldError(errors.amount)}
      >
        {(props) => (
          <input
            {...props}
            {...register('amount')}
            dir="ltr"
            inputMode={unit === 'toman' ? 'decimal' : 'numeric'}
            required
          />
        )}
      </Field>
      <Field
        label={t('dueDate')}
        required
        hint={persianCalendar ? t('persianDateHint', { example: dateExample }) : undefined}
        error={fieldError(errors.due_date)}
      >
        {(props) => (
          <input
            {...props}
            {...register('due_date')}
            type={persianCalendar ? 'text' : 'date'}
            dir="ltr"
            placeholder={persianCalendar ? dateExample : undefined}
            autoComplete="off"
            spellCheck={false}
            required
          />
        )}
      </Field>
      <Field label={t(party)} error={fieldError(errors[party])}>
        {(props) => <input {...props} {...register(party)} dir="auto" maxLength={255} />}
      </Field>
      <Field label={t('checkType')} required error={fieldError(errors.type)}>
        {(props) => (
          <select
            {...props}
            {...register('type', {
              onChange: (event) => {
                const nextStatuses = statusesFor(event.target.value);
                if (nextStatuses.some(({ id }) => String(id) === getValues('status'))) return;
                setValue('status', nextStatuses.length === 1 ? String(nextStatuses[0].id) : '', {
                  shouldDirty: true,
                  shouldValidate: Boolean(errors.status),
                });
              },
            })}
            required
          >
            <option value="">{t('select')}</option>
            {types.map(({ id, name, tenant }) => (
              <option key={id} value={id}>
                {multipleTenants ? `${name} (${tenantNames.get(tenant) ?? number(tenant)})` : name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label={t('status')} required error={fieldError(errors.status)}>
        {(props) => (
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <select {...props} {...field} disabled={!selectedType} required>
                <option value="">{t('select')}</option>
                {availableStatuses.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          />
        )}
      </Field>
      <div className="span-all">
        <Field label={t('description')} error={fieldError(errors.description)}>
          {(props) => <textarea {...props} {...register('description')} dir="auto" rows={3} />}
        </Field>
      </div>
    </Editor>
  );
}
