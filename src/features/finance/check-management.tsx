import { Link } from 'react-router';
import { Icon } from '../../shared/icon';
import { useLocale } from '../../shared/preferences';
import { PageHeader } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { checkDirections, checkOptionsPath, checksPath } from './routes';

export function Component() {
  const { t } = useLocale();
  const { can } = useWorkspaceAccess();

  return (
    <>
      <PageHeader title={t('checkManagement')} description={t('checkManagementIntro')} />
      <div className="dashboard-grid">
        {checkDirections.map((direction) => {
          const received = direction === 'received';
          const path = checksPath(direction);
          return (
            <section className="panel dashboard-card" key={direction}>
              <Icon name={received ? 'arrow-left' : 'arrow-right-1'} className="directional" />
              <h2>{t(received ? 'receivedChecks' : 'issuedChecks')}</h2>
              <p className="muted">{t(received ? 'receivedIntro' : 'issuedIntro')}</p>
              <div className="button-group">
                <Link className="button secondary" to={path}>
                  {t(received ? 'viewReceivedChecks' : 'viewIssuedChecks')}
                </Link>
                {can('finance.check.write') && (
                  <Link className="button primary" to={`${path}/new`}>
                    <Icon name="add" size={18} /> {t(received ? 'addReceived' : 'addIssued')}
                  </Link>
                )}
              </div>
            </section>
          );
        })}
        <Link className="panel dashboard-card" to={checkOptionsPath}>
          <Icon name="setting-2" />
          <h2>{t('checkOptions')}</h2>
          <p className="muted">{t('checkOptionsIntro')}</p>
          <Icon name="arrow-right-3" className="dashboard-arrow directional" size={17} />
        </Link>
      </div>
    </>
  );
}
