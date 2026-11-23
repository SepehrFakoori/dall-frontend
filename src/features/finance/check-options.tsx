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
import { ErrorState, Field, Loading, PageHeader, Tag } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { tenantsQuery } from '../organization/api';
import { catalogItemQuery, catalogKey, catalogPageQuery, checkOptionsApi } from './api';
import {
  checkCatalogs,
  tenantValue,
  recordId,
  routeId,
  type CheckCatalog,
  type CheckOption,
} from './model';
import { Registry, useRegistryPage } from './registry';
import { checkDirections, checkOptionsPath, checksPath, isCheckDirection } from './routes';

const labels = {
  types: { title: 'checkTypes', add: 'addCheckType', edit: 'editCheckType', max: 100 },
  statuses: { title: 'checkStatuses', add: 'addCheckStatus', edit: 'editCheckStatus', max: 255 },
} as const;

export function Component() {
  const { t } = useLocale();
  return (
    <>
      <PageHeader title={t('checkOptions')} description={t('checkOptionsIntro')} />
      <div className="settings-stack">
        {checkCatalogs.map((catalog) => (
          <Catalog key={catalog} catalog={catalog} />
        ))}
      </div>
    </>
  );
}

function Catalog({ catalog }: { catalog: CheckCatalog }) {
  const { t, number } = useLocale();
  const { can } = useWorkspaceAccess();
  const navigate = useNavigate();
  const view = useRegistryPage();
  const options = useQuery(catalogPageQuery(catalog, view.requestPage));
  const tenants = useQuery(tenantsQuery());
  const names = new Map(tenants.data?.map(({ id, name }) => [id, name]));
  const canWrite = can('finance.check.write');
  const title = t(labels[catalog].title);
  const path = `${checkOptionsPath}/${catalog}`;
  return (
    <section className="check-options-section">
      <header>
        <h2>{title}</h2>
        {canWrite && (
          <Link className="button secondary" to={path + '/new'}>
            <Icon name="add" size={16} /> {t(labels[catalog].add)}
          </Link>
        )}
      </header>
      <Registry
        title={title}
        icon="clipboard-tick"
        columns={[t('optionName'), t('checkDirection'), t('tenant')]}
        view={view}
        result={options.data}
        rows={(options.data?.results ?? []).map((option) => {
          const tenant = demoMode
            ? t('company')
            : (names.get(option.tenant) ?? number(option.tenant));
          return {
            id: option.id,
            name: option.name,
            search: [option.name, t(option.type), tenant].join(' '),
            cells: [
              <Tag tone={catalog === 'types' ? 'accent' : 'neutral'}>{option.name}</Tag>,
              t(option.type),
              <bdi>{tenant}</bdi>,
            ],
          };
        })}
        pending={options.isPending}
        error={options.error}
        retry={() => void options.refetch()}
        queryKey={catalogKey(catalog)}
        canWrite={canWrite}
        onEdit={(id) => void navigate(`${path}/${id}/edit`)}
        remove={(id) => checkOptionsApi.remove(catalog, id)}
      />
    </section>
  );
}

export function EditOption() {
  const { catalog, id } = useParams();
  const selectedCatalog = checkCatalogs.find((value) => value === catalog);
  const parsed = recordId.safeParse(routeId(id));
  if (!selectedCatalog || (id !== undefined && !parsed.success))
    return <ErrorState error={new ApiError('notFound', 404)} />;
  return (
    <OptionData key={`${catalog}-${id ?? 'new'}`} catalog={selectedCatalog} id={parsed.data} />
  );
}

function OptionData({ catalog, id }: { catalog: CheckCatalog; id?: number }) {
  const { t } = useLocale();
  const query = useQuery({ ...catalogItemQuery(catalog, id ?? 0), enabled: id !== undefined });
  const tenants = useQuery(tenantsQuery());
  if ((id === undefined && tenants.isPending) || (id !== undefined && query.isPending))
    return <Loading />;
  if (id !== undefined && query.isError)
    return <ErrorState error={query.error} retry={() => void query.refetch()} />;
  if (id === undefined && tenants.isError)
    return <ErrorState error={tenants.error} retry={() => void tenants.refetch()} />;
  const option = query.data;
  if (id !== undefined && !option) return <ErrorState error={new ApiError('notFound', 404)} />;
  const tenantOptions = (tenants.data ?? []).map(({ id, name }) => ({
    id,
    name: demoMode ? t('company') : name,
  }));
  if (id === undefined && !tenantOptions.length)
    return (
      <div className="panel state">
        <h2>{t('noTenants')}</h2>
        <Link to={checkOptionsPath}>{t('checkOptions')}</Link>
      </div>
    );
  return <OptionEditor catalog={catalog} option={option} tenants={tenantOptions} />;
}

function OptionEditor({
  catalog,
  option,
  tenants,
}: {
  catalog: CheckCatalog;
  option?: CheckOption;
  tenants: { id: number; name: string }[];
}) {
  const { t, number } = useLocale();
  const [params] = useSearchParams();
  const fieldError = useFieldError();
  const client = useQueryClient();
  const config = labels[catalog];
  const direction = params.get('direction');
  const setupDirection = !option && isCheckDirection(direction) ? direction : undefined;
  const checkId = recordId.safeParse(routeId(params.get('checkId') ?? undefined)).data;
  const suggestedTenant = tenants.find(({ id }) => String(id) === params.get('tenant'));
  const initialTenant =
    option?.tenant ?? suggestedTenant?.id ?? (tenants.length === 1 ? tenants[0].id : '');
  const fixedDirection = option?.type ?? setupDirection;
  const back = setupDirection
    ? `${checksPath(setupDirection)}/${checkId === undefined ? 'new' : `${checkId}/edit`}`
    : checkOptionsPath;
  const form = useForm({
    resolver: zodResolver(
      z.object({
        name: z.string().trim().min(1, 'requiredValue').max(config.max, 'tooLong'),
        type: z.enum(checkDirections),
        tenant: tenantValue,
      }),
    ),
    defaultValues: {
      name: option?.name ?? '',
      type: fixedDirection ?? 'received',
      tenant: String(initialTenant),
    },
  });
  const {
    register,
    formState: { errors },
  } = form;
  return (
    <Editor
      title={t(option ? config.edit : config.add)}
      description={t(option ? 'renameCheckOptionIntro' : 'createCheckOptionIntro')}
      back={back}
      save={async (values) => {
        const saved = await checkOptionsApi.save(
          catalog,
          {
            ...values,
            type: fixedDirection ?? values.type,
            tenant: Number(values.tenant),
          },
          option?.id,
        );
        await client.cancelQueries({ queryKey: catalogKey(catalog) });
        client.setQueryData(catalogItemQuery(catalog, saved.id).queryKey, saved);
        client.setQueryData<Page<CheckOption>>(catalogPageQuery(catalog, null).queryKey, (page) => {
          if (!page) return page;
          const results = [...page.results.filter(({ id }) => id !== saved.id), saved];
          return { ...page, count: results.length, results };
        });
        await client.invalidateQueries({ queryKey: catalogKey(catalog) });
      }}
      form={form}
    >
      <Field label={t('optionName')} required error={fieldError(errors.name)}>
        {(props) => (
          <input {...props} {...register('name')} dir="auto" maxLength={config.max} required />
        )}
      </Field>
      <Field label={t('tenant')} required={!option} error={fieldError(errors.tenant)}>
        {(props) =>
          option ? (
            <input
              {...props}
              readOnly
              value={tenants.find(({ id }) => id === option.tenant)?.name ?? number(option.tenant)}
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
      {fixedDirection ? (
        <p className="muted">{t(fixedDirection)}</p>
      ) : (
        <Field label={t('checkDirection')} required error={fieldError(errors.type)}>
          {(props) => (
            <select {...props} {...register('type')} required>
              {checkDirections.map((direction) => (
                <option key={direction} value={direction}>
                  {t(direction)}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
    </Editor>
  );
}
