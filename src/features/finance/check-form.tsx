import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router';
import { z } from 'zod';
import { amountInUnit, parseAmountInRials } from '../../shared/amount';
import { useAmounts } from '../../shared/amount-preference';
import { dateInputValue, toApiDate } from '../../shared/date-time';
import { latinDigits } from '../../shared/digits';
import { Editor, useFieldError } from '../../shared/editor';
import { ApiError } from '../../shared/http';
import { useLocale } from '../../shared/preferences';
import { ErrorState, Field, Loading, PageHeader } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { catalogQuery, checkKey, checkQuery, checksApi } from './api';
import { checkAmountSchema, recordId, routeId, type Check, type CheckOption } from './model';
import { checkOptionsPath, checksPath, isCheckDirection, type CheckDirection } from './routes';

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
  if (details && check.data)
    return (
      <CheckDetails
        check={check.data}
        direction={direction}
        type={checkType?.name}
        status={statuses.data?.find((option) => option.id === check.data?.status)?.name}
      />
    );
  if (!availableTypes.length || !availableStatuses.length)
    return (
      <div className="panel state">
        <h2>{t('checkOptions')}</h2>
        <p>{t('missingCheckOptions')}</p>
        <Link className="button primary" to={checkOptionsPath}>
          {t('checkOptions')}
        </Link>
        <Link to={back}>{t('backToChecks')}</Link>
      </div>
    );
  return (
    <CheckEditor
      check={check.data}
      direction={direction}
      types={availableTypes}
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
  type?: string;
  status?: string;
}) {
  const { t, date } = useLocale();
  const { can } = useWorkspaceAccess();
  const { formatAmount } = useAmounts();
  const back = checksPath(direction);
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
              <bdi>{type}</bdi>
            </dd>
          </div>
          <div>
            <dt>{t('drawer')}</dt>
            <dd>
              <bdi>{check.drawer || '—'}</bdi>
            </dd>
          </div>
          <div>
            <dt>{t('payee')}</dt>
            <dd>
              <bdi>{check.payee || '—'}</bdi>
            </dd>
          </div>
          <div>
            <dt>{t('status')}</dt>
            <dd>
              <bdi>{status ?? t('unknownCheckOption', { id: check.status })}</bdi>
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

type FormFields = {
  purpose: string;
  sayad_id: string;
  amount: string;
  due_date: string;
  drawer: string;
  payee: string;
  type: string;
  status: string;
  description: string;
};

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
    preferences: { calendar, numbering },
  } = useLocale();
  const { unit } = useAmounts();
  const fieldError = useFieldError();
  const client = useQueryClient();
  const title = check ? 'editCheck' : direction === 'received' ? 'addReceived' : 'addIssued';
  const persianCalendar = calendar === 'persian';
  const dateExample = dateInputValue('2026-03-21', calendar, numbering);
  const selectOption = (options: CheckOption[]) =>
    z
      .string()
      .refine((value) => options.some(({ id }) => String(id) === value), 'chooseCheckOption');
  const schema = z.object({
    purpose: z.string().trim().min(1, 'requiredValue').max(255, 'tooLong'),
    sayad_id: z.string().trim().min(1, 'requiredValue').max(100, 'tooLong').transform(latinDigits),
    drawer: z.string().trim().max(255, 'tooLong'),
    payee: z.string().trim().max(255, 'tooLong'),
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
  });
  const form = useForm<FormFields>({
    resolver: zodResolver(schema),
    defaultValues: {
      purpose: check?.purpose ?? '',
      sayad_id: check?.sayad_id ?? '',
      amount: check ? amountInUnit(check.amount, unit) : '',
      due_date: check ? dateInputValue(check.due_date, calendar, numbering) : '',
      drawer: check?.drawer ?? '',
      payee: check?.payee ?? '',
      description: check?.description ?? '',
      type: String(check?.type ?? (types.length === 1 ? types[0].id : '')),
      status: String(check?.status ?? (statuses.length === 1 ? statuses[0].id : '')),
    },
  });
  const {
    register,
    formState: { errors },
  } = form;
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
            drawer: drawer || null,
            payee: payee || null,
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
          <input {...props} {...register('amount')} dir="ltr" inputMode="decimal" required />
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
      {(['drawer', 'payee'] as const).map((party) => (
        <Field key={party} label={t(party)} error={fieldError(errors[party])}>
          {(props) => <input {...props} {...register(party)} dir="auto" maxLength={255} />}
        </Field>
      ))}
      {(
        [
          { key: 'type', label: 'checkType', options: types },
          { key: 'status', label: 'status', options: statuses },
        ] as const
      ).map(({ key, label, options }) => (
        <Field key={key} label={t(label)} required error={fieldError(errors[key])}>
          {(props) => (
            <select {...props} {...register(key)} required>
              <option value="">{t('select')}</option>
              {options.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </Field>
      ))}
      <div className="span-all">
        <Field label={t('description')} error={fieldError(errors.description)}>
          {(props) => <textarea {...props} {...register('description')} dir="auto" rows={3} />}
        </Field>
      </div>
    </Editor>
  );
}
