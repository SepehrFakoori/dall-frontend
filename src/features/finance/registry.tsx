import { useState, type ReactNode } from 'react';
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useLocale } from '../../shared/preferences';
import { DataTable } from '../../shared/data-table';
import { ActionMenu, Button, Confirm, ErrorState, Loading, useNotify } from '../../shared/ui';
import { Icon } from '../../shared/icon';
import { latinDigits } from '../../shared/digits';

type Row = {
  id: number;
  name: string;
  search: string;
  cells: ReactNode[];
  status?: string;
  preventDelete?: boolean;
};
const pageSize = 12;

export function Registry({
  title,
  columns,
  rows,
  statuses,
  pending,
  error,
  retry,
  onEdit,
  remove,
  canWrite,
  queryKey,
  icon,
}: {
  title: string;
  columns: string[];
  rows: Row[];
  statuses?: { value: string; label: string }[];
  pending: boolean;
  error: Error | null;
  retry: () => void;
  onEdit: (id: number) => void;
  remove: (id: number) => Promise<void>;
  canWrite: boolean;
  queryKey: QueryKey;
  icon: 'buildings' | 'clipboard-tick';
}) {
  const { t, number } = useLocale();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Row | null>(null);
  const client = useQueryClient();
  const notify = useNotify();
  const deletion = useMutation({
    mutationFn: remove,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey });
      setSelected(null);
      notify(t('recordDeleted'));
    },
  });

  const searchKey = (value: string) =>
    latinDigits(value.trim().toLowerCase()).replaceAll('ي', 'ی').replaceAll('ك', 'ک');
  const term = searchKey(search);
  const filtered = rows.filter(
    (row) => (!status || row.status === status) && searchKey(row.search).includes(term),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const offset = (currentPage - 1) * pageSize;
  const visible = filtered.slice(offset, offset + pageSize);

  return (
    <div className="panel registry">
      <div className="table-toolbar finance-toolbar">
        <label className="search-box">
          <Icon name="search-normal-1" size={17} />
          <input
            type="search"
            dir="auto"
            aria-label={t('searchRecords')}
            placeholder={t('searchRecords')}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        {statuses && (
          <select
            aria-label={t('status')}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">{t('all')}</option>
            {statuses.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
      </div>
      {pending ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} retry={retry} />
      ) : visible.length === 0 ? (
        <div className="state">
          <span className="empty-icon">
            <Icon name={icon} />
          </span>
          <h2>{t(term || status ? 'noMatchingRecords' : 'noRecords')}</h2>
        </div>
      ) : (
        <>
          <DataTable label={title}>
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
                {canWrite && (
                  <th scope="col" className="action-cell">
                    <span className="sr-only">{t('actions')}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.id}>
                  {row.cells.map((cell, index) =>
                    index === 0 ? (
                      <th scope="row" key={columns[index]}>
                        {cell}
                      </th>
                    ) : (
                      <td key={columns[index]}>{cell}</td>
                    ),
                  )}
                  {canWrite && (
                    <td className="action-cell">
                      <ActionMenu
                        label={t('recordActions', { name: row.name })}
                        items={[
                          { label: t('editRecord'), onSelect: () => onEdit(row.id) },
                          {
                            label: t('deleteRecord'),
                            danger: true,
                            disabled: row.preventDelete,
                            onSelect: () => {
                              deletion.reset();
                              setSelected(row);
                            },
                          },
                        ]}
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </DataTable>
          <div className="pagination">
            <span role="status">
              {t('recordRange', {
                from: number(offset + 1),
                to: number(offset + visible.length),
                count: number(filtered.length),
              })}
            </span>
            {totalPages > 1 && (
              <div>
                <Button
                  variant="secondary"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                  aria-label={t('previous')}
                >
                  <Icon name="arrow-left-2" size={16} className="directional" />
                </Button>
                <Button
                  variant="secondary"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(currentPage + 1)}
                  aria-label={t('next')}
                >
                  <Icon name="arrow-right-1" size={16} className="directional" />
                </Button>
              </div>
            )}
          </div>
        </>
      )}
      <Confirm
        open={canWrite && selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={t('deleteRecordTitle')}
        description={t('deleteRecordHint', { name: selected?.name ?? '' })}
        confirm={t('deleteRecord')}
        onConfirm={() => {
          if (canWrite && selected) deletion.mutate(selected.id);
        }}
        busy={deletion.isPending}
        error={deletion.error}
      />
    </div>
  );
}
