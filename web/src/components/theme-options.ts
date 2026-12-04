import { Laptop, Moon, Sun } from "lucide-react";

export const THEME_OPTIONS = [
  { value: "light", label: "浅色", description: "始终使用浅色界面。", icon: Sun },
  { value: "dark", label: "深色", description: "始终使用深色界面。", icon: Moon },
  { value: "system", label: "跟随系统", description: "随设备的外观设置变化。", icon: Laptop },
] as const;
