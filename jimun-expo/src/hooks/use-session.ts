import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Platform } from 'react-native';

import { loadUser, signIn, signOut } from '@/lib/auth';

const userKey = ['auth', 'user'];
const logoutKey = ['auth', 'logout'];

export function useCurrentUser() {
  const signingOut = useIsMutating({ mutationKey: logoutKey }) > 0;

  return useQuery({
    queryKey: userKey,
    queryFn: ({ signal }) => loadUser(signal),
    enabled: Platform.OS !== 'web' && !signingOut,
    staleTime: 30000,
    retry: false,
  });
}

export function useSignIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: signIn,
    gcTime: 0,
    onSuccess: async (result) => {
      if (result === 'signed-in') {
        await queryClient.cancelQueries({ queryKey: userKey });
        await queryClient.invalidateQueries({ queryKey: userKey });
      }
    },
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: logoutKey,
    mutationFn: async () => {
      await queryClient.cancelQueries({ queryKey: userKey });
      await signOut();
    },
    onSuccess: () => {
      queryClient.setQueryData(userKey, null);
    },
  });
}
