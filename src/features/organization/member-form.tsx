import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { Editor, useFieldError } from '../../shared/editor';
import { ApiError } from '../../shared/http';
import { useLocale } from '../../shared/preferences';
import { ErrorState, Field, Loading, PageHeader } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import {
  membershipsKey,
  membershipsQuery,
  organizationMembersApi,
  organizationUsersKey,
  organizationUsersQuery,
} from './api';
import { useMemberScope } from './members-page';
import {
  membersPath,
  newMemberFields,
  organizationMembersPath,
  type Organization,
  type OrganizationUser,
} from './model';

export function AddMember() {
  return <MemberForm existing />;
}

export function CreateMember() {
  return <MemberForm />;
}

function MemberForm({ existing = false }: { existing?: boolean }) {
  const { t } = useLocale();
  const { organization } = useMemberScope();
  const { manageOrganizationMembers } = useWorkspaceAccess();
  if (!manageOrganizationMembers) return <ErrorState error={new ApiError('forbidden', 403)} />;
  if (!organization)
    return (
      <Link className="button secondary" to={organizationMembersPath}>
        {t('chooseOrganization')}
      </Link>
    );
  return existing ? (
    <ExistingMemberData key={organization.id} organization={organization} />
  ) : (
    <NewMemberEditor key={organization.id} organization={organization} />
  );
}

function ExistingMemberData({ organization }: { organization: Organization }) {
  const { t } = useLocale();
  const memberships = useQuery(membershipsQuery(organization.id, null));
  const users = useQuery(organizationUsersQuery());
  const back = membersPath(organization.id);
  if (memberships.isPending || users.isPending) return <Loading />;
  if (memberships.isError || users.isError)
    return (
      <>
        <Link className="back-link" to={back}>
          {t('organizationMembers')}
        </Link>
        <ErrorState
          error={memberships.error ?? users.error}
          retry={() => {
            if (memberships.isError) void memberships.refetch();
            if (users.isError) void users.refetch();
          }}
        />
      </>
    );
  const memberIds = new Set(memberships.data.results.map(({ user }) => user));
  const available = users.data.filter(({ id }) => !memberIds.has(id));
  if (!available.length)
    return (
      <>
        <PageHeader title={t('addExistingUser')} description={organization.name} />
        <div className="panel state">
          <h2>{t('noEligibleUsers')}</h2>
          <Link className="button secondary" to={back}>
            {t('organizationMembers')}
          </Link>
        </div>
      </>
    );
  return <ExistingMemberEditor organization={organization} users={available} />;
}

function ExistingMemberEditor({
  organization,
  users,
}: {
  organization: Organization;
  users: OrganizationUser[];
}) {
  const { t } = useLocale();
  const fieldError = useFieldError();
  const client = useQueryClient();
  const form = useForm({
    resolver: zodResolver(
      z.object({
        user: z
          .string()
          .refine((value) => users.some(({ id }) => String(id) === value), 'chooseExistingUser'),
      }),
    ),
    defaultValues: { user: '' },
  });
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <Editor
      title={t('addExistingUser')}
      description={t('addExistingUserIntro', { organization: organization.name })}
      back={membersPath(organization.id)}
      form={form}
      submitLabel={t('addExistingUser')}
      save={async ({ user }) => {
        await organizationMembersApi.add(organization.id, Number(user));
        void client.invalidateQueries({ queryKey: membershipsKey(organization.id) });
      }}
    >
      <Field label={t('user')} required error={fieldError(errors.user)}>
        {(props) => (
          <select {...props} {...register('user')} required>
            <option value="">{t('select')}</option>
            {users.map(({ id, username, first_name, last_name }) => {
              const name = [first_name, last_name].filter(Boolean).join(' ');
              return (
                <option key={id} value={id} dir="auto">
                  {name ? `${name} (${username})` : username}
                </option>
              );
            })}
          </select>
        )}
      </Field>
    </Editor>
  );
}

function NewMemberEditor({ organization }: { organization: Organization }) {
  const { t } = useLocale();
  const fieldError = useFieldError();
  const client = useQueryClient();
  const form = useForm({
    resolver: zodResolver(newMemberFields),
    defaultValues: { username: '', password: '', confirmation: '', first_name: '', last_name: '' },
  });
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <Editor
      title={t('createUser')}
      description={t('createOrganizationUserIntro', { organization: organization.name })}
      back={membersPath(organization.id)}
      form={form}
      submitLabel={t('createUser')}
      save={async ({ username, password, first_name, last_name }) => {
        const { user } = await organizationMembersApi.create(organization.id, {
          username,
          password,
          first_name,
          last_name,
        });
        client.setQueryData<OrganizationUser[]>(
          organizationUsersKey,
          (users) => users && [...users.filter(({ id }) => id !== user.id), user],
        );
        void client.invalidateQueries({ queryKey: membershipsKey(organization.id) });
        void client.invalidateQueries({ queryKey: organizationUsersKey });
      }}
    >
      <Field label={t('username')} required error={fieldError(errors.username)}>
        {(props) => (
          <input
            {...props}
            {...register('username')}
            dir="auto"
            autoComplete="off"
            spellCheck={false}
            maxLength={150}
            required
          />
        )}
      </Field>
      {(
        [
          { name: 'first_name', label: 'firstName' },
          { name: 'last_name', label: 'lastName' },
        ] as const
      ).map(({ name, label }) => (
        <Field key={name} label={t(label)} error={fieldError(errors[name])}>
          {(props) => <input {...props} {...register(name)} dir="auto" maxLength={150} />}
        </Field>
      ))}
      {(
        [
          { name: 'password', label: 'password' },
          { name: 'confirmation', label: 'confirmPassword' },
        ] as const
      ).map(({ name, label }) => (
        <Field key={name} label={t(label)} required error={fieldError(errors[name])}>
          {(props) => (
            <input
              {...props}
              {...register(name)}
              type="password"
              dir="ltr"
              autoComplete="new-password"
              required
            />
          )}
        </Field>
      ))}
    </Editor>
  );
}
