import { api } from '@/lib/api';

export type GymLinkStatus = 'unchecked' | 'external' | 'unlinked' | 'pending' | 'active';

export interface Gym {
  id: number;
  name: string;
  tin: string;
  is_main: boolean;
  auto_generated: boolean;
  telebirr_number: string;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  in_gym_system: boolean;
  link_status: GymLinkStatus;
  remote_name: string;
  last_checked_at: string | null;
  last_error: string;
}

export type GymSyncStatus = 'synced' | 'not_linked' | 'error' | 'removed';

export interface ClientGymLink {
  gym_id: number | null;
  gym_name: string;
  machine_id: number | null;
  sync_status: GymSyncStatus;
  message: string;
  synced_at: string | null;
}

export interface GymBankAccount {
  id: number;
  bank: string;
  account_name: string;
  account_number: string;
}

export interface GymPaymentRequest {
  id: number;
  status: string;
  period_start: string | null;
  period_end: string | null;
  due_date: string | null;
  amount_due: string;
  method: string;
  reference: string | null;
  rejected_reference: string;
  decision_note?: string;
}

export interface GymPayments {
  link_status: GymLinkStatus;
  requests: GymPaymentRequest[];
  bank_accounts: GymBankAccount[];
}

export type GymForm = {
  name: string;
  tin: string;
  telebirr_number: string;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  is_main: boolean;
};

export const listGyms = () => api<Gym[]>('gyms/');
export const syncGyms = () => api<{ events: number; gyms: Gym[] }>('gyms/sync/', { method: 'POST', body: {} });
export const createGym = (body: Partial<GymForm>) => api<Gym>('gyms/', { method: 'POST', body });
export const updateGym = (id: number, body: Partial<GymForm>) =>
  api<Gym>(`gyms/${id}/`, { method: 'PATCH', body });
export const deleteGym = (id: number) => api<void>(`gyms/${id}/`, { method: 'DELETE' });
export const gymPayments = (id: number) => api<GymPayments>(`gyms/${id}/payments/`);
export const submitGymPayment = (gymId: number, requestId: number, method: 'telebirr' | 'cbe', reference: string) =>
  api<GymPaymentRequest>(`gyms/${gymId}/payments/${requestId}/submit/`, {
    method: 'POST',
    body: { method, reference },
  });
export const syncClientToGym = (clientId: number, gymId?: number) =>
  api<ClientGymLink | null>(`clients/${clientId}/gym-sync/`, {
    method: 'POST',
    body: gymId ? { gym_id: gymId } : {},
  });

export function gymStatusLabel(g: Pick<Gym, 'link_status'>): string {
  switch (g.link_status) {
    case 'active':
      return 'Active';
    case 'pending':
      return 'Pending';
    case 'external':
      return 'Display only';
    case 'unlinked':
      return 'Not linked';
    default:
      return 'Not checked';
  }
}

export function gymStatusTone(g: Pick<Gym, 'link_status'>): 'success' | 'warning' | 'danger' | 'default' {
  return g.link_status === 'active'
    ? 'success'
    : g.link_status === 'pending'
      ? 'warning'
      : g.link_status === 'unlinked'
        ? 'danger'
        : 'default';
}

export function syncStatusLabel(link: Pick<ClientGymLink, 'sync_status' | 'message'>): string {
  switch (link.sync_status) {
    case 'synced':
      return 'Synced';
    case 'not_linked':
      return 'Gym not linked yet';
    case 'removed':
      return 'Deactivated at the gym';
    default:
      return link.message || 'Sync failed';
  }
}

export function requestStatusLabel(status: string): string {
  switch (status) {
    case 'due':
      return 'Due';
    case 'submitted':
      return 'Waiting for the receptionist';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    default:
      return status;
  }
}
