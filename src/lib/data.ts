import {
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { db, storage, isFirebaseConfigured } from "@/lib/firebase";
import { demoStore } from "@/lib/demo-store";
import { seedArtists } from "@/lib/seedData";
import type {
  Artist,
  Booking,
  BookingStatus,
  PackageItem,
  PortfolioItem,
  ServiceType,
} from "@/types";

const serviceTypes: ServiceType[] = ["PHOTOGRAPHY", "MAKEUP", "RETOUCH"];

function normalizeArtist(artist: Artist): Artist {
  return {
    ...artist,
    services: Array.isArray(artist.services)
      ? artist.services.filter((service): service is ServiceType =>
          serviceTypes.includes(service as ServiceType),
        )
      : [],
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
  const customArtists = demoStore.getCustomArtists();
  const mergedSeeds = seedArtists.map((seed) =>
    normalizeArtist(
      customArtists.find((item) => item.uid === seed.uid) ?? seed,
    ),
  );
  return [
    ...mergedSeeds,
    ...customArtists
      .filter((item) => !seedArtists.some((seed) => seed.uid === item.uid))
      .map(normalizeArtist),
  ];
}
export async function getArtistBySlug(
  slug: string,
): Promise<Artist | undefined> {
  const demoMode = demoStore.getSession()?.uid.startsWith("demo-") ?? false;
  if (db && isFirebaseConfigured && !demoMode) {
    try {
      const direct = await getDoc(doc(db, "artists", slug));
      if (direct.exists())
        return normalizeArtist({ uid: direct.id, ...direct.data() } as Artist);
      const result = await getDocs(
        query(collection(db, "artists"), where("slug", "==", slug)),
      );
      if (!result.empty)
        return normalizeArtist({
          uid: result.docs[0].id,
          ...result.docs[0].data(),
        } as Artist);
    } catch (error) {
      console.warn("Klicky: artist lookup failed", error);
    }
    return undefined;
  }
  const localArtists = [...demoStore.getCustomArtists(), ...seedArtists];
  const seed = localArtists.find(
    (artist) => artist.slug === slug || artist.uid === slug,
  );
  if (!seed) return undefined;
  const reserved = demoStore
    .getBookings()
    .filter(
      (booking) =>
        booking.artistId === seed.uid &&
        [
          "DEPOSIT_PAID",
          "PREVIEW_READY",
          "BALANCE_REPORTED",
          "COMPLETED",
        ].includes(booking.status),
    )
    .map((booking) => `${booking.bookingDate}_${booking.bookingSlot}`);
  return normalizeArtist({
    ...seed,
    bookedSlots: [...new Set([...seed.bookedSlots, ...reserved])],
  });
}
export async function createBooking(booking: Booking): Promise<void> {
  const demoMode = demoStore.getSession()?.uid.startsWith("demo-") ?? false;
  if (db && isFirebaseConfigured && !demoMode) {
    await setDoc(doc(db, "bookings", booking.id), {
      ...booking,
      createdAt: new Date().toISOString(),
    });
  } else demoStore.saveBooking(booking);
}
export async function getBookingsForUser(
  uid: string,
  role: "CLIENT" | "ARTIST",
): Promise<Booking[]> {
  if (db && isFirebaseConfigured && !uid.startsWith("demo-")) {
    try {
      const q = query(
        collection(db, "bookings"),
        where(role === "CLIENT" ? "clientId" : "artistId", "==", uid),
      );
      const result = await getDocs(q);
      return result.docs
        .map((item) => ({ id: item.id, ...item.data() }) as Booking)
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
  id: string,
  status: BookingStatus,
): Promise<void> {
  const isLocal = demoStore.getBookings().some((item) => item.id === id);
  if (db && isFirebaseConfigured && !isLocal) {
    if (status === "DEPOSIT_PAID") {
      const snapshot = await getDoc(doc(db, "bookings", id));
      if (!snapshot.exists()) throw new Error("Không tìm thấy booking.");
      const booking = snapshot.data() as Booking;
      const batch = writeBatch(db);
      batch.update(doc(db, "bookings", id), { status });
      batch.update(doc(db, "artists", booking.artistId), {
        bookedSlots: arrayUnion(
          `${booking.bookingDate}_${booking.bookingSlot}`,
        ),
      });
      await batch.commit();
    } else {
      await updateDoc(doc(db, "bookings", id), { status });
    }
  } else demoStore.updateBooking(id, { status });
}
export async function updateBookingWorkspace(
  id: string,
  workspace: Booking["workspace"],
): Promise<void> {
  const isLocal = demoStore.getBookings().some((item) => item.id === id);
  if (db && isFirebaseConfigured && !isLocal)
    await updateDoc(doc(db, "bookings", id), { workspace });
  else demoStore.updateBooking(id, { workspace });
}
export async function uploadWorkspaceFile(
  bookingId: string,
  file: File,
  folder: "raw" | "final" | "preview",
): Promise<string> {
  const isDemo = demoStore.getSession()?.uid.startsWith("demo-") ?? false;
  if (!storage || isDemo) return URL.createObjectURL(file);
  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
  const target = ref(storage, `workspaces/${bookingId}/${folder}/${safeName}`);
  await uploadBytes(target, file, { contentType: file.type });
  return getDownloadURL(target);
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
  } else {
    demoStore.saveArtist(cleanArtist);
  }
}
