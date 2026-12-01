import type { Row } from "./model";
export type Review = {
  reviewer: string;
  decision: "approved" | "rejected";
  reason: string;
  at: string;
};
export function reviewedData(
  row: Row,
  wallet: string,
  decision: Review["decision"],
  reason: string,
) {
  if (row.owner === wallet) throw new Error("不能审核自己的申请");
  const reviews = (row.data.reviews || []) as Review[];
  if (reviews.some((r) => r.reviewer === wallet))
    throw new Error("该钱包已审核，需要另一位独立审核人");
  const review: Review = {
    reviewer: wallet,
    decision,
    reason,
    at: new Date().toISOString(),
  };
  const next = [...reviews, review];
  const required = Number(row.data.level) === 4 ? 2 : 1;
  return {
    status:
      decision === "rejected"
        ? "rejected"
        : next.filter((r) => r.decision === "approved").length >= required
          ? "approved"
          : "submitted",
    data: { ...row.data, reviews: next, review },
  };
}
