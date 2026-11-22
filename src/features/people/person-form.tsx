import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { useParams } from 'react-router';
import { z } from 'zod';
import { Editor, useFieldError } from '../../shared/editor';
import { ApiError } from '../../shared/http';
import { useLocale } from '../../shared/preferences';
import { ErrorState, Field } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { idSchema } from '../../shared/workspace-access';
import { directoryKey, peopleApi } from './api';
import { DirectoryData } from './directory-data';
import { membershipSchema, peoplePath, type Directory, type Person } from './model';

const membershipFields = z.object({
  department: z.string().regex(/^(?:[1-9]\d*)?$/, 'invalidRequest'),
  team: z.string().regex(/^(?:[1-9]\d*)?$/, 'invalidRequest'),
});
const createFields = membershipFields
  .extend({
    username: z
      .string()
      .trim()
      .min(1, 'enterUsername')
      .max(150, 'usernameRules')
      .regex(/^[\p{L}\p{N}@.+_-]+$/u, 'usernameRules'),
    password: z.string().min(8, 'newPasswordRules').max(128, 'newPasswordRules'),
    confirmation: z.string(),
  })
  .refine((value) => value.confirmation === value.password, {
    path: ['confirmation'],
    error: 'passwordMismatch',
  });
const assignFields = membershipFields.extend({
  username: z.string(),
  password: z.string(),
  confirmation: z.string(),
});
type Fields = z.infer<typeof createFields>;

export function Component() {
  const { id } = useParams();
  const { can } = useWorkspaceAccess();
  if (!can(id === undefined ? 'organization.user.create' : 'organization.unit.assign')) {
    return <ErrorState error={new ApiError('forbidden', 403)} />;
  }
  const memberId = idSchema.safeParse(id && /^\d+$/.test(id) ? Number(id) : null).data;
  return (
    <DirectoryData>
      {(directory, organization) => {
        const person = directory.members.find((member) => member.id === memberId);
        if (id !== undefined && !person)
          return <ErrorState error={new ApiError('notFound', 404)} />;
        if (person && !person.can_assign)
          return <ErrorState error={new ApiError('forbidden', 403)} />;
        return (
          <PersonEditor
            key={person?.id ?? 'new'}
            person={person}
            directory={directory}
            organization={organization}
          />
        );
      }}
    </DirectoryData>
  );
}

function PersonEditor({
  person,
  directory,
  organization,
}: {
  person?: Person;
  directory: Directory;
  organization: number;
}) {
  const { t } = useLocale();
  const { can } = useWorkspaceAccess();
  const fieldError = useFieldError();
  const client = useQueryClient();
  const canAssign = can('organization.unit.assign');
  const form = useForm<Fields>({
    resolver: zodResolver(person ? assignFields : createFields),
    defaultValues: {
      username: '',
      password: '',
      confirmation: '',
      department: String(person?.department_id ?? ''),
      team: String(person?.team_id ?? ''),
    },
  });
  const {
    register,
    control,
    formState: { errors },
  } = form;
  const departmentId = useWatch({ control, name: 'department' });
  const departments = directory.departments.filter(
    ({ id }) => directory.assignable_departments.includes(id) || id === person?.department_id,
  );
  const teams = departments.find(({ id }) => String(id) === departmentId)?.teams ?? [];

  return (
    <Editor
      title={person ? t('assignPerson', { username: person.username }) : t('createUser')}
      description={t(person ? 'moveDepartmentHint' : 'createUserIntro')}
      back={peoplePath}
      form={form}
      submitLabel={person ? undefined : t('createUser')}
      required={!person}
      save={async ({ username, password, department, team }) => {
        const membership = membershipSchema.parse({
          department_id: department ? Number(department) : null,
          team_id: team ? Number(team) : null,
        });
        if (person) await peopleApi.assign(organization, person.id, membership);
        else await peopleApi.create(organization, { ...membership, username, password });
        void client.invalidateQueries({ queryKey: directoryKey(organization) });
      }}
    >
      {!person && (
        <>
          <Field label={t('username')} required error={fieldError(errors.username)}>
            {(props) => (
              <input
                {...props}
                {...register('username')}
                autoComplete="off"
                dir="auto"
                spellCheck={false}
                required
              />
            )}
          </Field>
          <Field label={t('password')} required error={fieldError(errors.password)}>
            {(props) => (
              <input
                {...props}
                {...register('password')}
                type="password"
                dir="ltr"
                autoComplete="new-password"
                required
              />
            )}
          </Field>
          <Field label={t('confirmPassword')} required error={fieldError(errors.confirmation)}>
            {(props) => (
              <input
                {...props}
                {...register('confirmation')}
                type="password"
                dir="ltr"
                autoComplete="new-password"
                required
              />
            )}
          </Field>
        </>
      )}
      {canAssign && (
        <>
          <Field label={t('department')} error={fieldError(errors.department)}>
            {(props) => (
              <select
                {...props}
                {...register('department', {
                  onChange: () => form.setValue('team', '', { shouldDirty: true }),
                })}
              >
                <option value="">{t('noDepartment')}</option>
                {departments.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label={t('team')} error={fieldError(errors.team)}>
            {(props) => (
              <select {...props} {...register('team')}>
                <option value="">{t('noTeam')}</option>
                {teams.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </>
      )}
    </Editor>
  );
}
