// Small shared helpers.
import { VehicleType } from './models';

/** Date → 'YYYY-MM-DD' using the local calendar day. */
export function toIsoDate(d: Date | null | undefined): string | undefined {
  if (!d) return undefined;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 'YYYY-MM-DD' → local Date. */
export function fromIsoDate(s?: string | null): Date | null {
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export const today = (): Date => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export const VEHICLE_ICONS: Record<VehicleType, string> = {
  'mini-truck': 'local_shipping',
  pickup: 'airport_shuttle',
  tempo: 'local_shipping',
  truck: 'local_shipping',
  trailer: 'rv_hookup',
  container: 'inventory_2',
  hatchback: 'directions_car',
  sedan: 'local_taxi',
  suv: 'directions_car',
  van: 'airport_shuttle',
};

export const WHATSAPP_SHARE = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
