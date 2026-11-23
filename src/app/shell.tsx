import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Icon } from '../shared/icon';
import { Dialog } from 'radix-ui';
import { useMutation } from '@tanstack/react-query';
import { displayName } from '../shared/account';
import { demoMode } from '../shared/account-api';
import { useLocale } from '../shared/preferences';
import { useSession } from '../shared/session';
import { ActionMenu, Avatar, Button } from '../shared/ui';
import {
  banksPath,
  checkManagementPath,
  checkOptionsPath,
  checksPath,
} from '../features/finance/routes';
import { organizationMembersPath } from '../features/organization/model';
import { peoplePath, permissionsPath } from '../features/people/model';
import { useWorkspaceAccess } from '../shared/use-workspace-access';

const sections = [
  { path: banksPath, label: 'bankAccounts', icon: 'buildings', permission: 'finance.bank.read' },
  {
    path: checkManagementPath,
    label: 'checkManagement',
    icon: 'clipboard-tick',
    permission: 'finance.check.read',
  },
  {
    path: checksPath('received'),
    label: 'receivedChecks',
    icon: 'arrow-left',
    permission: 'finance.check.read',
  },
  {
    path: checksPath('issued'),
    label: 'issuedChecks',
    icon: 'arrow-right-1',
    permission: 'finance.check.read',
  },
  {
    path: checkOptionsPath,
    label: 'checkOptions',
    icon: 'setting-2',
    permission: 'finance.check.read',
  },
] as const;

export function Shell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t, preferences, update } = useLocale();
  const nextLanguage = preferences.language === 'fa' ? 'en' : 'fa';
  const { user, signOut } = useSession();
  const { access, can, people, managePermissions, organizationMembers } = useWorkspaceAccess();
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useMutation({ mutationFn: signOut });
  const main = useRef<HTMLElement>(null);
  const section =
    sections.find(
      ({ path }) =>
        location.pathname === path ||
        (path !== checkManagementPath && location.pathname.startsWith(path + '/')),
    )?.label ??
    (location.pathname === '/settings'
      ? 'settings'
      : location.pathname === '/account'
        ? 'myAccount'
        : location.pathname.startsWith(peoplePath)
          ? 'people'
          : location.pathname.startsWith(permissionsPath)
            ? 'permissions'
            : location.pathname.startsWith(organizationMembersPath)
              ? 'organizationMembers'
              : 'dashboard');
  const company = !demoMode && access ? access.organization.name : t('company');
  const financeSections = sections.filter(({ permission }) => can(permission));
  const title = `${t(section)} · ${t('app')}`;
  useEffect(() => {
    document.title = title;
  }, [title]);
  useEffect(() => {
    main.current?.focus();
  }, [location.pathname]);
  const nav = (
    <>
      <div className="brand">
        <span className="brand-mark">
          <Icon name="tree" size={23} />
        </span>
        <span>
          {t('app')}
          <small>{t('workspace')}</small>
        </span>
      </div>
      <div className="company">
        <span className="company-icon">
          <Icon name="buildings" size={19} />
        </span>
        <div>
          <strong>
            <bdi>{company}</bdi>
          </strong>
          {demoMode && <small>{t('demo')}</small>}
        </div>
      </div>
      <nav aria-label={t('workspace')}>
        <NavLink end to="/" onClick={() => setMobileOpen(false)}>
          <Icon name="element-4" size={18} /> {t('dashboard')}
        </NavLink>
        {people && (
          <NavLink to={peoplePath} onClick={() => setMobileOpen(false)}>
            <Icon name="profile-2user" size={18} /> {t('people')}
          </NavLink>
        )}
        {organizationMembers && (
          <NavLink to={organizationMembersPath} onClick={() => setMobileOpen(false)}>
            <Icon name="buildings" size={18} /> {t('organizationMembers')}
          </NavLink>
        )}
        {managePermissions && (
          <NavLink to={permissionsPath} onClick={() => setMobileOpen(false)}>
            <Icon name="shield-tick" size={18} /> {t('permissions')}
          </NavLink>
        )}
      </nav>
      {financeSections.length > 0 && (
        <>
          <p className="nav-label">{t('finance')}</p>
          <nav aria-label={t('finance')}>
            {financeSections.map(({ path, label, icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === checkManagementPath}
                className={
                  label === 'issuedChecks' || label === 'receivedChecks' || label === 'checkOptions'
                    ? 'check-navigation-link'
                    : undefined
                }
                onClick={() => setMobileOpen(false)}
              >
                <Icon
                  name={icon}
                  size={18}
                  className={
                    label === 'issuedChecks' || label === 'receivedChecks'
                      ? 'directional'
                      : undefined
                  }
                />
                {t(label)}
              </NavLink>
            ))}
          </nav>
        </>
      )}
      <p className="nav-label">{t('preferences')}</p>
      <nav aria-label={t('preferences')}>
        <NavLink to="/account" onClick={() => setMobileOpen(false)}>
          <Icon name="user" size={18} />
          {t('myAccount')}
        </NavLink>
        <NavLink to="/settings" onClick={() => setMobileOpen(false)}>
          <Icon name="setting-2" size={18} />
          {t('settings')}
        </NavLink>
      </nav>
    </>
  );
  return (
    <>
      <a className="skip-link" href="#main">
        {t('skip')}
      </a>
      <div className="app-shell">
        <aside className="sidebar">{nav}</aside>
        <div className="workspace-content">
          <header className="topbar">
            <div className="top-context">
              <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
                <Dialog.Trigger asChild>
                  <button className="icon-button mobile-menu" aria-label={t('openNav')}>
                    <Icon name="menu-1" size={20} />
                  </button>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="overlay" />
                  <Dialog.Content className="mobile-sidebar" aria-describedby={undefined}>
                    <Dialog.Title className="sr-only">{t('workspace')}</Dialog.Title>
                    {nav}
                    <Dialog.Close asChild>
                      <button aria-label={t('close')} className="icon-button dialog-close">
                        <Icon name="close-circle" size={18} />
                      </button>
                    </Dialog.Close>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
              <span className="top-company">
                <bdi>{company}</bdi>
              </span>
              <Icon name="arrow-right-3" size={14} className="directional" />
              <span>{t(section)}</span>
            </div>
            <div className="top-actions">
              <Button
                variant="ghost"
                lang={nextLanguage}
                onClick={() => update({ language: nextLanguage })}
              >
                <Icon name="translate" size={16} />
                {nextLanguage === 'fa' ? 'فارسی' : 'English'}
              </Button>
              {user && <Avatar name={displayName(user)} small />}
              <ActionMenu
                label={t('account')}
                items={[
                  { label: t('myAccount'), onSelect: () => navigate('/account') },
                  { label: t('settings'), onSelect: () => navigate('/settings') },
                  {
                    label: t('signOut'),
                    disabled: logout.isPending,
                    onSelect: () => logout.mutate(),
                  },
                ]}
              />
            </div>
          </header>
          <main id="main" ref={main} tabIndex={-1} className="main-content">
            {logout.isError && (
              <p role="alert" className="alert danger">
                {t('signOutFailed')}
              </p>
            )}
            <Outlet />
          </main>
          <footer className="workspace-footer">
            <span>
              <bdi>{company}</bdi>
            </span>
            {demoMode && <span>{t('demoNote')}</span>}
          </footer>
        </div>
      </div>
    </>
  );
}
