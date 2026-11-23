export type UserRole = "CLIENT" | "ARTIST";
export type ServiceType = "MAKEUP" | "PHOTOGRAPHY" | "RETOUCH";
export type BookingStatus =
  | "PENDING_DEPOSIT"
  | "DEPOSIT_REPORTED"
  | "DEPOSIT_PAID"
  | "PREVIEW_READY"
  | "BALANCE_REPORTED"
  | "COMPLETED"
  | "CANCELLED";
export type BookingSlot = string;
export interface WeeklyAvailability {
  weekdays: number[];
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  emailVerified?: boolean;
  fullName: string;
  avatarUrl?: string;
  phone?: string;
  city?: string;
  district?: string;
  address?: string;
  role: UserRole;
  isProfileCompleted: boolean;
}

export interface PackageItem {
  id: string;
  name: string;
  description: string;
  price: number;
}
export interface AddonItem {
  id: string;
  name: string;
  price: number;
}
export interface PortfolioItem {
  id: string;
  title: string;
  imageUrl: string;
}
export interface Artist {
  uid: string;
  slug: string;
  stageName: string;
  avatarUrl: string;
  coverUrl: string;
  bio: string;
  city: string;
  district: string;
  services: ServiceType[];
  styles: string[];
  startingPrice: number;
  ratingAvg: number;
  reviewCount: number;
  packages: PackageItem[];
  addons: AddonItem[];
  portfolio: PortfolioItem[];
  bookedSlots: string[];
  socialLinks?: { facebook?: string; instagram?: string; zalo?: string };
  availability?: WeeklyAvailability;
  roleLabel?: string;
}
export interface Booking {
  id: string;
  orderCode: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  artistId: string;
  artistName: string;
  artistSlug: string;
  artistAvatarUrl?: string;
  packageSelected: PackageItem;
  addonsSelected: AddonItem[];
  bookingDate: string;
  bookingSlot: BookingSlot;
  location: string;
  note: string;
  totalAmount: number;
  depositAmount: number;
  remainingAmount: number;
  status: BookingStatus;
  createdAt: string;
}
