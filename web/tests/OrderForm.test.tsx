import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OrderForm } from "../src/features/orders/components/OrderForm";

// 只测表单自身的 zod 校验与提交值, 不涉及网络。
describe("OrderForm 校验", () => {
  it("should show errors and skip onSubmit when customer name empty and quantity zero", async () => {
    const onSubmit = vi.fn();
    render(<OrderForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText("数量"), { target: { value: "0" } });
    fireEvent.submit(screen.getByTestId("order-form"));

    expect(await screen.findByText("请填写客户名")).toBeInTheDocument();
    expect(await screen.findByText("数量至少为 1")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("should call onSubmit with coerced numeric payload when valid", async () => {
    const onSubmit = vi.fn();
    render(<OrderForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText("客户名"), { target: { value: "张三" } });
    fireEvent.change(screen.getByLabelText("SKU"), { target: { value: "sku-1" } });
    fireEvent.change(screen.getByLabelText("数量"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("单价(分)"), { target: { value: "150" } });
    fireEvent.submit(screen.getByTestId("order-form"));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      customer_name: "张三",
      lines: [{ sku: "sku-1", quantity: 2, unit_price_cents: 150 }],
    });
  });

  it("should append and remove line rows", () => {
    render(<OrderForm onSubmit={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "加一行" }));
    expect(screen.getAllByLabelText("SKU")).toHaveLength(2);

    fireEvent.click(screen.getAllByRole("button", { name: "删除这一行" })[1] as HTMLElement);
    expect(screen.getAllByLabelText("SKU")).toHaveLength(1);
  });
});
