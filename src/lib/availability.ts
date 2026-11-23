import type { Artist, BookingSlot } from "@/types";

export const WEEKDAYS = [
  { value: 1, label: "Thứ 2", short: "T2" },
  { value: 2, label: "Thứ 3", short: "T3" },
  { value: 3, label: "Thứ 4", short: "T4" },
  { value: 4, label: "Thứ 5", short: "T5" },
  { value: 5, label: "Thứ 6", short: "T6" },
  { value: 6, label: "Thứ 7", short: "T7" },
  { value: 0, label: "Chủ nhật", short: "CN" },
];

export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function isAvailableDate(artist: Artist, date: Date): boolean {
  return Boolean(
    artist.availability?.weekdays.includes(date.getDay()) &&
    getOpenSlots(artist, localDateKey(date)).length,
  );
}

export function getOpenSlots(artist: Artist, date: string): BookingSlot[] {
  const schedule = artist.availability;
  if (
    !schedule ||
    !schedule.weekdays.length ||
    !/^\d{2}:\d{2}$/.test(schedule.startTime) ||
    !/^\d{2}:\d{2}$/.test(schedule.endTime)
  )
    return [];
  const day = new Date(`${date}T00:00:00`);
  if (!schedule.weekdays.includes(day.getDay())) return [];

  const [startHour, startMinute] = schedule.startTime.split(":").map(Number);
  const [endHour, endMinute] = schedule.endTime.split(":").map(Number);
  const start = startHour * 60 + startMinute;
  const end = endHour * 60 + endMinute;
  const duration = schedule.slotDurationMinutes || 60;
  if (start < 0 || end > 24 * 60 || end <= start || duration <= 0) return [];
  const slots: BookingSlot[] = [];
  for (let minute = start; minute + duration <= end; minute += duration) {
    const slot = `${toTime(minute)}-${toTime(minute + duration)}`;
    if (!isBooked(artist, date, slot, minute)) slots.push(slot);
  }
  return slots;
}

export function formatBookingSlot(slot: string): string {
  const legacy: Record<string, string> = {
    MORNING: "Buổi sáng · 08:00–12:00",
    AFTERNOON: "Buổi chiều · 13:00–17:00",
    EVENING: "Buổi tối · 18:00–21:00",
  };
  return legacy[slot] ?? slot.replace("-", " – ");
}

function isBooked(
  artist: Artist,
  date: string,
  slot: string,
  startMinute: number,
) {
  if (artist.bookedSlots.includes(`${date}_${slot}`)) return true;
  const legacySlot =
    startMinute >= 8 * 60 && startMinute < 12 * 60
      ? "MORNING"
      : startMinute >= 13 * 60 && startMinute < 17 * 60
        ? "AFTERNOON"
        : startMinute >= 18 * 60 && startMinute < 21 * 60
          ? "EVENING"
          : undefined;
  return Boolean(
    legacySlot && artist.bookedSlots.includes(`${date}_${legacySlot}`),
  );
}

function toTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
