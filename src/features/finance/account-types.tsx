import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { z } from 'zod';
import { demoMode } from '../../shared/account-api';
import { Editor, useFieldError } from '../../shared/editor';
import { ApiError } from '../../shared/http';
import { Icon } from '../../shared/icon';
import type { Page } from '../../shared/pagination';
import { useLocale } from '../../shared/preferences';
import { ErrorState, Field, Loading, PageHeader } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { tenantsQuery } from '../organization/api';
import { accountTypeQuery, accountTypesApi, accountTypesKey, accountTypesPageQuery } from './api';
import { tenantValue, recordId, routeId, type AccountType } from './model';
import { Registry, useRegistryPage } from './registry';
import { accountTypesPath, banksPath } from './routes';

const input = z.object({
  name: z.string().trim().min(1, 'requiredValue').max(100, 'tooLong'),
  tenant: tenantValue,
});

export function Component() {
  const { t, number } = useLocale();
  const { can } = useWorkspaceAccess();
  const canWrite = can('finance.bank.write');
  const navigate = useNavigate();
  const view = useRegistryPage();
  const types = useQuery(accountTypesPageQuery(view.requestPage));
  const tenants = useQuery(tenantsQuery());
  const names = new Map(tenants.data?.map(({ id, name }) => [id, name]));
  return (
    <>
      <Link className="back-link" to={banksPath}>
        {t('backToBanks')}
      </Link>
      <PageHeader
        title={t('accountTypes')}
        description={t('accountTypesIntro')}
        action={
          canWrite && (
            <Link className="button primary" to={accountTypesPath + '/new'}>
              <Icon name="add" size={18} /> {t('addAccountType')}
            </Link>
          )
        }
      />
      <Registry
        title={t('accountTypes')}
        icon="buildings"
        columns={[t('optionName'), t('tenant')]}
        view={view}
        result={types.data}
        rows={(types.data?.results ?? []).map((type) => {
          const tenant = demoMode ? t('company') : (names.get(type.tenant) ?? number(type.tenant));
          return {
            id: type.id,
            name: type.name,
            search: [type.name, tenant].join(' '),
            cells: [<bdi>{type.name}</bdi>, <bdi>{tenant}</bdi>],
          };
        })}
        pending={types.isPending}
        error={types.error}
        retry={() => void types.refetch()}
        queryKey={accountTypesKey}
        canWrite={canWrite}
        onEdit={(id) => void navigate(`${accountTypesPath}/${id}/edit`)}
        remove={accountTypesApi.remove}
      />
    </>
  );
}

export function EditAccountType() {
  const { id } = useParams();
  const parsed = recordId.safeParse(routeId(id));
  if (id !== undefined && !parsed.success)
    return <ErrorState error={new ApiError('notFound', 404)} />;
  return <AccountTypeData key={id ?? 'new'} id={parsed.data} />;
}

function AccountTypeData({ id }: { id?: number }) {
  const { t } = useLocale();
  const tenants = useQuery(tenantsQuery());
  const query = useQuery({ ...accountTypeQuery(id ?? 0), enabled: id !== undefined });
  if ((id === undefined && tenants.isPending) || (id !== undefined && query.isPending))
    return <Loading />;
  if (id === undefined && tenants.isError)
    return <ErrorState error={tenants.error} retry={() => void tenants.refetch()} />;
  if (id !== undefined && query.isError)
    return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  const type = query.data;
  if (id !== undefined && !type) return <ErrorState error={new ApiError('notFound', 404)} />;
  const options = (tenants.data ?? []).map(({ id, name }) => ({
    id,
    name: demoMode ? t('company') : name,
  }));
  if (!type && !options.length)
    return (
      <div className="panel state">
        <h2>{t('noTenants')}</h2>
        <Link to={accountTypesPath}>{t('accountTypes')}</Link>
      </div>
    );
  return <AccountTypeEditor type={type} tenants={options} />;
}

function AccountTypeEditor({
  type,
  tenants,
}: {
  type?: AccountType;
  tenants: { id: number; name: string }[];
}) {
  const { t, number } = useLocale();
  const [params] = useSearchParams();
  const fieldError = useFieldError();
  const client = useQueryClient();
  const suggestedTenant = tenants.find(({ id }) => String(id) === params.get('tenant'));
  const bankId = recordId.safeParse(routeId(params.get('bankId') ?? undefined)).data;
  const bankRoute = `${banksPath}/${bankId === undefined ? 'new' : `${bankId}/edit`}`;
  const bankParams = new URLSearchParams();
  if (suggestedTenant) bankParams.set('tenant', String(suggestedTenant.id));
  const back =
    !type && params.get('fromBankForm') === '1'
      ? `${bankRoute}${bankParams.size ? `?${bankParams}` : ''}`
      : accountTypesPath;
  const form = useForm({
    resolver: zodResolver(input),
    defaultValues: {
      name: type?.name ?? '',
      tenant: String(
        type?.tenant ?? suggestedTenant?.id ?? (tenants.length === 1 ? tenants[0].id : ''),
      ),
    },
  });
  const {
    register,
    formState: { errors },
  } = form;
  return (
    <Editor
      title={t(type ? 'editAccountType' : 'addAccountType')}
      description={t('accountTypeIntro')}
      back={back}
      form={form}
      save={async (values) => {
        const saved = await accountTypesApi.save(
          { ...values, tenant: Number(values.tenant) },
          type?.id,
        );
        await client.cancelQueries({ queryKey: accountTypesKey });
        client.setQueryData(accountTypeQuery(saved.id).queryKey, saved);
        client.setQueryData<Page<AccountType>>(accountTypesPageQuery(null).queryKey, (page) => {
          if (!page) return page;
          const results = [...page.results.filter(({ id }) => id !== saved.id), saved];
          return { ...page, count: results.length, results };
        });
        await client.invalidateQueries({ queryKey: accountTypesKey });
      }}
    >
      <Field label={t('optionName')} required error={fieldError(errors.name)}>
        {(props) => <input {...props} {...register('name')} dir="auto" maxLength={100} required />}
      </Field>
      <Field label={t('tenant')} required={!type} error={fieldError(errors.tenant)}>
        {(props) =>
          type ? (
            <input
              {...props}
              readOnly
              value={tenants.find(({ id }) => id === type.tenant)?.name ?? number(type.tenant)}
            />
          ) : (
            <select {...props} {...register('tenant')} required>
              <option value="">{t('select')}</option>
              {tenants.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )
        }
      </Field>
    </Editor>
  );
}
