export type Role = 'admin' | 'auditor' | 'technician';

export interface User {
  id: number;
  username: string;
  role: Role;
  is_active: boolean;
  is_demo: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: string;
  loaded_at: string;
  loaded_by: string | null;
}

export interface Location {
  code: string;
  column: string;
  row: number;
  kind: 'transfer' | 'storage';
  is_occupied: boolean;
  pallet: Pallet | null;
}

export interface Summary {
  capacity: number;
  occupied: number;
  free: number;
  occupancy_percent: number;
}

export interface MapResponse {
  locations: Location[];
  summary: Summary;
  server_time: string;
}

export interface Movement {
  id: number;
  action: 'load' | 'unload';
  location: string;
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  performed_by: string;
  created_at: string;
}

export interface Shuttle {
  identifier: string;
  status: string;
  status_label: string;
  battery_percent: number;
  accepting_operations: boolean;
  last_operation_at: string | null;
  updated_at: string;
}

export interface HistoryDay {
  date: string;
  occupied: number;
  free: number;
  loads: number;
  unloads: number;
  is_today: boolean;
}

export interface Dashboard {
  summary: Summary;
  history: HistoryDay[];
  history_definition: string;
  total_quantity: number;
  products: { product_name: string; pallets: number; quantity: number }[];
  oldest_pallet: Pallet | null;
  free_locations: string[];
  recent_movements: Movement[];
}

export interface LoadInput {
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: string;
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  auditor: 'Auditor',
  technician: 'Technician',
};

export const canOperate = (role?: Role) => role === 'technician' || role === 'admin';
export const canAudit = (role?: Role) => role === 'auditor' || role === 'admin';
export const isAdmin = (role?: Role) => role === 'admin';
