import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { useAmounts } from '../../shared/amount-preference';
import { ApiError } from '../../shared/http';
import { Icon } from '../../shared/icon';
import { useLocale } from '../../shared/preferences';
import { ErrorState, PageHeader } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { catalogQuery, checkKey, checksApi, checksQuery } from './api';
import { Registry } from './registry';
import { checkOptionsPath, checksPath, isCheckDirection, type CheckDirection } from './routes';

export function Component() {
  const { direction } = useParams();
  if (!isCheckDirection(direction)) return <ErrorState error={new ApiError('notFound', 404)} />;
  return <ChecksPage key={direction} direction={direction} />;
}

function ChecksPage({ direction }: { direction: CheckDirection }) {
  const { t, date } = useLocale();
  const { can } = useWorkspaceAccess();
  const { formatAmount } = useAmounts();
  const navigate = useNavigate();
  const checks = useQuery(checksQuery());
  const types = useQuery(catalogQuery('types'));
  const statuses = useQuery(catalogQuery('statuses'));
  const typeById = new Map(types.data?.map((option) => [option.id, option]));
  const statusById = new Map(statuses.data?.map((option) => [option.id, option]));
  const received = direction === 'received';
  const title = t(received ? 'receivedChecks' : 'issuedChecks');
  const canWrite = can('finance.check.write');
  const optionsReady =
    types.data?.some(({ type }) => type === direction) &&
    statuses.data?.some(({ type }) => type === direction);
  const missingType = types.data && checks.data?.some((check) => !typeById.has(check.type));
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
          t('purpose'),
          t(received ? 'drawer' : 'payee'),
          t('amount'),
          t('dueDate'),
          t('status'),
        ]}
        statuses={statuses.data
          ?.filter((option) => option.type === direction)
          .map((option) => ({
            value: String(option.id),
            label: option.name,
          }))}
        rows={(checks.data ?? [])
          .filter((check) => typeById.get(check.type)?.type === direction)
          .map((check) => {
            const type = typeById.get(check.type)?.name;
            const status =
              statusById.get(check.status)?.name ?? t('unknownCheckOption', { id: check.status });
            return {
              id: check.id,
              name: check.sayad_id,
              status: String(check.status),
              search: [check.sayad_id, check.purpose, check.drawer, check.payee, type, status].join(
                ' ',
              ),
              cells: [
                <Link className="record-link" to={`${checksPath(direction)}/${check.id}`}>
                  <bdi dir="ltr" className="finance-number">
                    {check.sayad_id}
                  </bdi>
                </Link>,
                <bdi>{type}</bdi>,
                <bdi>{check.purpose || '—'}</bdi>,
                <bdi>{(received ? check.drawer : check.payee) || '—'}</bdi>,
                <bdi className="finance-number">{formatAmount(check.amount)}</bdi>,
                <bdi className="date-cell">
                  <time dateTime={check.due_date}>{date(check.due_date)}</time>
                </bdi>,
                <span className="badge">
                  <bdi>{status}</bdi>
                </span>,
              ],
            };
          })}
        pending={checks.isPending || types.isPending || statuses.isPending}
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
