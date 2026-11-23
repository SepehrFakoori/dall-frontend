import { useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, useParams, useSearchParams } from 'react-router';
import { useLocale } from '../../shared/preferences';
import { ErrorState, Field, Loading } from '../../shared/ui';
import { ApiError } from '../../shared/http';
import { demoMode } from '../../shared/account-api';
import { tenantsQuery } from '../organization/api';
import { accountTypesQuery, bankKey, bankQuery, banksApi } from './api';
import { Editor, useFieldError } from '../../shared/editor';
import {
  bankInput,
  recordId,
  routeId,
  type AccountType,
  type Bank,
  type BankFormValues,
} from './model';
import { accountTypesPath, banksPath } from './routes';

export function Component() {
  const { id } = useParams();
  const parsed = recordId.safeParse(routeId(id));
  if (id !== undefined && !parsed.success)
    return <ErrorState error={new ApiError('notFound', 404)} />;
  return <BankFormRoute key={id ?? 'new'} id={parsed.data} />;
}

function BankFormRoute({ id }: { id?: number }) {
  const { t, number } = useLocale();
  const tenants = useQuery(tenantsQuery());
  const accountTypes = useQuery(accountTypesQuery());
  const bank = useQuery({ ...bankQuery(id ?? 0), enabled: id !== undefined });
  if (tenants.isPending || accountTypes.isPending || (id !== undefined && bank.isPending))
    return <Loading />;
  const error = tenants.error ?? accountTypes.error ?? bank.error;
  if (error) {
    return (
      <>
        <Link className="back-link" to={banksPath}>
          {t('bankAccounts')}
        </Link>
        <ErrorState
          error={error}
          retry={() => {
            if (tenants.isError) void tenants.refetch();
            if (accountTypes.isError) void accountTypes.refetch();
            if (bank.isError) void bank.refetch();
          }}
        />
      </>
    );
  }
  const options = (tenants.data ?? []).map(({ id, name }) => ({
    id,
    name: demoMode ? t('company') : name,
  }));
  if (bank.data && !options.some(({ id }) => id === bank.data?.tenant)) {
    options.push({ id: bank.data.tenant, name: number(bank.data.tenant) });
  }
  if (options.length === 0) {
    return (
      <div className="panel state">
        <h2>{t('noTenants')}</h2>
        <Link to={banksPath}>{t('bankAccounts')}</Link>
      </div>
    );
  }
  return <BankEditor bank={bank.data} tenants={options} accountTypes={accountTypes.data ?? []} />;
}

function BankEditor({
  bank,
  tenants,
  accountTypes,
}: {
  bank?: Bank;
  tenants: { id: number; name: string }[];
  accountTypes: AccountType[];
}) {
  const { t } = useLocale();
  const [params] = useSearchParams();
  const fieldError = useFieldError();
  const client = useQueryClient();
  const suggestedTenant = tenants.find(({ id }) => String(id) === params.get('tenant'));
  const initialTenant = String(
    suggestedTenant?.id ?? bank?.tenant ?? (tenants.length === 1 ? tenants[0].id : ''),
  );
  const typesFor = (tenant: string) =>
    accountTypes.filter((type) => String(type.tenant) === tenant);
  const initialTypes = typesFor(initialTenant);
  const initialType =
    initialTypes.find(({ id }) => id === bank?.account_type)?.id ??
    (initialTypes.length === 1 ? initialTypes[0].id : '');
  const form = useForm<BankFormValues>({
    resolver: zodResolver(
      bankInput.refine(
        ({ tenant, account_type }) =>
          typesFor(tenant).some(({ id }) => String(id) === account_type),
        {
          path: ['account_type'],
          error: 'chooseAccountType',
        },
      ),
    ),
    defaultValues: {
      bank_name: bank?.bank_name ?? '',
      branch_name: bank?.branch_name ?? '',
      account_number: bank?.account_number ?? '',
      iban: bank?.iban ?? '',
      tenant: initialTenant,
      account_type: String(initialType),
    },
  });
  const {
    register,
    control,
    setValue,
    formState: { errors },
  } = form;
  const tenant = useWatch({ control, name: 'tenant' });
  const availableTypes = typesFor(tenant);
  const setupParams = new URLSearchParams({ tenant, fromBankForm: '1' });
  if (bank) setupParams.set('bankId', String(bank.id));

  return (
    <Editor
      title={t(bank ? 'editBank' : 'addBank')}
      description={t('bankFormIntro')}
      back={banksPath}
      form={form}
      save={async (values) => {
        const saved = await banksApi.save(
          {
            ...values,
            tenant: Number(values.tenant),
            account_type: Number(values.account_type),
          },
          bank?.id,
        );
        client.setQueryData([...bankKey, saved.id], saved);
        void client.invalidateQueries({ queryKey: bankKey });
      }}
    >
      <Field label={t('bankName')} required error={fieldError(errors.bank_name)}>
        {(props) => (
          <input {...props} {...register('bank_name')} dir="auto" required maxLength={255} />
        )}
      </Field>
      <Field label={t('branchName')} error={fieldError(errors.branch_name)}>
        {(props) => <input {...props} {...register('branch_name')} dir="auto" maxLength={100} />}
      </Field>
      <Field label={t('accountNumber')} required error={fieldError(errors.account_number)}>
        {(props) => (
          <input
            {...props}
            {...register('account_number')}
            dir="ltr"
            spellCheck={false}
            required
            maxLength={20}
          />
        )}
      </Field>
      <Field label={t('iban')} required error={fieldError(errors.iban)}>
        {(props) => (
          <input
            {...props}
            {...register('iban')}
            dir="ltr"
            spellCheck={false}
            required
            maxLength={24}
          />
        )}
      </Field>
      <Field label={t('tenant')} required error={fieldError(errors.tenant)}>
        {(props) => (
          <select
            {...props}
            {...register('tenant', {
              onChange: (event) => {
                const nextTypes = typesFor(event.target.value);
                setValue('account_type', nextTypes.length === 1 ? String(nextTypes[0].id) : '', {
                  shouldDirty: true,
                  shouldValidate: Boolean(errors.account_type),
                });
              },
            })}
            required
          >
            <option value="">{t('select')}</option>
            {tenants.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div>
        <Field label={t('accountType')} required error={fieldError(errors.account_type)}>
          {(props) => (
            <Controller
              control={control}
              name="account_type"
              render={({ field }) => (
                <select {...props} {...field} disabled={!tenant || !availableTypes.length} required>
                  <option value="">{t('select')}</option>
                  {availableTypes.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
            />
          )}
        </Field>
        {tenant && !availableTypes.length && (
          <Link to={`${accountTypesPath}/new?${setupParams}`}>{t('addAccountType')}</Link>
        )}
      </div>
    </Editor>
  );
}
