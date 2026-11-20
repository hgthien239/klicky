import type { Booking, UserProfile } from "@/types";

const USERS_KEY = "klicky.demo.users";
const BOOKINGS_KEY = "klicky.demo.bookings";
const SESSION_KEY = "klicky.demo.session";
const ARTISTS_KEY = "klicky.demo.artists";

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write<T>(key: string, value: T) {
  if (typeof window !== "undefined")
    window.localStorage.setItem(key, JSON.stringify(value));
}
export const demoStore = {
  getSession: () => read<UserProfile | null>(SESSION_KEY, null),
  setSession: (user: UserProfile | null) => write(SESSION_KEY, user),
  getUsers: () => read<UserProfile[]>(USERS_KEY, []),
  saveUser: (user: UserProfile) => {
    const users = read<UserProfile[]>(USERS_KEY, []);
    const next = [...users.filter((item) => item.uid !== user.uid), user];
    write(USERS_KEY, next);
    const session = read<UserProfile | null>(SESSION_KEY, null);
    if (session?.uid === user.uid) write(SESSION_KEY, user);
  },
  getCustomArtists: () => read<import("@/types").Artist[]>(ARTISTS_KEY, []),
  saveArtist: (artist: import("@/types").Artist) => {
    const artists = read<import("@/types").Artist[]>(ARTISTS_KEY, []);
    write(ARTISTS_KEY, [
      artist,
      ...artists.filter((item) => item.uid !== artist.uid),
    ]);
  },
  getBookings: () => read<Booking[]>(BOOKINGS_KEY, []),
  saveBooking: (booking: Booking) => {
    const items = read<Booking[]>(BOOKINGS_KEY, []);
    write(BOOKINGS_KEY, [
      booking,
      ...items.filter((item) => item.id !== booking.id),
    ]);
  },
  updateBooking: (id: string, update: Partial<Booking>) => {
    const items = read<Booking[]>(BOOKINGS_KEY, []);
    const next = items.map((item) =>
      item.id === id ? { ...item, ...update } : item,
    );
    write(BOOKINGS_KEY, next);
    return next.find((item) => item.id === id) ?? null;
  },
};
