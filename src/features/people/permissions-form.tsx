import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useParams } from 'react-router';
import { Editor } from '../../shared/editor';
import { ApiError } from '../../shared/http';
import { useLocale } from '../../shared/preferences';
import { ErrorState } from '../../shared/ui';
import { idSchema, type Permission } from '../../shared/workspace-access';
import { directoryKey, peopleApi } from './api';
import { DirectoryData } from './directory-data';
import { permissionLabels } from './labels';
import { permissionsPath, type Person, type Scope } from './model';

const scopes = ['organization', 'department'] as const;
const scopeAccess = (person: Person, scope: Scope) =>
  scope === 'organization' ? person.organization_access : person.department_access;

export function Component() {
  const { id } = useParams();
  const memberId = idSchema.safeParse(id && /^\d+$/.test(id) ? Number(id) : null).data;
  return (
    <DirectoryData>
      {(directory, organization) => {
        const member = directory.members.find((entry) => entry.id === memberId);
        if (!member) return <ErrorState error={new ApiError('notFound', 404)} />;
        const department = directory.departments.find(({ id }) => id === member.department_id);
        return (
          <PermissionsEditor
            key={member.id}
            member={member}
            organization={organization}
            departmentName={department?.name}
          />
        );
      }}
    </DirectoryData>
  );
}

function PermissionsEditor({
  member,
  organization,
  departmentName,
}: {
  member: Person;
  organization: number;
  departmentName?: string;
}) {
  const { t } = useLocale();
  const client = useQueryClient();
  const [original] = useState(member);
  const form = useForm<Record<Scope, Permission[]>>({
    defaultValues: {
      organization: member.organization_access.granted,
      department: member.department_access.granted,
    },
  });
  const canEdit = scopes.some((scope) => scopeAccess(member, scope).editable.length > 0);
  const title = t('permissionsFor', { username: member.username });
  const description = t(canEdit ? 'permissionsFormIntro' : 'permissionsReadOnly');
  const sections = scopes.map((scope) => {
    const { granted, editable } = scopeAccess(member, scope);
    const codes = [...new Set([...granted, ...editable])];
    if (!codes.length) return null;
    return (
      <fieldset key={scope} className="permission-group">
        <legend>
          {scope === 'organization'
            ? t('organization')
            : t('departmentScope', { department: departmentName ?? '—' })}
        </legend>
        {codes.map((permission) => (
          <label key={permission} className="permission-choice">
            {canEdit && editable.includes(permission) ? (
              <input type="checkbox" value={permission} {...form.register(scope)} />
            ) : (
              <input type="checkbox" checked={granted.includes(permission)} disabled />
            )}
            {t(permissionLabels[permission])}
          </label>
        ))}
      </fieldset>
    );
  });
  if (!canEdit)
    return (
      <section className="panel settings-section workspace-form">
        <h1>{title}</h1>
        <p className="muted">{description}</p>
        <div className="form-grid">{sections}</div>
      </section>
    );

  return (
    <Editor
      title={title}
      description={description}
      back={permissionsPath}
      form={form}
      required={false}
      save={async (values) => {
        const changes = scopes
          .map((scope) => {
            // Diff the form's original values, so refreshing the roster never overwrites newer grants.
            const granted = scopeAccess(original, scope).granted;
            const { editable } = scopeAccess(member, scope);
            return {
              scope,
              grant: editable.filter(
                (code) => values[scope].includes(code) && !granted.includes(code),
              ),
              revoke: editable.filter(
                (code) => granted.includes(code) && !values[scope].includes(code),
              ),
            };
          })
          .filter(({ grant, revoke }) => grant.length || revoke.length);
        if (changes.length)
          await peopleApi.permissions(organization, member.id, {
            department_id: original.department_id,
            changes,
          });
        void client.invalidateQueries({ queryKey: directoryKey(organization) });
      }}
    >
      {sections}
    </Editor>
  );
}
