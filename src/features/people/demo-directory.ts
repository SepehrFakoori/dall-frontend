import { ApiError } from '../../shared/http';
import {
  financePermissions,
  permissions,
  type Permission,
  type WorkspaceAccess,
} from '../../shared/workspace-access';
import type {
  CreatePerson,
  Department,
  Directory,
  Membership,
  PermissionsUpdate,
  Person,
} from './model';

type DemoPerson = Membership & {
  id: number;
  username: string;
  administrator?: boolean;
  organization: Permission[];
  department: Permission[];
};

const departments: Department[] = [
  { id: 1, name: 'Human Resources', teams: [{ id: 11, name: 'People Operations' }] },
  {
    id: 2,
    name: 'Finance',
    teams: [
      { id: 21, name: 'Treasury' },
      { id: 22, name: 'Accounting' },
    ],
  },
  { id: 3, name: 'Operations', teams: [{ id: 31, name: 'Delivery' }] },
];
const organization = { id: 1, name: 'Dall Industries' };
const users: DemoPerson[] = [
  {
    id: 1,
    username: 'demo',
    administrator: true,
    organization: permissions.filter((code) => code !== 'access.delegate_department'),
    department: [],
    department_id: null,
    team_id: null,
  },
  {
    id: 2,
    username: 'hr-demo',
    organization: [
      'organization.member.read',
      'organization.user.create',
      'organization.unit.assign',
    ],
    department: [],
    department_id: 1,
    team_id: 11,
  },
  {
    id: 3,
    username: 'finance-demo',
    organization: [],
    department: [...financePermissions, 'access.delegate_department'],
    department_id: 2,
    team_id: null,
  },
  {
    id: 4,
    username: 'member-demo',
    organization: [],
    department: ['finance.bank.read', 'finance.check.read'],
    department_id: 2,
    team_id: 21,
  },
];
const seededUserCount = users.length;
let nextUserId = Date.now();
const departmentPermissions: readonly Permission[] = [
  ...financePermissions,
  'access.delegate_department',
];
const organizationPermissions = permissions.filter((code) => code !== 'access.delegate_department');
const verifiers = new Map<number, { salt: string; digest: string }>();

const forbidden = () => new ApiError('forbidden', 403);
const invalid = () => new ApiError('invalidRequest', 400);

function findUser(id: number) {
  const user = users.find((person) => person.id === id);
  if (!user) throw new ApiError('notFound', 404);
  return user;
}

function effective(person: DemoPerson) {
  return [...new Set([...person.organization, ...person.department])];
}

function role(person: DemoPerson): WorkspaceAccess['role'] {
  if (person.administrator) return 'admin';
  if (person.department.includes('access.delegate_department')) return 'chief';
  if (person.organization.some((permission) => permission.startsWith('organization.'))) return 'hr';
  return 'member';
}

function sameDepartment(actor: DemoPerson, target: DemoPerson) {
  return actor.department_id !== null && actor.department_id === target.department_id;
}

function isChief(actor: DemoPerson) {
  return actor.department_id !== null && actor.department.includes('access.delegate_department');
}

function visible(actor: DemoPerson, target: DemoPerson) {
  return (
    actor.organization.includes('organization.member.read') ||
    (isChief(actor) && sameDepartment(actor, target))
  );
}

function serialize(actor: DemoPerson, target: DemoPerson): Person {
  const canEdit = actor.id !== target.id && !target.administrator;
  const canSeeOrgAccess = actor.administrator || actor.id === target.id;
  const canSeeDeptAccess = canSeeOrgAccess || (isChief(actor) && sameDepartment(actor, target));
  return {
    id: target.id,
    username: target.username,
    role: role(target),
    department_id: target.department_id,
    team_id: target.team_id,
    can_assign: canEdit && actor.organization.includes('organization.unit.assign'),
    organization_access: {
      granted: canSeeOrgAccess ? [...target.organization] : [],
      editable: canEdit && actor.administrator ? [...organizationPermissions] : [],
    },
    department_access: {
      granted: canSeeDeptAccess ? [...target.department] : [],
      editable:
        !canEdit || target.department_id === null
          ? []
          : actor.administrator
            ? [...departmentPermissions]
            : isChief(actor) && sameDepartment(actor, target)
              ? financePermissions.filter((permission) => actor.department.includes(permission))
              : [],
    },
  };
}

function validateMembership({ department_id, team_id }: Membership) {
  const department = departments.find(({ id }) => id === department_id);
  if (department_id !== null && !department) throw invalid();
  if (team_id !== null && !department?.teams.some(({ id }) => id === team_id)) throw invalid();
}

async function passwordDigest(password: string, salt: string) {
  const bytes = new TextEncoder().encode(salt + password);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const demoPeople = {
  identity(id: number) {
    const person = users.find((entry) => entry.id === id);
    if (!person) return null;
    const department = departments.find((entry) => entry.id === person.department_id);
    const workspace_access: WorkspaceAccess = {
      version: 1,
      organization,
      department: department ? { id: department.id, name: department.name } : null,
      role: role(person),
      permissions: effective(person),
      manage_permissions: person.administrator === true || isChief(person),
    };
    return { id: person.id, username: person.username, workspace_access };
  },
  async authenticate(username: string, password: string, samplePassword: string) {
    const person = users.find((entry) => entry.username === username);
    if (!person) return null;
    if (person.id <= seededUserCount) return password === samplePassword ? person.id : null;
    const verifier = verifiers.get(person.id);
    return verifier && (await passwordDigest(password, verifier.salt)) === verifier.digest
      ? person.id
      : null;
  },
  list(actorId: number): Directory {
    const actor = findUser(actorId);
    if (
      !actor.organization.includes('organization.member.read') &&
      !actor.organization.includes('organization.user.create') &&
      !isChief(actor)
    )
      throw forbidden();
    const assignable = actor.organization.includes('organization.unit.assign');
    return {
      departments:
        assignable || actor.organization.includes('organization.member.read')
          ? structuredClone(departments)
          : structuredClone(departments.filter(({ id }) => id === actor.department_id)),
      assignable_departments: assignable ? departments.map(({ id }) => id) : [],
      members: users
        .filter((target) => visible(actor, target))
        .map((target) => serialize(actor, target)),
    };
  },
  async create(actorId: number, values: CreatePerson) {
    const { username, password, department_id, team_id } = values;
    const check = () => {
      const actor = findUser(actorId);
      if (
        !actor.organization.includes('organization.user.create') ||
        (department_id !== null && !actor.organization.includes('organization.unit.assign'))
      )
        throw forbidden();
      validateMembership(values);
      if (users.some((person) => person.username === username)) {
        throw new ApiError('invalidRequest', 400, { username: 'invalidRequest' });
      }
    };
    check();
    const salt = crypto.randomUUID();
    const digest = await passwordDigest(password, salt);
    check();
    const actor = findUser(actorId);
    const person = {
      id: nextUserId++,
      username,
      department_id,
      team_id,
      organization: [],
      department: [],
    };
    users.push(person);
    verifiers.set(person.id, { salt, digest });
    return serialize(actor, person);
  },
  assign(actorId: number, memberId: number, membership: Membership) {
    const actor = findUser(actorId);
    const member = findUser(memberId);
    if (!visible(actor, member) || !serialize(actor, member).can_assign) throw forbidden();
    validateMembership(membership);
    if (member.department_id !== membership.department_id) member.department = [];
    member.department_id = membership.department_id;
    member.team_id = membership.team_id;
    return serialize(actor, member);
  },
  updatePermissions(actorId: number, memberId: number, update: PermissionsUpdate) {
    const actor = findUser(actorId);
    const member = findUser(memberId);
    if (!visible(actor, member) || (!actor.administrator && !isChief(actor))) throw forbidden();
    if (member.department_id !== update.department_id) throw new ApiError('invalidRequest', 409);
    const target = serialize(actor, member);
    const next = {
      organization: new Set(member.organization),
      department: new Set(member.department),
    };
    for (const change of update.changes) {
      const { editable } =
        change.scope === 'organization' ? target.organization_access : target.department_access;
      if ([...change.grant, ...change.revoke].some((code) => !editable.includes(code)))
        throw forbidden();
      for (const code of change.grant) next[change.scope].add(code);
      for (const code of change.revoke) next[change.scope].delete(code);
    }
    member.organization = [...next.organization];
    member.department = [...next.department];
    return serialize(actor, member);
  },
};
