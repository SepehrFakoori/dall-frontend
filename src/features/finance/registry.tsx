import { useState, type ReactNode } from 'react';
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useLocale } from '../../shared/preferences';
import { DataTable } from '../../shared/data-table';
import { ActionMenu, Confirm, ErrorState, Loading, useNotify } from '../../shared/ui';
import { Icon } from '../../shared/icon';
import { latinDigits } from '../../shared/digits';
import { PageControls } from '../../shared/page-controls';
import { localPage, type Page } from '../../shared/pagination';

type Row = {
  id: number;
  name: string;
  search: string;
  cells: ReactNode[];
};
const searchPageSize = 12;
const searchKey = (value: string) =>
  latinDigits(value.trim().toLowerCase()).replaceAll('ي', 'ی').replaceAll('ك', 'ک');

export function useRegistryPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const term = searchKey(search);
  return {
    page,
    search,
    term,
    requestPage: term ? null : page,
    setPage,
    changeSearch(value: string) {
      setSearch(value);
      setPage(1);
    },
  };
}

export function Registry({
  title,
  columns,
  rows,
  filters,
  filtered,
  view,
  result,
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
  filters?: ReactNode;
  filtered?: boolean;
  view: ReturnType<typeof useRegistryPage>;
  result?: Page<unknown>;
  pending: boolean;
  error: Error | null;
  retry: () => void;
  onEdit: (id: number) => void;
  remove: (id: number) => Promise<void>;
  canWrite: boolean;
  queryKey: QueryKey;
  icon: 'buildings' | 'clipboard-tick';
}) {
  const { t } = useLocale();
  const { page, term, setPage } = view;
  const [selected, setSelected] = useState<Row | null>(null);
  const client = useQueryClient();
  const notify = useNotify();
  const deletion = useMutation({
    mutationFn: remove,
    onSuccess: async () => {
      if (!term && page > 1 && result?.results.length === 1 && !result.next) setPage(page - 1);
      await client.invalidateQueries({ queryKey });
      setSelected(null);
      notify(t('recordDeleted'));
    },
  });

  const matches = term ? rows.filter((row) => searchKey(row.search).includes(term)) : rows;
  const currentPage = term
    ? Math.min(page, Math.max(1, Math.ceil(matches.length / searchPageSize)))
    : page;
  const searchResults = term ? localPage(matches, currentPage, searchPageSize) : undefined;
  const visible = searchResults?.results ?? rows;
  const pagination = searchResults ?? result;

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
            value={view.search}
            onChange={(event) => view.changeSearch(event.target.value)}
          />
        </label>
        {filters}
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
          <h2>{t(term || filtered ? 'noMatchingRecords' : 'noRecords')}</h2>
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
        </>
      )}
      <PageControls
        page={currentPage}
        count={pagination?.count}
        previous={Boolean(pagination?.previous) || currentPage > 1}
        next={Boolean(pagination?.next)}
        pending={pending}
        onChange={setPage}
      />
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
