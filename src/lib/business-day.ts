import { ValidationError } from "./errors";

export const DAY = 86_400_000;
// WIB is UTC+7 year round. Avoid using the host timezone or locale-specific date order.
export function businessDay(instant = new Date()) {
  return new Date(instant.getTime() + 7 * 3600000).toISOString().slice(0, 10);
}

export function dayStart(date: string, offset = 0) {
  const start = new Date(date + "T00:00:00+07:00");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(start.getTime()) || businessDay(start) !== date) {
    throw new ValidationError("Tanggal tidak valid.");
  }
  return new Date(start.getTime() + offset * DAY);
}

export function parseDateRange(from?: string, to?: string) {
  const today = businessDay();
  const start = from ? dayStart(from) : dayStart(today, -30);
  const end = dayStart(to ?? today, 1);
  if (start >= end) throw new ValidationError("Tanggal akhir mendahului tanggal awal.");
  if (end.getTime() - start.getTime() > 3660 * DAY) {
    throw new ValidationError("Pilih rentang laporan hingga 10 tahun.");
  }
  return { start, end };
}
