import { Badge } from "./ui/badge";

export function StatusBadge({ status }: { status: string }) {
  const variant =
    status === "approved" || status === "resolved"
      ? "success"
      : status === "in_review" || status === "open"
        ? "warning"
        : status === "rejected"
          ? "destructive"
          : "outline";

  return <Badge variant={variant}>{status.replace("_", " ")}</Badge>;
}
