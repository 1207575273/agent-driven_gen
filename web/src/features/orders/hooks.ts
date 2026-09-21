import { ApiError } from "@/lib/api";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { type OrderCreate, type OrderUpdate, ordersApi } from "./api";

export const ORDERS_KEY = ["orders"] as const;

// 分页列表: queryKey 带 limit/offset, keepPreviousData 让翻页不闪空白。
export function useOrdersQuery(limit: number, offset: number) {
  return useQuery({
    queryKey: [...ORDERS_KEY, { limit, offset }],
    queryFn: () => ordersApi.list({ limit, offset }),
    placeholderData: keepPreviousData,
  });
}

function describeError(error: unknown): string {
  return error instanceof ApiError ? error.detail : "请求失败";
}

// 写操作: 成功后失效所有分页缓存并提示; 失败统一 toast 后端给的 detail。
export function useOrderMutations() {
  const queryClient = useQueryClient();
  const onSuccess = (message: string) => () => {
    void queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
    toast.success(message);
  };
  const onError = (error: unknown) => {
    toast.error(describeError(error));
  };

  const create = useMutation({
    mutationFn: (body: OrderCreate) => ordersApi.create(body),
    onSuccess: onSuccess("订单已创建"),
    onError,
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: number; body: OrderUpdate }) => ordersApi.update(id, body),
    onSuccess: onSuccess("订单已更新"),
    onError,
  });
  const confirm = useMutation({
    mutationFn: (id: number) => ordersApi.confirm(id),
    onSuccess: onSuccess("订单已确认"),
    onError,
  });
  const cancel = useMutation({
    mutationFn: (id: number) => ordersApi.cancel(id),
    onSuccess: onSuccess("订单已取消"),
    onError,
  });
  const remove = useMutation({
    mutationFn: (id: number) => ordersApi.remove(id),
    onSuccess: onSuccess("订单已删除"),
    onError,
  });

  return { create, update, confirm, cancel, remove };
}
