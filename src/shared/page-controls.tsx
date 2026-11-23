import { Icon } from './icon';
import { useLocale } from './preferences';
import { Button } from './ui';

export function PageControls({
  page,
  count,
  previous,
  next,
  pending,
  onChange,
}: {
  page: number;
  count?: number;
  previous: boolean;
  next: boolean;
  pending?: boolean;
  onChange: (page: number) => void;
}) {
  const { t, number } = useLocale();
  if (page === 1 && !count && !next) return null;
  return (
    <div className="pagination">
      <span role="status">
        {count === undefined
          ? t('pageNumber', { page: number(page) })
          : t('pageSummary', { page: number(page), count: number(count) })}
      </span>
      {(previous || next || page > 1) && (
        <div>
          <Button
            type="button"
            variant="secondary"
            disabled={pending || !previous}
            onClick={() => onChange(page - 1)}
            aria-label={t('previous')}
          >
            <Icon name="arrow-left-2" size={16} className="directional" />
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={pending || !next}
            onClick={() => onChange(page + 1)}
            aria-label={t('next')}
          >
            <Icon name="arrow-right-1" size={16} className="directional" />
          </Button>
        </div>
      )}
    </div>
  );
}
