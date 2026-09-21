import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type ColumnDef, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import type { Order, OrderStatus } from "../api";

const STATUS_LABEL: Record<OrderStatus, string> = {
  draft: "草稿",
  confirmed: "已确认",
  cancelled: "已取消",
};

const STATUS_VARIANT: Record<OrderStatus, "secondary" | "default" | "outline"> = {
  draft: "secondary",
  confirmed: "default",
  cancelled: "outline",
};

function formatCents(cents: number): string {
  return `${(cents / 100).toFixed(2)} 元`;
}

export interface OrdersTableActions {
  onConfirm: (order: Order) => void;
  onCancel: (order: Order) => void;
  onDelete: (order: Order) => void;
}

export interface OrdersTableProps extends OrdersTableActions {
  orders: Order[];
  total: number;
  limit: number;
  offset: number;
  onOffsetChange: (offset: number) => void;
  loading?: boolean;
}

function buildColumns(actions: OrdersTableActions): ColumnDef<Order>[] {
  return [
    { accessorKey: "id", header: "ID", cell: ({ row }) => <span>{row.original.id}</span> },
    { accessorKey: "customer_name", header: "客户" },
    {
      accessorKey: "status",
      header: "状态",
      cell: ({ row }) => (
        <Badge variant={STATUS_VARIANT[row.original.status]}>
          {STATUS_LABEL[row.original.status]}
        </Badge>
      ),
    },
    {
      id: "lines",
      header: "明细",
      cell: ({ row }) => <span>{row.original.lines.length} 行</span>,
    },
    {
      accessorKey: "total_cents",
      header: () => <span className="block text-right">金额</span>,
      cell: ({ row }) => (
        <span className="block text-right tabular-nums">
          {formatCents(row.original.total_cents)}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <span className="block text-right">操作</span>,
      cell: ({ row }) => {
        const order = row.original;
        return (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={order.status !== "draft"}
              onClick={() => actions.onConfirm(order)}
            >
              确认
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={order.status === "cancelled"}
              onClick={() => actions.onCancel(order)}
            >
              取消
            </Button>
            <Button variant="ghost" size="sm" onClick={() => actions.onDelete(order)}>
              删除
            </Button>
          </div>
        );
      },
    },
  ];
}

// 纯渲染组件: 数据与分页状态由页面通过 props 注入, 表格自身不发请求。
export function OrdersTable({
  orders,
  total,
  limit,
  offset,
  onOffsetChange,
  loading = false,
  onConfirm,
  onCancel,
  onDelete,
}: OrdersTableProps) {
  const table = useReactTable({
    data: orders,
    columns: buildColumns({ onConfirm, onCancel, onDelete }),
    getCoreRowModel: getCoreRowModel(),
  });
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const pageIndex = Math.floor(offset / limit);

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => (
                  <TableHead key={header.id}>
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-20 text-center text-muted-foreground">
                  {loading ? "加载中" : "还没有订单"}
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
      </div>
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          共 {total} 条 · 第 {pageIndex + 1} / {pageCount} 页
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={offset === 0}
            onClick={() => onOffsetChange(Math.max(0, offset - limit))}
          >
            上一页
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={offset + limit >= total}
            onClick={() => onOffsetChange(offset + limit)}
          >
            下一页
          </Button>
        </div>
      </div>
    </div>
  );
}
