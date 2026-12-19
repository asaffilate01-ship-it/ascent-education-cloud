import { feeGuideSearchParams, readFeeGuideSelection } from "./januaryFees";

// Reconstruct from catalogue IDs. Never relay arbitrary return URLs or personal data.
export function familyReturn(params: URLSearchParams, role: string) {
  if (
    params.get("continue") !== "january" ||
    !["student", "parent_guardian"].includes(role)
  )
    return null;
  const next = feeGuideSearchParams(
    new URLSearchParams(),
    readFeeGuideSelection(params),
  );
  if (params.get("mode") === "hybrid") next.set("mode", "hybrid");
  if (params.get("request") === "Admissions") next.set("request", "Admissions");
  return "/january?" + next.toString();
}
