import "@tanstack/react-table";

// 给列定义补 meta: 中文标题(列显隐菜单用)与单元格样式。
declare module "@tanstack/react-table" {
  interface ColumnMeta<TData, TValue> {
    title?: string;
    className?: string;
    pinEnd?: boolean;
  }
}
