import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { useAmounts } from '../../shared/amount-preference';
import { ApiError } from '../../shared/http';
import { Icon } from '../../shared/icon';
import { useLocale } from '../../shared/preferences';
import { ErrorState, PageHeader, Tag } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { tenantsQuery } from '../organization/api';
import { catalogQuery, checkKey, checksApi, checksQuery } from './api';
import { CheckFilterForm } from './check-filters';
import type { CheckFilters, CheckOption } from './model';
import { Registry, useRegistryPage } from './registry';
import {
  checkOptionsPath,
  checkParty,
  checksPath,
  isCheckDirection,
  type CheckDirection,
} from './routes';

export function Component() {
  const { direction } = useParams();
  if (!isCheckDirection(direction)) return <ErrorState error={new ApiError('notFound', 404)} />;
  return <ChecksPage key={direction} direction={direction} />;
}

function ChecksPage({ direction }: { direction: CheckDirection }) {
  const { t, date, number } = useLocale();
  const { can } = useWorkspaceAccess();
  const { formatAmount } = useAmounts();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<CheckFilters>({});
  const view = useRegistryPage();
  const types = useQuery(catalogQuery('types'));
  const statuses = useQuery(catalogQuery('statuses'));
  const typeById = new Map(types.data?.map((option) => [option.id, option]));
  const statusById = new Map(statuses.data?.map((option) => [option.id, option]));
  const received = direction === 'received';
  const party = checkParty(direction);
  const directionTypes = types.data?.filter((option) => option.type === direction);
  const directionStatuses = statuses.data?.filter((option) => option.type === direction);
  const typeIds = (directionTypes ?? [])
    .map(({ id }) => id)
    .filter((id) => !filters.types || filters.types.includes(id))
    .sort((a, b) => a - b);
  const checks = useQuery({
    ...checksQuery({ ...filters, types: typeIds }, view.requestPage),
    enabled: typeIds.length > 0,
  });
  const tenantIds = new Set(
    [...(directionTypes ?? []), ...(directionStatuses ?? [])].map((option) => option.tenant),
  );
  const multipleTenants = tenantIds.size > 1;
  const tenants = useQuery({ ...tenantsQuery(), enabled: multipleTenants });
  const names = new Map(tenants.data?.map(({ id, name }) => [id, name]));
  const tenantName = (id: number) => names.get(id) ?? number(id);
  const filterOption = ({ id, name, tenant }: CheckOption) => ({
    id,
    label: multipleTenants ? `${name} (${tenantName(tenant)})` : name,
  });
  const title = t(received ? 'receivedChecks' : 'issuedChecks');
  const canWrite = can('finance.check.write');
  const statusTenants = new Set(directionStatuses?.map((option) => option.tenant));
  const optionsReady = directionTypes?.some((option) => statusTenants.has(option.tenant));
  const missingType = checks.data?.results.some((check) => !typeById.has(check.type));
  const noCatalogOptions =
    canWrite && !types.isError && !statuses.isError && types.data && statuses.data && !optionsReady;
  return (
    <>
      <PageHeader
        title={title}
        description={t(received ? 'receivedIntro' : 'issuedIntro')}
        action={
          canWrite && (
            <Link className="button primary" to={checksPath(direction) + '/new'}>
              <Icon name="add" size={18} /> {t(received ? 'addReceived' : 'addIssued')}
            </Link>
          )
        }
      />
      {noCatalogOptions && (
        <p className="alert warning finance-notice">
          {t('missingCheckOptions')} <Link to={checkOptionsPath}>{t('checkOptions')}</Link>
        </p>
      )}
      {missingType && (
        <p className="alert warning finance-notice" role="status">
          {t('missingCheckTypes')}
        </p>
      )}
      <Registry
        title={title}
        icon="clipboard-tick"
        columns={[
          t('sayadId'),
          t('checkType'),
          ...(multipleTenants ? [t('tenant')] : []),
          t('purpose'),
          t(party),
          t('amount'),
          t('dueDate'),
          t('status'),
        ]}
        filters={
          <CheckFilterForm
            types={directionTypes?.map(filterOption) ?? []}
            statuses={directionStatuses?.map(filterOption) ?? []}
            onApply={(values) => {
              setFilters(values);
              view.setPage(1);
            }}
          />
        }
        filtered={Object.keys(filters).length > 0}
        view={view}
        result={checks.data}
        rows={(checks.data?.results ?? []).flatMap((check) => {
          const type = typeById.get(check.type);
          if (type?.type !== direction) return [];
          const status =
            statusById.get(check.status)?.name ?? t('unknownCheckOption', { id: check.status });
          const tenant = multipleTenants ? tenantName(type.tenant) : '';
          return {
            id: check.id,
            name: check.sayad_id,
            search: [check.sayad_id, check.purpose, check[party], type.name, status, tenant].join(
              ' ',
            ),
            cells: [
              <Link className="record-link" to={`${checksPath(direction)}/${check.id}`}>
                <bdi dir="ltr" className="finance-number">
                  {check.sayad_id}
                </bdi>
              </Link>,
              <Tag tone="accent">{type.name}</Tag>,
              ...(multipleTenants ? [<bdi key="tenant">{tenant}</bdi>] : []),
              <bdi>{check.purpose || '—'}</bdi>,
              <bdi>{check[party] || '—'}</bdi>,
              <bdi className="finance-number">{formatAmount(check.amount)}</bdi>,
              <bdi className="date-cell">
                <time dateTime={check.due_date}>{date(check.due_date)}</time>
              </bdi>,
              <Tag>{status}</Tag>,
            ],
          };
        })}
        pending={(typeIds.length > 0 && checks.isPending) || types.isPending || statuses.isPending}
        error={checks.error ?? types.error ?? statuses.error}
        retry={() => {
          if (checks.isError) void checks.refetch();
          if (types.isError) void types.refetch();
          if (statuses.isError) void statuses.refetch();
        }}
        queryKey={checkKey}
        canWrite={canWrite}
        remove={checksApi.remove}
        onEdit={(id) => void navigate(`${checksPath(direction)}/${id}/edit`)}
      />
    </>
  );
}
