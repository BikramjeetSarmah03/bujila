import type React from "react";
import { Card } from "./ui/card";

export function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-xs text-[var(--bujila-muted)] font-bold">
        {icon} {label}
      </div>
      <div className="font-chalk text-2xl mt-1 text-[var(--bujila-text)]">
        {value}
      </div>
    </Card>
  );
}
