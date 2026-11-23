import { Link } from 'react-router';
import { banksPath, checksPath } from '../features/finance/routes';
import { organizationMembersPath } from '../features/organization/model';
import { roleLabels } from '../features/people/labels';
import { peoplePath, permissionsPath } from '../features/people/model';
import { demoMode } from '../shared/account-api';
import { Icon, type IconName } from '../shared/icon';
import type { MessageKey } from '../shared/i18n/messages';
import { useLocale } from '../shared/preferences';
import { PageHeader } from '../shared/ui';
import { useWorkspaceAccess } from '../shared/use-workspace-access';

const headings = {
  admin: ['adminDashboard', 'adminDashboardIntro'],
  hr: ['hrDashboard', 'hrDashboardIntro'],
  chief: ['chiefDashboard', 'chiefDashboardIntro'],
  member: ['memberDashboard', 'memberDashboardIntro'],
} as const satisfies Record<string, readonly MessageKey[]>;

export function Component() {
  const { t } = useLocale();
  const { access, can, people, managePermissions, organizationMembers } = useWorkspaceAccess();
  const role = access?.role ?? 'member';
  const [title, intro] = headings[role];
  const cards: {
    to: string;
    name: MessageKey;
    description: MessageKey;
    icon: IconName;
    visible: boolean;
  }[] = [
    {
      to: peoplePath + '/new',
      name: 'createUser',
      description: 'createUserIntro',
      icon: 'add',
      visible: can('organization.user.create'),
    },
    {
      to: peoplePath,
      name: 'people',
      description: 'peopleIntro',
      icon: 'profile-2user',
      visible: people,
    },
    {
      to: organizationMembersPath,
      name: 'organizationMembers',
      description: 'organizationMembersIntro',
      icon: 'buildings',
      visible: organizationMembers,
    },
    {
      to: permissionsPath,
      name: 'permissions',
      description: 'permissionsIntro',
      icon: 'shield-tick',
      visible: managePermissions,
    },
    {
      to: banksPath,
      name: 'bankAccounts',
      description: 'bankAccountsIntro',
      icon: 'buildings',
      visible: can('finance.bank.read'),
    },
    {
      to: checksPath('received'),
      name: 'receivedChecks',
      description: 'receivedIntro',
      icon: 'arrow-left',
      visible: can('finance.check.read'),
    },
    {
      to: checksPath('issued'),
      name: 'issuedChecks',
      description: 'issuedIntro',
      icon: 'arrow-right-1',
      visible: can('finance.check.read'),
    },
  ];
  const visible = cards.filter((card) => card.visible);
  return (
    <>
      <PageHeader title={t(title)} description={t(intro)} eyebrow={access && t(roleLabels[role])} />
      {access && (
        <div className="panel dashboard-context">
          <Icon name="buildings" size={20} />
          <div>
            <strong>
              <bdi>{demoMode ? t('company') : access.organization.name}</bdi>
            </strong>
            {access.department && (
              <p className="muted">
                <bdi>{access.department.name}</bdi>
              </p>
            )}
          </div>
        </div>
      )}
      <div className="dashboard-grid">
        {visible.map(({ to, name, description, icon }) => (
          <Link className="panel dashboard-card" key={to} to={to}>
            <Icon name={icon} size={22} />
            <h2>{t(name)}</h2>
            <p className="muted">{t(description)}</p>
            <Icon name="arrow-right-3" className="dashboard-arrow directional" size={17} />
          </Link>
        ))}
        {!visible.length && (
          <Link className="panel dashboard-card" to="/account">
            <Icon name="user" size={22} />
            <h2>{t('myAccount')}</h2>
            <p className="muted">{t('accountIntro')}</p>
          </Link>
        )}
      </div>
    </>
  );
}
