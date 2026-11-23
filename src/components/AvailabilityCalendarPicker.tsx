"use client";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Artist, BookingSlot } from "@/types";
import {
  formatBookingSlot,
  getOpenSlots,
  isAvailableDate,
  localDateKey,
} from "@/lib/availability";
import { formatDate } from "@/lib/format";

const weekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export default function AvailabilityCalendarPicker({
  artist,
  selectedDate,
  selectedSlot,
  onDateChange,
  onSlotChange,
}: {
  artist: Artist;
  selectedDate: string;
  selectedSlot: BookingSlot;
  onDateChange: (date: string) => void;
  onSlotChange: (slot: BookingSlot) => void;
}) {
  const [month, setMonth] = useState(() => {
    const base = selectedDate
      ? new Date(`${selectedDate}T00:00:00`)
      : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const calendarDays = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const count = new Date(
      month.getFullYear(),
      month.getMonth() + 1,
      0,
    ).getDate();
    return [
      ...Array.from({ length: first.getDay() }, () => null),
      ...Array.from(
        { length: count },
        (_, index) =>
          new Date(month.getFullYear(), month.getMonth(), index + 1),
      ),
    ];
  }, [month]);
  const openSlots = selectedDate ? getOpenSlots(artist, selectedDate) : [];

  useEffect(() => {
    if (!selectedDate) return;
    const selected = new Date(`${selectedDate}T00:00:00`);
    setMonth((current) =>
      current.getFullYear() === selected.getFullYear() &&
      current.getMonth() === selected.getMonth()
        ? current
        : new Date(selected.getFullYear(), selected.getMonth(), 1),
    );
  }, [selectedDate]);

  function changeMonth(offset: number) {
    setMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + offset, 1),
    );
  }

  return (
    <div className="availability-picker">
      <section className="availability-picker-calendar">
        <div className="availability-calendar-toolbar">
          <button
            type="button"
            className="availability-calendar-nav"
            aria-label="Tháng trước"
            onClick={() => changeMonth(-1)}
          >
            <ChevronLeft size={17} />
          </button>
          <strong>
            {new Intl.DateTimeFormat("vi-VN", {
              month: "long",
              year: "numeric",
            }).format(month)}
          </strong>
          <button
            type="button"
            className="availability-calendar-nav"
            aria-label="Tháng sau"
            onClick={() => changeMonth(1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
        <div className="availability-calendar-grid">
          {weekdays.map((day) => (
            <span className="availability-calendar-weekday" key={day}>
              {day}
            </span>
          ))}
          {calendarDays.map((day, index) => {
            if (!day)
              return (
                <div
                  className="availability-calendar-empty"
                  key={`empty-${index}`}
                />
              );
            const key = localDateKey(day);
            const isPast = key < localDateKey(new Date());
            const available = !isPast && isAvailableDate(artist, day);
            return (
              <button
                type="button"
                key={key}
                className={`availability-calendar-day ${available ? "has-openings" : ""} ${selectedDate === key ? "is-selected" : ""} ${isPast ? "is-past" : ""}`}
                disabled={!available}
                aria-pressed={selectedDate === key}
                onClick={() => {
                  onDateChange(key);
                  onSlotChange(getOpenSlots(artist, key)[0] ?? "");
                }}
              >
                <span className="availability-calendar-date">
                  {day.getDate()}
                </span>
                {available ? (
                  <i className="availability-day-dot" />
                ) : (
                  <small>—</small>
                )}
              </button>
            );
          })}
        </div>
        <div className="availability-calendar-legend">
          <i className="availability-legend-dot" /> Còn lịch trống
        </div>
      </section>
      <section className="availability-picker-times">
        <div className="availability-times-heading">
          <span className="eyebrow">KHUNG GIỜ CÒN TRỐNG</span>
          <strong>
            {selectedDate ? formatDate(selectedDate) : "Chọn ngày trên lịch"}
          </strong>
        </div>
        {openSlots.length ? (
          <div className="availability-time-options">
            {openSlots.map((time) => (
              <button
                type="button"
                key={time}
                className={`availability-time-option ${selectedSlot === time ? "selected" : ""}`}
                aria-pressed={selectedSlot === time}
                onClick={() => onSlotChange(time)}
              >
                {formatBookingSlot(time)}
              </button>
            ))}
          </div>
        ) : (
          <p className="availability-no-times">
            {selectedDate
              ? "Ngày này đã hết khung giờ trống."
              : "Chọn ngày có đánh dấu để xem giờ trống."}
          </p>
        )}
      </section>
    </div>
  );
}
