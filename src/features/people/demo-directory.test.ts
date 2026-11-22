import { expect, it } from 'vitest';
import { demoPeople } from './demo-directory';
import type { PermissionChange } from './model';

it('allows chiefs to delegate only their finance permissions to members of their own department', () => {
  const grant = 'finance.bank.write';
  const departmentChange: PermissionChange = { scope: 'department', grant: [grant], revoke: [] };
  expect(demoPeople.list(3).members.map(({ id }) => id)).toEqual([3, 4]);
  expect(() =>
    demoPeople.updatePermissions(3, 2, { department_id: 1, changes: [departmentChange] }),
  ).toThrow('forbidden');
  expect(() =>
    demoPeople.updatePermissions(3, 3, { department_id: 2, changes: [departmentChange] }),
  ).toThrow('forbidden');
  expect(() =>
    demoPeople.updatePermissions(2, 4, { department_id: 2, changes: [departmentChange] }),
  ).toThrow('forbidden');
  expect(() =>
    demoPeople.updatePermissions(3, 4, {
      department_id: 2,
      changes: [
        departmentChange,
        { scope: 'organization', grant: ['organization.user.create'], revoke: [] },
      ],
    }),
  ).toThrow('forbidden');
  expect(demoPeople.identity(4)?.workspace_access.permissions).not.toContain(grant);
  demoPeople.updatePermissions(3, 4, { department_id: 2, changes: [departmentChange] });
  expect(demoPeople.identity(4)?.workspace_access.permissions).toContain(grant);
  demoPeople.updatePermissions(3, 4, {
    department_id: 2,
    changes: [{ scope: 'department', grant: [], revoke: [grant] }],
  });
  expect(demoPeople.identity(4)?.workspace_access.permissions).not.toContain(grant);
});
