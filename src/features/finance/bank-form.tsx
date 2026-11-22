import { useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router';
import { useLocale } from '../../shared/preferences';
import { ErrorState, Field, Loading } from '../../shared/ui';
import { ApiError } from '../../shared/http';
import { demoMode } from '../../shared/account-api';
import { bankKey, bankQuery, banksApi, organizationsQuery } from './api';
import { Editor, useFieldError } from '../../shared/editor';
import { bankInput, recordId, routeId, type Bank, type BankFormValues } from './model';
import { banksPath } from './routes';

export function Component() {
  const { id } = useParams();
  const parsed = recordId.safeParse(routeId(id));
  if (id !== undefined && !parsed.success)
    return <ErrorState error={new ApiError('notFound', 404)} />;
  return <BankFormRoute key={id ?? 'new'} id={parsed.data} />;
}

function BankFormRoute({ id }: { id?: number }) {
  const { t, number } = useLocale();
  const organizations = useQuery(organizationsQuery());
  const bank = useQuery({ ...bankQuery(id ?? 0), enabled: id !== undefined });
  if (organizations.isPending || (id !== undefined && bank.isPending)) return <Loading />;
  const error = organizations.error ?? bank.error;
  if (error) {
    return (
      <>
        <Link className="back-link" to={banksPath}>
          {t('bankAccounts')}
        </Link>
        <ErrorState
          error={error}
          retry={() => {
            if (organizations.isError) void organizations.refetch();
            if (bank.isError) void bank.refetch();
          }}
        />
      </>
    );
  }
  const options = (organizations.data ?? []).map(({ id, name }) => ({
    id,
    name: demoMode ? t('company') : name,
  }));
  if (bank.data && !options.some(({ id }) => id === bank.data?.organization)) {
    options.push({ id: bank.data.organization, name: number(bank.data.organization) });
  }
  if (options.length === 0) {
    return (
      <div className="panel state">
        <h2>{t('noOrganizations')}</h2>
        <Link to={banksPath}>{t('bankAccounts')}</Link>
      </div>
    );
  }
  return <BankEditor bank={bank.data} organizations={options} />;
}

function BankEditor({
  bank,
  organizations,
}: {
  bank?: Bank;
  organizations: { id: number; name: string }[];
}) {
  const { t } = useLocale();
  const fieldError = useFieldError();
  const client = useQueryClient();
  const form = useForm<BankFormValues>({
    resolver: zodResolver(bankInput),
    defaultValues: {
      name: bank?.name ?? '',
      account_number: bank?.account_number ?? '',
      organization: String(
        bank?.organization ?? (organizations.length === 1 ? organizations[0].id : ''),
      ),
    },
  });
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <Editor
      title={t(bank ? 'editBank' : 'addBank')}
      description={t('bankFormIntro')}
      back={banksPath}
      form={form}
      save={async (values) => {
        const saved = await banksApi.save(
          { ...values, organization: Number(values.organization) },
          bank?.id,
        );
        client.setQueryData([...bankKey, saved.id], saved);
        void client.invalidateQueries({ queryKey: bankKey });
      }}
    >
      <Field label={t('bankName')} required error={fieldError(errors.name)}>
        {(props) => <input {...props} {...register('name')} dir="auto" required maxLength={255} />}
      </Field>
      <Field label={t('accountNumber')} required error={fieldError(errors.account_number)}>
        {(props) => (
          <input
            {...props}
            {...register('account_number')}
            dir="ltr"
            spellCheck={false}
            required
            maxLength={50}
          />
        )}
      </Field>
      <Field label={t('organization')} required error={fieldError(errors.organization)}>
        {(props) => (
          <select {...props} {...register('organization')} required>
            <option value="">{t('select')}</option>
            {organizations.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </Field>
    </Editor>
  );
}
