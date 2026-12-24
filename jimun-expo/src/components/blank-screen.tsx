import type { PropsWithChildren } from 'react';

import { AccountButton, AccountError } from '@/components/account-page';
import { ScreenContent } from '@/components/screen-content';
import { useCurrentUser } from '@/hooks/use-session';
import { authError } from '@/lib/api';

export function BlankScreen({ children, standalone = false, onRefresh }: PropsWithChildren<{
  standalone?: boolean;
  onRefresh?: () => Promise<unknown>;
}>) {
  const session = useCurrentUser();
  const refresh = onRefresh ?? (() => session.refetch({ cancelRefetch: false }));

  return (
    <ScreenContent standalone={standalone} onRefresh={refresh}>
      {!onRefresh && session.isRefetchError && (
        <>
          <AccountError message={authError(session.error, 'Gagal menyegarkan halaman. Coba lagi.')} />
          <AccountButton label="Coba lagi" busy={session.isFetching} onPress={() => void refresh()} />
        </>
      )}
      {children}
    </ScreenContent>
  );
}
