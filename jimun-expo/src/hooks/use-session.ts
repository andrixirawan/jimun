import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Platform } from 'react-native';

import { loadUser, sendVerificationEmail, signIn, signOut, updateProfile } from '@/lib/auth';

const userKey = ['auth', 'user'];
const logoutKey = ['auth', 'logout'];
const loginKey = ['auth', 'login'];
const profileKey = ['auth', 'profile'];

export function useCurrentUser() {
  const signingOut = useSigningOut();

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
    networkMode: 'always',
    gcTime: 0,
    onSuccess: async (result) => {
      if (result === 'signed-in') {
        await queryClient.cancelQueries({ queryKey: userKey });
        await queryClient.invalidateQueries({ queryKey: userKey });
      }
    },
  });
}

export function useSigningIn() {
  return useIsMutating({ mutationKey: loginKey }) > 0;
}

export function useSendVerificationEmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: sendVerificationEmail,
    networkMode: 'always',
    onSuccess: (user) => {
      queryClient.setQueryData(userKey, user);
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: profileKey,
    mutationFn: updateProfile,
    networkMode: 'always',
    gcTime: 0,
    onSuccess: async (user) => {
      await queryClient.cancelQueries({ queryKey: userKey });
      queryClient.setQueryData(userKey, user);
    },
  });
}

export function useSigningOut() {
  return useIsMutating({ mutationKey: logoutKey }) > 0;
}

export function useSignOut() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: logoutKey,
    networkMode: 'always',
    mutationFn: async () => {
      await queryClient.cancelQueries({ queryKey: userKey });
      await signOut();
    },
    onSuccess: () => {
      queryClient.setQueryData(userKey, null);
    },
  });
}
