import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Outlet, useNavigate, useOutletContext, useParams } from 'react-router';
import { DataTable } from '../../shared/data-table';
import { ApiError } from '../../shared/http';
import { Icon } from '../../shared/icon';
import { PageControls } from '../../shared/page-controls';
import { useLocale } from '../../shared/preferences';
import { ErrorState, Field, Loading, PageHeader } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { membershipsQuery, organizationUsersQuery, tenantsQuery } from './api';
import { membersPath, organizationMembersPath, type Organization } from './model';

type MemberScope = { organizations: Organization[]; organization?: Organization };

export function useMemberScope() {
  return useOutletContext<MemberScope>();
}

export function MembersLayout() {
  const { organizationId } = useParams();
  const { access } = useWorkspaceAccess();
  const query = useQuery({ ...tenantsQuery(), enabled: !access });
  if (!access && query.isPending) return <Loading />;
  if (!access && query.isError)
    return <ErrorState error={query.error} retry={() => void query.refetch()} />;

  const organizations = access ? [access.organization] : (query.data ?? []);
  const organization =
    organizationId === undefined && organizations.length === 1
      ? organizations[0]
      : organizations.find(({ id }) => String(id) === organizationId);
  if (organizationId !== undefined && !organization)
    return <ErrorState error={new ApiError('notFound', 404)} />;
  return <Outlet context={{ organizations, organization } satisfies MemberScope} />;
}

export function Component() {
  const { t } = useLocale();
  const navigate = useNavigate();
  const { organizations, organization } = useMemberScope();
  const { manageOrganizationMembers } = useWorkspaceAccess();
  const path = organization && membersPath(organization.id);

  return (
    <>
      <PageHeader
        title={t('organizationMembers')}
        description={t('organizationMembersIntro')}
        action={
          path &&
          manageOrganizationMembers && (
            <div className="button-group">
              <Link className="button secondary" to={`${path}/add`}>
                <Icon name="user-tick" size={18} /> {t('addExistingUser')}
              </Link>
              <Link className="button primary" to={`${path}/new`}>
                <Icon name="add" size={18} /> {t('createUser')}
              </Link>
            </div>
          )
        }
      />
      <div className="panel registry">
        {organizations.length > 0 && (
          <div className="table-toolbar">
            <Field label={t('organization')}>
              {(props) => (
                <select
                  {...props}
                  value={organization?.id ?? ''}
                  onChange={(event) => {
                    const selected = organizations.find(
                      ({ id }) => String(id) === event.target.value,
                    );
                    void navigate(selected ? membersPath(selected.id) : organizationMembersPath);
                  }}
                >
                  <option value="" disabled>
                    {t('chooseOrganization')}
                  </option>
                  {organizations.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
        )}
        {organization ? (
          <MemberList key={organization.id} organization={organization.id} />
        ) : (
          <div className="state">
            <h2>{t(organizations.length ? 'chooseOrganization' : 'noOrganizations')}</h2>
          </div>
        )}
      </div>
    </>
  );
}

function MemberList({ organization }: { organization: number }) {
  const { t, number } = useLocale();
  const [page, setPage] = useState(1);
  const memberships = useQuery(membershipsQuery(organization, page));
  const users = useQuery({
    ...organizationUsersQuery(),
    enabled: Boolean(memberships.data?.results.length),
  });
  const usersById = new Map(users.data?.map((user) => [user.id, user]));

  function content() {
    if (memberships.isPending) return <Loading />;
    if (memberships.isError)
      return <ErrorState error={memberships.error} retry={() => void memberships.refetch()} />;
    if (!memberships.data.results.length)
      return (
        <div className="state">
          <h2>{t('noOrganizationMembers')}</h2>
        </div>
      );

    return (
      <DataTable label={t('organizationMembers')}>
        <thead>
          <tr>
            <th scope="col">{t('username')}</th>
            <th scope="col">{t('firstName')}</th>
            <th scope="col">{t('lastName')}</th>
          </tr>
        </thead>
        <tbody>
          {memberships.data.results.map((member) => {
            const user = usersById.get(member.user);
            return (
              <tr key={member.id}>
                <th scope="row">
                  <bdi>{user?.username ?? t('userIdLabel', { id: number(member.user) })}</bdi>
                </th>
                <td>
                  <bdi>{user?.first_name || '—'}</bdi>
                </td>
                <td>
                  <bdi>{user?.last_name || '—'}</bdi>
                </td>
              </tr>
            );
          })}
        </tbody>
      </DataTable>
    );
  }
  return (
    <>
      {content()}
      <PageControls
        page={page}
        count={memberships.data?.count}
        previous={page > 1}
        next={Boolean(memberships.data?.next)}
        pending={memberships.isPending}
        onChange={setPage}
      />
    </>
  );
}
