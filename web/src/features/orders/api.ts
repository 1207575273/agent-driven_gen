import { type Schemas, api, unwrap } from "@/lib/api";

// orders 接口封装: 路径、方法、入出参全部由 schema.d.ts 约束, 改后端契约这里会直接编译报错。
export type Order = Schemas["OrderPublic"];
export type OrderCreate = Schemas["OrderCreate"];
export type OrderUpdate = Schemas["OrderUpdate"];
export type OrderStatus = Schemas["OrderStatus"];
export type OrderPage = Schemas["Page_OrderPublic_"];

export interface ListParams {
  limit: number;
  offset: number;
}

// 更新 / 状态流转 / 删除都走 POST 子路径, 与后端"只用 GET / POST"约定一致。
export const ordersApi = {
  list: async (params: ListParams): Promise<OrderPage> =>
    unwrap(await api.GET("/api/v1/orders", { params: { query: params } })),
  get: async (id: number): Promise<Order> =>
    unwrap(await api.GET("/api/v1/orders/{order_id}", { params: { path: { order_id: id } } })),
  create: async (body: OrderCreate): Promise<Order> =>
    unwrap(await api.POST("/api/v1/orders", { body })),
  update: async (id: number, body: OrderUpdate): Promise<Order> =>
    unwrap(
      await api.POST("/api/v1/orders/{order_id}/update", {
        params: { path: { order_id: id } },
        body,
      }),
    ),
  confirm: async (id: number): Promise<Order> =>
    unwrap(
      await api.POST("/api/v1/orders/{order_id}/confirm", { params: { path: { order_id: id } } }),
    ),
  cancel: async (id: number): Promise<Order> =>
    unwrap(
      await api.POST("/api/v1/orders/{order_id}/cancel", { params: { path: { order_id: id } } }),
    ),
  remove: async (id: number): Promise<{ [key: string]: boolean }> =>
    unwrap(
      await api.POST("/api/v1/orders/{order_id}/delete", { params: { path: { order_id: id } } }),
    ),
};
