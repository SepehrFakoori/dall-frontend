import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { useLocale } from '../../shared/preferences';
import { PageHeader } from '../../shared/ui';
import { Icon } from '../../shared/icon';
import { demoMode } from '../../shared/account-api';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { tenantsQuery } from '../organization/api';
import { accountTypesQuery, bankKey, banksApi, banksQuery } from './api';
import { Registry, useRegistryPage } from './registry';
import { accountTypesPath, banksPath } from './routes';

export function Component() {
  const { t, number } = useLocale();
  const { can } = useWorkspaceAccess();
  const canWrite = can('finance.bank.write');
  const navigate = useNavigate();
  const view = useRegistryPage();
  const banks = useQuery(banksQuery(view.requestPage));
  const accountTypes = useQuery(accountTypesQuery());
  const tenants = useQuery(tenantsQuery());
  const tenantNames = new Map(tenants.data?.map(({ id, name }) => [id, name]));
  const accountTypeNames = new Map(accountTypes.data?.map(({ id, name }) => [id, name]));
  const title = t('bankAccounts');
  return (
    <>
      <PageHeader
        title={title}
        description={t('bankAccountsIntro')}
        action={
          <div className="button-group">
            <Link className="button secondary" to={accountTypesPath}>
              {t('accountTypes')}
            </Link>
            {canWrite && (
              <Link className="button primary" to={banksPath + '/new'}>
                <Icon name="add" size={18} /> {t('addBank')}
              </Link>
            )}
          </div>
        }
      />
      <Registry
        title={title}
        icon="buildings"
        columns={[
          t('bankName'),
          t('accountNumber'),
          t('branchName'),
          t('iban'),
          t('accountType'),
          t('tenant'),
        ]}
        view={view}
        result={banks.data}
        rows={(banks.data?.results ?? []).map((bank) => {
          const tenant = demoMode
            ? t('company')
            : (tenantNames.get(bank.tenant) ?? number(bank.tenant));
          const accountType = accountTypeNames.get(bank.account_type) ?? number(bank.account_type);
          return {
            id: bank.id,
            name: bank.bank_name,
            search: [
              bank.bank_name,
              bank.account_number,
              bank.branch_name,
              bank.iban,
              accountType,
              tenant,
            ].join(' '),
            cells: [
              <bdi>{bank.bank_name}</bdi>,
              <bdi dir="ltr" className="finance-number">
                {bank.account_number}
              </bdi>,
              <bdi>{bank.branch_name || '—'}</bdi>,
              <bdi dir="ltr" className="finance-number">
                {bank.iban || '—'}
              </bdi>,
              <bdi>{accountType}</bdi>,
              <bdi>{tenant}</bdi>,
            ],
          };
        })}
        pending={banks.isPending}
        error={banks.error}
        retry={() => void banks.refetch()}
        queryKey={bankKey}
        canWrite={canWrite}
        remove={banksApi.remove}
        onEdit={(id) => void navigate(`${banksPath}/${id}/edit`)}
      />
    </>
  );
}
