import { describe, expect, it } from "vitest";
import { sortByUrgency, urgency } from "@/lib/urgency";
import type { OwedRow } from "@/lib/plan";

const N = (n: number) => n * 100;
const today = "2026-12-18";
const row = (p: Partial<OwedRow>): OwedRow => ({
  id: "x",
  name: "Tunde",
  amountKobo: N(5000),
  lentOn: null,
  promisedOn: null,
  received: false,
  receivedMonth: null,
  ...p,
});
const FREE = N(100000);

describe("urgency rules", () => {
  it("1. received", () => expect(urgency(row({ received: true }), FREE, today).level).toBe("received"));
  it("2. short month", () => {
    const r = urgency(row({}), N(-20000), today);
    expect(r.level).toBe("now");
    expect(r.reason).toBe("You're ₦20,000 short this month.");
  });
  it("3. 30+ days past promise", () => {
    const r = urgency(row({ promisedOn: "2026-11-10" }), FREE, today);
    expect(r.level).toBe("now");
    expect(r.reason).toContain("38 days");
  });
  it("4. at least half of free", () => expect(urgency(row({ amountKobo: N(50000) }), FREE, today).level).toBe("now"));
  it("5. 1–29 days past promise", () => {
    expect(urgency(row({ promisedOn: "2026-12-17" }), FREE, today).level).toBe("soon");
    expect(urgency(row({ promisedOn: "2026-11-19" }), FREE, today).level).toBe("soon");
  });
  it("6. promised within the next 14 days", () => {
    expect(urgency(row({ promisedOn: "2026-12-18" }), FREE, today).level).toBe("soon");
    expect(urgency(row({ promisedOn: "2027-01-01" }), FREE, today).level).toBe("soon");
    expect(urgency(row({ promisedOn: "2027-01-02" }), FREE, today).level).toBe("wait");
  });
  it("7. at least 20% of free", () => expect(urgency(row({ amountKobo: N(20000) }), FREE, today).level).toBe("soon"));
  it("8. otherwise can wait", () => expect(urgency(row({ amountKobo: N(19999) }), FREE, today).level).toBe("wait"));

  it("sorts by level then amount", () => {
    const sorted = sortByUrgency(
      [
        row({ id: "wait", amountKobo: N(1000) }),
        row({ id: "rec", received: true, amountKobo: N(90000) }),
        row({ id: "soon", amountKobo: N(25000) }),
        row({ id: "now-small", promisedOn: "2026-10-01", amountKobo: N(2000) }),
        row({ id: "now-big", amountKobo: N(60000) }),
        row({ id: "wait-big", amountKobo: N(9000) }),
      ],
      FREE,
      today,
    );
    expect(sorted.map((s) => s.item.id)).toEqual(["now-big", "now-small", "soon", "wait-big", "wait", "rec"]);
  });
});
