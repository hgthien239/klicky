"use client";
import { useState } from "react";
import { CalendarDays, X } from "lucide-react";
import type { Artist, BookingSlot } from "@/types";
import AvailabilityCalendarPicker from "@/components/AvailabilityCalendarPicker";
import { getOpenSlots, localDateKey } from "@/lib/availability";

function firstOpenDate(artist: Artist) {
  for (let offset = 0; offset < 90; offset += 1) {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    const key = localDateKey(date);
    if (getOpenSlots(artist, key).length) return key;
  }
  return "";
}

export default function ArtistAvailabilityModal({
  artist,
  onClose,
  onBook,
}: {
  artist: Artist;
  onClose: () => void;
  onBook: (date: string, slot: BookingSlot) => void;
}) {
  const [date, setDate] = useState(() => firstOpenDate(artist));
  const [slot, setSlot] = useState<BookingSlot>(
    () => getOpenSlots(artist, firstOpenDate(artist))[0] ?? "",
  );

  return (
    <div
      className="availability-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        className="availability-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="availability-modal-title"
      >
        <header className="availability-modal-header">
          <div>
            <span className="eyebrow">
              <CalendarDays size={13} /> LỊCH BOOKING
            </span>
            <h2 id="availability-modal-title">
              Lịch trống: {artist.stageName}
            </h2>
          </div>
          <button
            type="button"
            className="availability-modal-close"
            onClick={onClose}
            aria-label="Đóng lịch"
          >
            <X size={19} />
          </button>
        </header>
        <AvailabilityCalendarPicker
          artist={artist}
          selectedDate={date}
          selectedSlot={slot}
          onDateChange={setDate}
          onSlotChange={setSlot}
        />
        <footer className="availability-modal-footer">
          <button
            type="button"
            className="button button-primary button-small"
            disabled={!date || !slot}
            onClick={() => onBook(date, slot)}
          >
            Đặt lịch
          </button>
        </footer>
      </section>
    </div>
  );
}
