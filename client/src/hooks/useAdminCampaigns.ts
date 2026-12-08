import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '@/lib/api';
import type { AdminCampaign, CampaignFormMeta, CampaignPayload } from '@/types/admin';

export function useCampaigns() {
  return useQuery({
    queryKey: ['admin', 'campaigns', 'list'],
    queryFn: async () => (await apiGet<{ data: AdminCampaign[] }>('/admin/campaigns')).data,
  });
}

export function useCampaign(id: number | null) {
  return useQuery({
    queryKey: ['admin', 'campaigns', 'detail', id],
    queryFn: async () => (await apiGet<{ data: AdminCampaign }>(`/admin/campaigns/${id}`)).data,
    enabled: id !== null,
    retry: false,
  });
}

export function useCampaignMeta() {
  return useQuery({
    queryKey: ['admin', 'campaigns', 'meta'],
    queryFn: async () => (await apiGet<{ data: CampaignFormMeta }>('/admin/campaigns/meta')).data,
  });
}

// Every change refreshes the admin lists and the store's banner and bar
function useStored() {
  const qc = useQueryClient();
  return (saved: AdminCampaign) => {
    qc.setQueryData(['admin', 'campaigns', 'detail', saved.id], saved);
    qc.invalidateQueries({ queryKey: ['admin', 'campaigns', 'list'] });
    qc.invalidateQueries({ queryKey: ['campaign', 'live'] });
    qc.invalidateQueries({ queryKey: ['home'] });
  };
}

export function useSaveCampaign(id: number | null) {
  const stored = useStored();
  return useMutation({
    mutationFn: async (body: CampaignPayload) =>
      (id === null
        ? await apiPost<{ data: AdminCampaign }>('/admin/campaigns', body)
        : await apiPut<{ data: AdminCampaign }>(`/admin/campaigns/${id}`, body)
      ).data,
    onSuccess: stored,
  });
}

export function useToggleCampaign() {
  const stored = useStored();
  return useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) =>
      (await apiPatch<{ data: AdminCampaign }>(`/admin/campaigns/${id}/active`, { isActive })).data,
    onSuccess: stored,
  });
}

export function useCampaignImage(id: number) {
  const stored = useStored();
  return {
    upload: useMutation({
      mutationFn: async (file: File) => {
        const form = new FormData();
        form.append('images', file);
        return (await apiPost<{ data: AdminCampaign }>(`/admin/campaigns/${id}/image`, form)).data;
      },
      onSuccess: stored,
    }),
    remove: useMutation({
      mutationFn: async () => (await apiDelete<{ data: AdminCampaign }>(`/admin/campaigns/${id}/image`)).data,
      onSuccess: stored,
    }),
  };
}