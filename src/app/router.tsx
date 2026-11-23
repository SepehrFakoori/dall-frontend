import {
  createBrowserRouter,
  Link,
  Navigate,
  Outlet,
  useLocation,
  useRouteError,
} from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Shell } from './shell';
import { AmountPreferenceProvider } from '../shared/amount-preference';
import { useLocale } from '../shared/preferences';
import { ErrorState, Loading, NotificationProvider } from '../shared/ui';
import { useEffect, useState } from 'react';
import { ApiError, reportError } from '../shared/http';
import { useSession } from '../shared/session';
import { banksPath, checkManagementPath } from '../features/finance/routes';
import { useWorkspaceAccess } from '../shared/use-workspace-access';
import type { Permission } from '../shared/workspace-access';

function PrivateWorkspace() {
  const { user, signedOut } = useSession();
  const location = useLocation();
  if (!user)
    return (
      <Navigate
        replace
        to="/login"
        state={signedOut ? null : { from: location.pathname + location.search + location.hash }}
      />
    );
  return <Workspace key={user.id} accountId={user.id} />;
}
function FinanceHome() {
  const { can } = useWorkspaceAccess();
  return (
    <Navigate
      replace
      to={
        can('finance.bank.read') ? banksPath : can('finance.check.read') ? checkManagementPath : '/'
      }
    />
  );
}
function Guard({
  allow,
}: {
  allow: Permission | 'people' | 'permissions' | 'organizationMembers';
}) {
  const access = useWorkspaceAccess();
  const allowed =
    allow === 'people' || allow === 'organizationMembers'
      ? access[allow]
      : allow === 'permissions'
        ? access.managePermissions
        : access.can(allow);
  return allowed ? <Outlet /> : <ErrorState error={new ApiError('forbidden', 403)} />;
}
function Workspace({ accountId }: { accountId: string }) {
  // Discard the workspace cache and its notifications when the account changes.
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (count, err) => count < 1 && err instanceof ApiError && err.status >= 500,
            refetchOnWindowFocus: false,
          },
          mutations: { retry: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <NotificationProvider>
        <AmountPreferenceProvider accountId={accountId}>
          <Shell />
        </AmountPreferenceProvider>
      </NotificationProvider>
    </QueryClientProvider>
  );
}
function RouteError() {
  const error = useRouteError();
  const { t } = useLocale();
  useEffect(() => reportError(error), [error]);
  return (
    <main className="recovery">
      <ErrorState error={error} />
      <a href="/">{t('backHome')}</a>
    </main>
  );
}
function Missing() {
  const { t } = useLocale();
  return (
    <div className="state">
      <h1>{t('notFound')}</h1>
      <Link to="/">{t('backHome')}</Link>
    </div>
  );
}
export const router = createBrowserRouter([
  {
    path: '/login',
    lazy: () => import('../features/account/login-page'),
    HydrateFallback: Loading,
    ErrorBoundary: RouteError,
  },
  {
    path: '/',
    Component: PrivateWorkspace,
    HydrateFallback: Loading,
    ErrorBoundary: RouteError,
    children: [
      { index: true, lazy: () => import('./dashboard') },
      { path: 'account', lazy: () => import('../features/account/profile-page') },
      { path: 'settings', lazy: () => import('../features/settings/page') },
      { path: 'finance', Component: FinanceHome },
      {
        element: <Guard allow="organizationMembers" />,
        children: [
          {
            path: 'organization/members/:organizationId?',
            lazy: async () => ({
              Component: (await import('../features/organization/members-page')).MembersLayout,
            }),
            children: [
              { index: true, lazy: () => import('../features/organization/members-page') },
              {
                path: 'add',
                lazy: async () => ({
                  Component: (await import('../features/organization/member-form')).AddMember,
                }),
              },
              {
                path: 'new',
                lazy: async () => ({
                  Component: (await import('../features/organization/member-form')).CreateMember,
                }),
              },
            ],
          },
        ],
      },
      {
        element: <Guard allow="people" />,
        children: [
          { path: 'people', lazy: () => import('../features/people/list-page') },
          { path: 'people/new', lazy: () => import('../features/people/person-form') },
          { path: 'people/:id/membership', lazy: () => import('../features/people/person-form') },
        ],
      },
      {
        element: <Guard allow="permissions" />,
        children: [
          {
            path: 'permissions',
            lazy: async () => ({
              Component: (await import('../features/people/list-page')).PermissionsPage,
            }),
          },
          { path: 'permissions/:id', lazy: () => import('../features/people/permissions-form') },
        ],
      },
      {
        element: <Guard allow="finance.bank.read" />,
        children: [
          { path: 'finance/bank-accounts', lazy: () => import('../features/finance/banks-page') },
          {
            path: 'finance/bank-accounts/types',
            lazy: () => import('../features/finance/account-types'),
          },
          {
            element: <Guard allow="finance.bank.write" />,
            children: [
              {
                path: 'finance/bank-accounts/new',
                lazy: () => import('../features/finance/bank-form'),
              },
              {
                path: 'finance/bank-accounts/:id/edit',
                lazy: () => import('../features/finance/bank-form'),
              },
              {
                path: 'finance/bank-accounts/types/new',
                lazy: async () => ({
                  Component: (await import('../features/finance/account-types')).EditAccountType,
                }),
              },
              {
                path: 'finance/bank-accounts/types/:id/edit',
                lazy: async () => ({
                  Component: (await import('../features/finance/account-types')).EditAccountType,
                }),
              },
            ],
          },
        ],
      },
      {
        element: <Guard allow="finance.check.read" />,
        children: [
          { path: 'finance/checks', lazy: () => import('../features/finance/check-management') },
          {
            path: 'finance/checks/:direction',
            lazy: () => import('../features/finance/checks-page'),
          },
          {
            path: 'finance/checks/:direction/:id',
            lazy: async () => ({
              Component: (await import('../features/finance/check-form')).Details,
            }),
          },
          {
            path: 'finance/check-options',
            lazy: () => import('../features/finance/check-options'),
          },
          {
            element: <Guard allow="finance.check.write" />,
            children: [
              {
                path: 'finance/checks/:direction/new',
                lazy: () => import('../features/finance/check-form'),
              },
              {
                path: 'finance/checks/:direction/:id/edit',
                lazy: () => import('../features/finance/check-form'),
              },
              {
                path: 'finance/check-options/:catalog/new',
                lazy: async () => ({
                  Component: (await import('../features/finance/check-options')).EditOption,
                }),
              },
              {
                path: 'finance/check-options/:catalog/:id/edit',
                lazy: async () => ({
                  Component: (await import('../features/finance/check-options')).EditOption,
                }),
              },
            ],
          },
        ],
      },
      { path: '*', Component: Missing },
    ],
  },
]);
