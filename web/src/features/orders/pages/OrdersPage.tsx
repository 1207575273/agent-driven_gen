import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useState } from "react";
import type { Order, OrderCreate } from "../api";
import { OrderForm } from "../components/OrderForm";
import { OrdersTable } from "../components/OrdersTable";
import { useOrderMutations, useOrdersQuery } from "../hooks";

export const PAGE_SIZE = 10;

// 页面只做编排: hooks 管数据, OrderForm / OrdersTable 管渲染。
export function OrdersPage() {
  const [offset, setOffset] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const { data, isLoading } = useOrdersQuery(PAGE_SIZE, offset);
  const { create, confirm, cancel, remove } = useOrderMutations();

  const handleCreate = (values: OrderCreate) => {
    create.mutate(values, { onSuccess: () => setDialogOpen(false) });
  };
  const handleDelete = (order: Order) => {
    if (window.confirm(`删除订单 #${order.id}(${order.customer_name})?`)) {
      remove.mutate(order.id);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">订单</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            参考模块: 草稿可确认或取消, 已确认只能取消, 已取消不可再动。
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button>新建订单</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>新建订单</DialogTitle>
              <DialogDescription>至少一行明细才能确认; 单价按分计。</DialogDescription>
            </DialogHeader>
            <OrderForm onSubmit={handleCreate} submitting={create.isPending} />
          </DialogContent>
        </Dialog>
      </div>

      <OrdersTable
        orders={data?.items ?? []}
        total={data?.total ?? 0}
        limit={PAGE_SIZE}
        offset={offset}
        onOffsetChange={setOffset}
        loading={isLoading}
        onConfirm={(order) => confirm.mutate(order.id)}
        onCancel={(order) => cancel.mutate(order.id)}
        onDelete={handleDelete}
      />
    </div>
  );
}
