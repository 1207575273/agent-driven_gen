import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, XIcon } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import type { OrderCreate } from "../api";

// 校验规则与后端 schemas.py 对齐(客户名 1~100, sku 1~64, 数量 >=1, 单价 >=0)。
const lineSchema = z.object({
  sku: z.string().min(1, "请填写 SKU").max(64, "最多 64 个字符"),
  quantity: z.coerce.number().int("必须是整数").min(1, "数量至少为 1"),
  unit_price_cents: z.coerce.number().int("必须是整数").min(0, "单价不能为负"),
});

const orderSchema = z.object({
  customer_name: z.string().min(1, "请填写客户名").max(100, "最多 100 个字符"),
  lines: z.array(lineSchema),
});

// zod 4 下 coerce 字段的输入类型是 unknown, 表单值用 input 类型, 提交值用 output 类型。
type OrderFormInput = z.input<typeof orderSchema>;
type OrderFormOutput = z.output<typeof orderSchema>;

const EMPTY_LINE: OrderFormInput["lines"][number] = { sku: "", quantity: 1, unit_price_cents: 0 };

interface OrderFormProps {
  onSubmit: (values: OrderCreate) => void;
  submitting?: boolean;
}

export function OrderForm({ onSubmit, submitting = false }: OrderFormProps) {
  const form = useForm<OrderFormInput, unknown, OrderFormOutput>({
    resolver: zodResolver(orderSchema),
    defaultValues: { customer_name: "", lines: [EMPTY_LINE] },
  });
  const lines = useFieldArray({ control: form.control, name: "lines" });

  return (
    <Form {...form}>
      <form
        data-testid="order-form"
        onSubmit={form.handleSubmit((values) => onSubmit(values))}
        className="flex flex-col gap-4"
      >
        <FormField
          control={form.control}
          name="customer_name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>客户名</FormLabel>
              <FormControl>
                <Input placeholder="例如: 张三" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">明细行</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => lines.append(EMPTY_LINE)}
            >
              <PlusIcon className="size-4" />
              加一行
            </Button>
          </div>
          {lines.fields.map((line, index) => (
            <div key={line.id} className="grid grid-cols-[1fr_6rem_7rem_2rem] items-start gap-2">
              <FormField
                control={form.control}
                name={`lines.${index}.sku`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={index > 0 ? "sr-only" : undefined}>SKU</FormLabel>
                    <FormControl>
                      <Input placeholder="sku-001" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`lines.${index}.quantity`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={index > 0 ? "sr-only" : undefined}>数量</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} {...field} value={String(field.value ?? "")} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`lines.${index}.unit_price_cents`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={index > 0 ? "sr-only" : undefined}>单价(分)</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} value={String(field.value ?? "")} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="删除这一行"
                className={index === 0 ? "mt-6" : undefined}
                disabled={lines.fields.length === 1}
                onClick={() => lines.remove(index)}
              >
                <XIcon className="size-4" />
              </Button>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={submitting}>
            {submitting ? "提交中" : "创建订单"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
