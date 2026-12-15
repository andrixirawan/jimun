import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Platform } from 'react-native';

import { loadUser, signIn, signOut, updateName } from '@/lib/auth';

const userKey = ['auth', 'user'];
const logoutKey = ['auth', 'logout'];
const loginKey = ['auth', 'login'];
const profileKey = ['auth', 'profile'];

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
    mutationKey: loginKey,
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

export function useUpdateName() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: profileKey,
    mutationFn: updateName,
    onSuccess: async (user) => {
      await queryClient.cancelQueries({ queryKey: userKey });
      queryClient.setQueryData(userKey, user);
    },
  });
}

export function useSessionOperation() {
  const signingIn = useIsMutating({ mutationKey: loginKey });
  const signingOut = useIsMutating({ mutationKey: logoutKey });
  const updatingProfile = useIsMutating({ mutationKey: profileKey });

  if (signingIn) return 'Sedang masuk…';
  if (signingOut) return 'Sedang keluar…';
  if (updatingProfile) return 'Menyimpan nama…';
  return undefined;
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
