import { useState } from 'react';
import { Link } from 'react-router';
import { DataTable } from '../../shared/data-table';
import { Icon } from '../../shared/icon';
import { useLocale } from '../../shared/preferences';
import { PageHeader } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { DirectoryData } from './directory-data';
import { roleLabels } from './labels';
import { membershipPath, peoplePath, personPermissionsPath, type Directory } from './model';

export function Component() {
  return <DirectoryPage />;
}

export function PermissionsPage() {
  return <DirectoryPage permissions />;
}

function DirectoryPage({ permissions = false }: { permissions?: boolean }) {
  const { t } = useLocale();
  const { can } = useWorkspaceAccess();
  const title = t(permissions ? 'permissions' : 'people');
  return (
    <>
      <PageHeader
        title={title}
        description={t(permissions ? 'permissionsIntro' : 'peopleIntro')}
        action={
          !permissions &&
          can('organization.user.create') && (
            <Link className="button primary" to={peoplePath + '/new'}>
              <Icon name="add" size={18} /> {t('createUser')}
            </Link>
          )
        }
      />
      <DirectoryData>
        {(directory) => <Roster directory={directory} title={title} permissions={permissions} />}
      </DirectoryData>
    </>
  );
}

function Roster({
  directory,
  title,
  permissions,
}: {
  directory: Directory;
  title: string;
  permissions: boolean;
}) {
  const { t, number } = useLocale();
  const { can } = useWorkspaceAccess();
  const [search, setSearch] = useState('');
  const term = search.trim().toLocaleLowerCase();
  const members = directory.members.filter(({ username }) =>
    username.toLocaleLowerCase().includes(term),
  );
  const canAssign = can('organization.unit.assign');
  return (
    <div className="panel registry">
      <div className="table-toolbar">
        <label className="search-box">
          <Icon name="search-normal-1" size={17} />
          <input
            type="search"
            dir="auto"
            aria-label={t('searchPeople')}
            placeholder={t('searchPeople')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>
      {members.length ? (
        <DataTable label={title}>
          <thead>
            <tr>
              <th scope="col">{t('username')}</th>
              <th scope="col">{t('role')}</th>
              <th scope="col">{t('department')}</th>
              <th scope="col">{t('team')}</th>
              {permissions && <th scope="col">{t('grantedPermissions')}</th>}
              {(permissions || canAssign) && <th scope="col">{t('actions')}</th>}
            </tr>
          </thead>
          <tbody>
            {members.map((member) => {
              const department = directory.departments.find(
                ({ id }) => id === member.department_id,
              );
              const team = department?.teams.find(({ id }) => id === member.team_id);
              const count =
                member.organization_access.granted.length + member.department_access.granted.length;
              return (
                <tr key={member.id}>
                  <th scope="row">
                    <bdi>{member.username}</bdi>
                  </th>
                  <td>{t(roleLabels[member.role])}</td>
                  <td>
                    <bdi>{department?.name ?? '—'}</bdi>
                  </td>
                  <td>
                    <bdi>{team?.name ?? '—'}</bdi>
                  </td>
                  {permissions && <td>{number(count)}</td>}
                  {permissions ? (
                    <td>
                      <Link className="button secondary" to={personPermissionsPath(member.id)}>
                        {t('managePermissions')}
                      </Link>
                    </td>
                  ) : (
                    canAssign && (
                      <td>
                        {member.can_assign && (
                          <Link className="button secondary" to={membershipPath(member.id)}>
                            {t('assignMembership')}
                          </Link>
                        )}
                      </td>
                    )
                  )}
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      ) : (
        <div className="state">
          <h2>{t(term ? 'noMatchingRecords' : 'noRecords')}</h2>
        </div>
      )}
    </div>
  );
}
