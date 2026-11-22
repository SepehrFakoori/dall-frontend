import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { useLocale } from '../../shared/preferences';
import { PageHeader } from '../../shared/ui';
import { Icon } from '../../shared/icon';
import { demoMode } from '../../shared/account-api';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { bankKey, banksApi, banksQuery, organizationsQuery } from './api';
import { Registry } from './registry';
import { banksPath } from './routes';

export function Component() {
  const { t, number } = useLocale();
  const { can } = useWorkspaceAccess();
  const canWrite = can('finance.bank.write');
  const navigate = useNavigate();
  const banks = useQuery(banksQuery());
  const organizations = useQuery(organizationsQuery());
  const orgNames = new Map(organizations.data?.map(({ id, name }) => [id, name]));
  const title = t('bankAccounts');
  return (
    <>
      <PageHeader
        title={title}
        description={t('bankAccountsIntro')}
        action={
          canWrite && (
            <Link className="button primary" to={banksPath + '/new'}>
              <Icon name="add" size={18} /> {t('addBank')}
            </Link>
          )
        }
      />
      <Registry
        title={title}
        icon="buildings"
        columns={[t('bankName'), t('accountNumber'), t('organization')]}
        rows={(banks.data ?? []).map((bank) => {
          const organization = demoMode
            ? t('company')
            : (orgNames.get(bank.organization) ?? number(bank.organization));
          return {
            id: bank.id,
            name: bank.name,
            search: [bank.name, bank.account_number, organization].join(' '),
            cells: [
              <bdi>{bank.name}</bdi>,
              <bdi dir="ltr" className="finance-number">
                {bank.account_number}
              </bdi>,
              <bdi>{organization}</bdi>,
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
