import { formatSchedule } from "../src/schedule";

describe("formatSchedule", () => {
  it("uses start_time + duration_minutes when both are set", () => {
    expect(
      formatSchedule({
        start_time: "07:30:00",
        duration_minutes: 45,
        assigned_time_slots: ["07:30 - 08:00", "08:00 - 08:30"],
      })
    ).toBe("07:30 – 08:15");
  });

  it("handles times outside the old 06:00–20:00 grid, with no slots", () => {
    expect(formatSchedule({ start_time: "05:30", duration_minutes: 45, assigned_time_slots: [] })).toBe(
      "05:30 – 06:15"
    );
  });

  it("renders a job ending at midnight as 00:00", () => {
    expect(formatSchedule({ start_time: "22:00:00", duration_minutes: 120 })).toBe("22:00 – 00:00");
  });

  it("falls back to the slot list when the schedule is null", () => {
    expect(
      formatSchedule({
        start_time: null,
        duration_minutes: null,
        assigned_time_slots: ["07:00 - 07:30", "18:00 - 18:30"],
      })
    ).toBe("07:00 - 07:30, 18:00 - 18:30");
  });

  it("returns null when there is no time at all", () => {
    expect(formatSchedule({ start_time: null, duration_minutes: null, assigned_time_slots: [] })).toBeNull();
    expect(formatSchedule({})).toBeNull();
    expect(formatSchedule(null)).toBeNull();
  });

  it("falls back when start_time is unparseable", () => {
    expect(
      formatSchedule({ start_time: "garbage", duration_minutes: 30, assigned_time_slots: ["07:00 - 07:30"] })
    ).toBe("07:00 - 07:30");
  });
});
