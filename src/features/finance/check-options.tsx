import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import { Editor, useFieldError } from '../../shared/editor';
import { ApiError } from '../../shared/http';
import { Icon } from '../../shared/icon';
import { useLocale } from '../../shared/preferences';
import { ErrorState, Field, Loading, PageHeader } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { catalogKey, catalogQuery, checkOptionsApi, checksQuery } from './api';
import { checkCatalogs, recordId, routeId, type CheckCatalog, type CheckOption } from './model';
import { Registry } from './registry';
import { checkDirections, checkOptionsPath } from './routes';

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
  const { t } = useLocale();
  const { can } = useWorkspaceAccess();
  const navigate = useNavigate();
  const options = useQuery(catalogQuery(catalog));
  const canWrite = can('finance.check.write');
  const checks = useQuery({ ...checksQuery(), enabled: canWrite });
  const field = catalog === 'types' ? 'type' : 'status';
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
        columns={[t('optionName'), t('checkDirection')]}
        rows={(options.data ?? []).map((option) => ({
          id: option.id,
          name: option.name,
          search: [option.name, t(option.type)].join(' '),
          cells: [<bdi>{option.name}</bdi>, t(option.type)],
          preventDelete: !checks.data || checks.data.some((check) => check[field] === option.id),
        }))}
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
  const options = useQuery({ ...catalogQuery(catalog), enabled: id !== undefined });
  if (id === undefined) return <OptionEditor catalog={catalog} />;
  if (options.isPending) return <Loading />;
  if (options.isError)
    return <ErrorState error={options.error} retry={() => void options.refetch()} />;
  const option = options.data.find((item) => item.id === id);
  if (!option) return <ErrorState error={new ApiError('notFound', 404)} />;
  return <OptionEditor catalog={catalog} option={option} />;
}

function OptionEditor({ catalog, option }: { catalog: CheckCatalog; option?: CheckOption }) {
  const { t } = useLocale();
  const fieldError = useFieldError();
  const client = useQueryClient();
  const config = labels[catalog];
  const form = useForm({
    resolver: zodResolver(
      z.object({
        name: z.string().trim().min(1, 'requiredValue').max(config.max, 'tooLong'),
        type: z.enum(checkDirections),
      }),
    ),
    defaultValues: { name: option?.name ?? '', type: option?.type ?? 'received' },
  });
  const {
    register,
    formState: { errors },
  } = form;
  return (
    <Editor
      title={t(option ? config.edit : config.add)}
      description={t(option ? 'renameCheckOptionIntro' : 'createCheckOptionIntro')}
      back={checkOptionsPath}
      save={async (values) => {
        await checkOptionsApi.save(
          catalog,
          { ...values, type: option?.type ?? values.type },
          option?.id,
        );
        void client.invalidateQueries({ queryKey: catalogKey(catalog) });
      }}
      form={form}
    >
      <Field label={t('optionName')} required error={fieldError(errors.name)}>
        {(props) => (
          <input {...props} {...register('name')} dir="auto" maxLength={config.max} required />
        )}
      </Field>
      {option ? (
        <p className="muted">{t(option.type)}</p>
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
