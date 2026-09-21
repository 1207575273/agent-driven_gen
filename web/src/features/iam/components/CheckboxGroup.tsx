import { Checkbox } from "@/components/ui/checkbox";

export interface CheckboxOption {
  value: string;
  label: string;
  hint?: string;
}

interface CheckboxGroupProps {
  name: string;
  options: CheckboxOption[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}

// 受控多选(角色 / 权限码都用它), 顺序按 options 给定顺序保留。
export function CheckboxGroup({ name, options, value, onChange, disabled }: CheckboxGroupProps) {
  const toggle = (item: string, checked: boolean) => {
    const next = checked ? [...value, item] : value.filter((v) => v !== item);
    onChange(options.map((o) => o.value).filter((v) => next.includes(v)));
  };
  return (
    <div className="flex flex-col gap-2">
      {options.map((option) => {
        const id = `${name}-${option.value}`;
        return (
          <label key={option.value} htmlFor={id} className="flex items-start gap-2 text-sm">
            <Checkbox
              id={id}
              name={name}
              value={option.value}
              disabled={disabled}
              checked={value.includes(option.value)}
              onCheckedChange={(checked) => toggle(option.value, checked === true)}
              className="mt-0.5"
            />
            <span className="flex flex-col">
              <span>{option.label}</span>
              {option.hint ? (
                <span className="text-xs text-muted-foreground">{option.hint}</span>
              ) : null}
            </span>
          </label>
        );
      })}
    </div>
  );
}
