import { it, expect } from "vitest";
import { reviewedData } from "../src/lib/review-policy";
import type { Row } from "../src/lib/model";
const row = { owner: "alice", data: { level: 4 } } as unknown as Row;
it("requires two independent approvals for L4", () => {
  const first = reviewedData(
    row,
    "admin-a",
    "approved",
    "Identity and references checked",
  );
  expect(first.status).toBe("submitted");
  const second = reviewedData(
    { ...row, ...first } as Row,
    "admin-b",
    "approved",
    "Second reference checked",
  );
  expect(second.status).toBe("approved");
});
it("rejects self review and repeated reviewers", () => {
  expect(() => reviewedData(row, "alice", "approved", "self")).toThrow();
  const first = reviewedData(row, "admin-a", "approved", "checked");
  expect(() =>
    reviewedData({ ...row, ...first } as Row, "admin-a", "approved", "again"),
  ).toThrow();
});
it("records rejection without awarding certification", () =>
  expect(
    reviewedData(row, "admin-a", "rejected", "Insufficient evidence").status,
  ).toBe("rejected"));
