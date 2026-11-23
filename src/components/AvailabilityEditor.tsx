"use client";
import type { WeeklyAvailability } from "@/types";
import { WEEKDAYS } from "@/lib/availability";

export default function AvailabilityEditor({
  value,
  onChange,
}: {
  value?: WeeklyAvailability;
  onChange: (value: WeeklyAvailability | undefined) => void;
}) {
  const schedule = value ?? {
    weekdays: [],
    startTime: "09:00",
    endTime: "17:00",
    slotDurationMinutes: 60,
  };

  function toggleWeekday(day: number) {
    const weekdays = schedule.weekdays.includes(day)
      ? schedule.weekdays.filter((item) => item !== day)
      : [...schedule.weekdays, day];
    onChange({ ...schedule, weekdays: weekdays.sort((a, b) => a - b) });
  }

  return (
    <div className="availability-editor">
      <div className="availability-weekday-options">
        {WEEKDAYS.map((day) => (
          <button
            type="button"
            key={day.value}
            className={`style-choice ${schedule.weekdays.includes(day.value) ? "selected" : ""}`}
            aria-pressed={schedule.weekdays.includes(day.value)}
            onClick={() => toggleWeekday(day.value)}
          >
            {day.label}
          </button>
        ))}
      </div>
      <div className="availability-hours-row">
        <label>
          Bắt đầu
          <input
            type="time"
            value={schedule.startTime}
            onChange={(event) =>
              onChange({ ...schedule, startTime: event.target.value })
            }
          />
        </label>
        <span>đến</span>
        <label>
          Kết thúc
          <input
            type="time"
            value={schedule.endTime}
            onChange={(event) =>
              onChange({ ...schedule, endTime: event.target.value })
            }
          />
        </label>
      </div>
      {schedule.endTime <= schedule.startTime && (
        <p className="availability-editor-error">
          Giờ kết thúc cần sau giờ bắt đầu.
        </p>
      )}
      <button
        type="button"
        className="button button-secondary button-small"
        onClick={() => onChange(undefined)}
        disabled={!value}
      >
        Xóa lịch lặp lại
      </button>
    </div>
  );
}
