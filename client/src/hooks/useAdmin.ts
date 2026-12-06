import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api';
import type { AdminMe, Overview, Permission, StaffInvite, StaffMember, StaffRole } from '@/types/admin';

export function useAdminMe() {
  return useQuery({
    queryKey: ['admin', 'me'],
    queryFn: async () => (await apiGet<{ data: AdminMe }>('/admin/me')).data,
    retry: false, // a 404 here means "not staff"; retrying won't change that
    staleTime: 60_000,
  });
}

// Small helper: "can I see this?" for hiding buttons and sidebar items
export function useCan() {
  const { data } = useAdminMe();
  return (permission: Permission) => data?.permissions.includes(permission) ?? false;
}

export function useOverview() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: async () => (await apiGet<{ data: Overview }>('/admin/overview')).data,
    refetchInterval: 60_000, // the overview stays current if it's left open on a screen
  });
}

export function useTeam() {
  return useQuery({
    queryKey: ['admin', 'team'],
    queryFn: async () => (await apiGet<{ data: { staff: StaffMember[]; invites: StaffInvite[] } }>('/admin/team')).data,
  });
}

// Each change to the team refreshes the list afterwards
export function useTeamActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'team'] });

  return {
    add: useMutation({
      mutationFn: (body: { email: string; role: StaffRole }) =>
        apiPost<{ data: { status: 'granted' | 'invited' | 'unchanged' } }>('/admin/team', body),
      onSuccess: refresh,
    }),
    changeRole: useMutation({
      mutationFn: ({ userId, role }: { userId: number; role: StaffRole | 'customer' }) => apiPatch(`/admin/team/${userId}`, { role }),
      onSuccess: refresh,
    }),
    cancelInvite: useMutation({
      mutationFn: (inviteId: number) => apiDelete(`/admin/team/invites/${inviteId}`),
      onSuccess: refresh,
    }),
  };
}