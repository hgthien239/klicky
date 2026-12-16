import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { demoStore } from "@/lib/demo-store";
import type {
  Artist,
  WeeklyAvailability,
  Booking,
  BookingStatus,
  PackageItem,
  PortfolioItem,
  ServiceType,
} from "@/types";

const serviceTypes: ServiceType[] = ["PHOTOGRAPHY", "MAKEUP", "RETOUCH"];

function normalizeArtist(artist: Artist): Artist {
  const rawAvailability = (artist as Artist & { availability?: unknown })
    .availability;
  return {
    ...artist,
    bookedSlots: Array.isArray(artist.bookedSlots) ? artist.bookedSlots : [],
    availability: isWeeklyAvailability(rawAvailability)
      ? rawAvailability
      : undefined,
    services: Array.isArray(artist.services)
      ? artist.services.filter((service): service is ServiceType =>
          serviceTypes.includes(service as ServiceType),
        )
      : [],
  };
}

function isWeeklyAvailability(value: unknown): value is WeeklyAvailability {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const schedule = value as Partial<WeeklyAvailability>;
  return (
    Array.isArray(schedule.weekdays) &&
    typeof schedule.startTime === "string" &&
    /^\d{2}:\d{2}$/.test(schedule.startTime) &&
    typeof schedule.endTime === "string" &&
    /^\d{2}:\d{2}$/.test(schedule.endTime) &&
    typeof schedule.slotDurationMinutes === "number" &&
    schedule.slotDurationMinutes > 0
  );
}

export function subscribeArtistBySlug(
  slug: string,
  onArtistChange: (artist: Artist | undefined) => void,
): () => void {
  const demoMode = demoStore.getSession()?.uid.startsWith("demo-") ?? false;
  if (!db || !isFirebaseConfigured || demoMode) return () => undefined;

  let unsubscribeDirect: (() => void) | undefined;
  let unsubscribeReservations: (() => void) | undefined;
  let currentArtist: Artist | undefined;
  let reservationSlots: string[] = [];
  let reservationsArtistId = "";
  const emit = () => {
    if (!currentArtist) return;
    onArtistChange({
      ...currentArtist,
      bookedSlots: [
        ...new Set([...currentArtist.bookedSlots, ...reservationSlots]),
      ],
    });
  };
  const setArtist = (artist: Artist | undefined) => {
    currentArtist = artist;
    if (!artist) {
      onArtistChange(undefined);
      return;
    }
    if (reservationsArtistId !== artist.uid) {
      unsubscribeReservations?.();
      reservationsArtistId = artist.uid;
      reservationSlots = [];
      unsubscribeReservations = onSnapshot(
        query(
          collection(db!, "slotReservations"),
          where("artistId", "==", artist.uid),
        ),
        (snapshot) => {
          reservationSlots = snapshot.docs.map((item) => {
            const data = item.data();
            return `${data.bookingDate}_${data.bookingSlot}`;
          });
          emit();
        },
      );
    }
    emit();
  };
  const unsubscribeQuery = onSnapshot(
    query(collection(db, "artists"), where("slug", "==", slug)),
    (snapshot) => {
      if (!snapshot.empty) {
        const item = snapshot.docs[0];
        setArtist(normalizeArtist({ uid: item.id, ...item.data() } as Artist));
        return;
      }
      if (!unsubscribeDirect) {
        unsubscribeDirect = onSnapshot(doc(db!, "artists", slug), (item) => {
          setArtist(
            item.exists()
              ? normalizeArtist({ uid: item.id, ...item.data() } as Artist)
              : undefined,
          );
        });
      }
    },
  );
  return () => {
    unsubscribeQuery();
    unsubscribeDirect?.();
    unsubscribeReservations?.();
  };
}

export async function getArtists(): Promise<Artist[]> {
  const demoMode = demoStore.getSession()?.uid.startsWith("demo-") ?? false;
  if (db && isFirebaseConfigured && !demoMode) {
    try {
      const snapshot = await getDocs(collection(db, "artists"));
      return snapshot.docs.map((item) =>
        normalizeArtist({ uid: item.id, ...item.data() } as Artist),
      );
    } catch (error) {
      console.warn("Klicky: không tải được artists từ Firestore", error);
      return [];
    }
  }
  return demoStore.getCustomArtists().map(normalizeArtist);
}
export async function getArtistBySlug(
  slug: string,
): Promise<Artist | undefined> {
  const demoMode = demoStore.getSession()?.uid.startsWith("demo-") ?? false;
  if (db && isFirebaseConfigured && !demoMode) {
    try {
      const direct = await getDoc(doc(db, "artists", slug));
      if (direct.exists())
        return withSlotReservations(
          normalizeArtist({ uid: direct.id, ...direct.data() } as Artist),
        );
      const result = await getDocs(
        query(collection(db, "artists"), where("slug", "==", slug)),
      );
      if (!result.empty)
        return withSlotReservations(
          normalizeArtist({
            uid: result.docs[0].id,
            ...result.docs[0].data(),
          } as Artist),
        );
    } catch (error) {
      console.warn("Klicky: artist lookup failed", error);
    }
    return undefined;
  }
  const localArtists = demoStore.getCustomArtists();
  const artist = localArtists.find(
    (artist) => artist.slug === slug || artist.uid === slug,
  );
  if (!artist) return undefined;
  const reserved = demoStore
    .getBookings()
    .filter(
      (booking) =>
        booking.artistId === artist.uid &&
        [
          "DEPOSIT_PAID",
          "PREVIEW_READY",
          "BALANCE_REPORTED",
          "COMPLETED",
        ].includes(booking.status),
    )
    .map((booking) => `${booking.bookingDate}_${booking.bookingSlot}`);
  return normalizeArtist({
    ...artist,
    bookedSlots: [...new Set([...artist.bookedSlots, ...reserved])],
  });
}
async function withSlotReservations(artist: Artist): Promise<Artist> {
  if (!db || !isFirebaseConfigured) return artist;
  try {
    const snapshot = await getDocs(
      query(
        collection(db, "slotReservations"),
        where("artistId", "==", artist.uid),
      ),
    );
    const reservations = snapshot.docs.map((item) => {
      const data = item.data();
      return `${data.bookingDate}_${data.bookingSlot}`;
    });
    return {
      ...artist,
      bookedSlots: [...new Set([...artist.bookedSlots, ...reservations])],
    };
  } catch (error) {
    console.warn("Klicky: không tải được lịch đã đặt", error);
    return artist;
  }
}
export async function createBooking(booking: Booking): Promise<void> {
  const demoMode = demoStore.getSession()?.uid.startsWith("demo-") ?? false;
  if (db && isFirebaseConfigured && !demoMode) {
    const batch = writeBatch(db);
    batch.set(doc(db, "bookings", booking.id), {
      ...booking,
      createdAt: new Date().toISOString(),
    });
    const reservationId = `${booking.artistId}_${booking.bookingDate}_${booking.bookingSlot}`;
    batch.set(doc(db, "slotReservations", reservationId), {
      bookingId: booking.id,
      artistId: booking.artistId,
      clientId: booking.clientId,
      bookingDate: booking.bookingDate,
      bookingSlot: booking.bookingSlot,
      createdAt: new Date().toISOString(),
    });
    await batch.commit();
  } else demoStore.saveBooking(booking);
}
export async function getBookingsForUser(
  uid: string,
  role: "CLIENT" | "ARTIST",
): Promise<Booking[]> {
  if (db && isFirebaseConfigured && !uid.startsWith("demo-")) {
    try {
      const bookings = collection(db, "bookings");
      const queries = role === "ARTIST"
        ? [
            query(bookings, where("artistId", "==", uid)),
            query(bookings, where("clientId", "==", uid)),
          ]
        : [query(bookings, where("clientId", "==", uid))];
      const results = await Promise.all(queries.map((bookingQuery) => getDocs(bookingQuery)));
      const uniqueBookings = new Map<string, Booking>();
      results.forEach((result) => {
        result.docs.forEach((item) => {
          uniqueBookings.set(item.id, { id: item.id, ...item.data() } as Booking);
        });
      });
      return [...uniqueBookings.values()]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (error) {
      console.warn("Klicky: booking query failed", error);
    }
  }
  return demoStore
    .getBookings()
    .filter((item) =>
      role === "CLIENT" ? item.clientId === uid : item.artistId === uid,
    );
}

export async function getBookingById(id: string): Promise<Booking | null> {
  const localBooking = demoStore.getBookings().find((item) => item.id === id);
  if (localBooking) return localBooking;
  if (db && isFirebaseConfigured) {
    try {
      const snapshot = await getDoc(doc(db, "bookings", id));
      return snapshot.exists()
        ? ({ id: snapshot.id, ...snapshot.data() } as Booking)
        : null;
    } catch (error) {
      console.warn("Klicky: booking lookup failed", error);
    }
  }
  return demoStore.getBookings().find((item) => item.id === id) ?? null;
}

export async function updateBookingStatus(
  bookingId: string,
  status: BookingStatus,
): Promise<void> {
  const demoMode = demoStore.getSession()?.uid.startsWith("demo-") ?? false;
  if (db && isFirebaseConfigured && !demoMode) {
    const bookingRef = doc(db, "bookings", bookingId);
    await updateDoc(bookingRef, { status });
  } else {
    demoStore.updateBooking(bookingId, { status });
  }
}

export async function saveArtistProfile(artist: Artist): Promise<void> {
  const demoMode = demoStore.getSession()?.uid.startsWith("demo-") ?? false;
  const { bankInfo: _bankInfo, ...artistWithoutBankInfo } = artist as Artist & {
    bankInfo?: { bankId: string; accountNo: string; accountName: string };
  };
  const cleanArtist = {
    ...artistWithoutBankInfo,
    packages: artist.packages.map((item) => {
      const legacyItem = item as PackageItem & {
        durationHours?: number;
        editedPhotosCount?: number;
      };
      const {
        durationHours: _duration,
        editedPhotosCount: _photos,
        ...cleanItem
      } = legacyItem;
      return cleanItem;
    }),
    portfolio: artist.portfolio.map((item) => {
      const legacyItem = item as PortfolioItem & {
        style?: string;
        beforeUrl?: string;
        afterUrl?: string;
      };
      const {
        style: _style,
        beforeUrl: _before,
        afterUrl: _after,
        ...cleanItem
      } = legacyItem;
      return cleanItem;
    }),
  } as Artist;
  if (db && isFirebaseConfigured && !demoMode) {
    await setDoc(
      doc(db, "artists", artist.uid),
      { ...cleanArtist, bankInfo: deleteField() },
      { merge: true },
    );
    try {
      await setDoc(doc(db, "chatProfiles", artist.uid), {
        name: artist.stageName,
        avatarUrl: artist.avatarUrl || "",
      }, { merge: true });
    } catch {
      // Chat profile sync is optional until its Firestore rules are deployed.
    }
  } else {
    demoStore.saveArtist(cleanArtist);
  }
}
