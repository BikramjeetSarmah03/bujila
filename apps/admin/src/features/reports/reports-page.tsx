import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useMemo } from "react";
import { StatusBadge } from "../../components/status-badge";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";
import {
  useAdminReports,
  useResolveReport,
} from "../../hooks/use-admin-queries";
import type { MistakeReport } from "../../shared/types";

const columnHelper = createColumnHelper<MistakeReport>();

export function ReportsPage() {
  const reportsQuery = useAdminReports();
  const resolveMutation = useResolveReport();

  const columns = useMemo(
    () => [
      columnHelper.accessor("category", {
        header: "Category",
        cell: (info) => <Badge variant="outline">{info.getValue()}</Badge>,
      }),
      columnHelper.accessor("description", {
        header: "Description",
        cell: (info) => <span>{info.getValue()}</span>,
      }),
      columnHelper.accessor("status", {
        header: "Status",
        cell: (info) => <StatusBadge status={info.getValue()} />,
      }),
      columnHelper.accessor("createdAt", {
        header: "Reported",
        cell: (info) => (
          <span className="text-xs text-[var(--bujila-muted)]">
            {new Date(info.getValue()).toLocaleDateString()}
          </span>
        ),
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
          const rep = row.original;
          if (rep.status !== "open") return null;
          return (
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="success"
                onClick={() =>
                  resolveMutation.mutate({ id: rep.id, status: "resolved" })
                }
              >
                Resolve
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  resolveMutation.mutate({ id: rep.id, status: "dismissed" })
                }
              >
                Dismiss
              </Button>
            </div>
          );
        },
      }),
    ],
    [resolveMutation],
  );

  const data = reportsQuery.data?.reports ?? [];
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <Card>
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((hg) => (
            <TableRow key={hg.id}>
              {hg.headers.map((header) => (
                <TableHead key={header.id}>
                  {flexRender(
                    header.column.columnDef.header,
                    header.getContext(),
                  )}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={5}
                className="text-center text-[var(--bujila-muted)] py-8"
              >
                No mistake reports yet.
              </TableCell>
            </TableRow>
          ) : (
            table.getRowModel().rows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </Card>
  );
}
