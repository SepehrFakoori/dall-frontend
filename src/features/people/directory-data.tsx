import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiError } from '../../shared/http';
import { ErrorState, Loading } from '../../shared/ui';
import { useWorkspaceAccess } from '../../shared/use-workspace-access';
import { directoryQuery } from './api';
import type { Directory } from './model';

export function DirectoryData({
  children,
}: {
  children: (directory: Directory, organization: number) => ReactNode;
}) {
  const { access } = useWorkspaceAccess();
  const organization = access?.organization.id;
  const directory = useQuery({
    ...directoryQuery(organization ?? 0),
    enabled: organization !== undefined,
  });
  if (organization === undefined) return <ErrorState error={new ApiError('forbidden', 403)} />;
  if (directory.isPending) return <Loading />;
  if (directory.isError)
    return <ErrorState error={directory.error} retry={() => void directory.refetch()} />;
  return children(directory.data, organization);
}
