import {
  resolveDashboardDateRange,
  formatHourLabel,
  formatDayLabel,
  formatIstDateTime,
  formatDashboardDueDate
} from "../../modules/dashboard/utils/dateRange.js";

describe("dashboard date range", () => {
  it("resolves today with hourly granularity", () => {
    const range = resolveDashboardDateRange({ period: "today" });
    expect(range.period).toBe("today");
    expect(range.granularity).toBe("hour");
    expect(range.from).toBeInstanceOf(Date);
    expect(range.to).toBeInstanceOf(Date);
    expect(range.from.getTime()).toBeLessThanOrEqual(range.to.getTime());
  });

  it("resolves custom date range", () => {
    const range = resolveDashboardDateRange({
      period: "custom",
      from: "2026-05-01",
      to: "2026-05-07"
    });
    expect(range.period).toBe("custom");
    expect(range.granularity).toBe("day");
    expect(formatDayLabel(range.from)).toBe("2026-05-01");
    expect(formatDayLabel(range.to)).toBe("2026-05-07");
  });

  it("formats hour labels for chart buckets", () => {
    expect(formatHourLabel(9)).toBe("9am");
    expect(formatHourLabel(12)).toBe("12pm");
    expect(formatHourLabel(17)).toBe("5pm");
  });

  it("formats IST date time values", () => {
    expect(formatIstDateTime("2026-05-14T04:52:05.000Z")).toBe("2026-05-14 10:22:05");
    expect(formatDashboardDueDate("20260530    235900")).toBe("2026-05-30");
  });
});
