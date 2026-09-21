import { type TableUrlStateOptions, useTableUrlState } from "@/hooks/use-table-url-state";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";

const OPTIONS: TableUrlStateOptions = {
  defaultPageSize: 10,
  defaultSorting: [{ id: "created_at", desc: true }],
  columnFilters: [
    { columnId: "is_active", searchKey: "is_active", type: "boolean" },
    { columnId: "roles", searchKey: "role", type: "array" },
  ],
};

// 同时暴露表格状态与当前 URL 查询串, 断言"状态 <-> URL"双向一致
function setup(initialSearch = "", options: TableUrlStateOptions = OPTIONS) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[`/users${initialSearch}`]}>{children}</MemoryRouter>
  );
  return renderHook(() => ({ state: useTableUrlState(options), search: useLocation().search }), {
    wrapper,
  });
}

describe("useTableUrlState", () => {
  it("should_use_defaults_when_url_is_empty", () => {
    const { result } = setup();

    expect(result.current.state.pagination).toEqual({ pageIndex: 0, pageSize: 10 });
    expect(result.current.state.sorting).toEqual([{ id: "created_at", desc: true }]);
    expect(result.current.state.globalFilter).toBe("");
    expect(result.current.state.columnFilters).toEqual([]);
  });

  it("should_parse_state_from_url_when_search_params_present", () => {
    const { result } = setup(
      "?page=3&size=20&q=al&sort=username&order=asc&is_active=true&role=member&role=admin",
    );

    expect(result.current.state.pagination).toEqual({ pageIndex: 2, pageSize: 20 });
    expect(result.current.state.sorting).toEqual([{ id: "username", desc: false }]);
    expect(result.current.state.globalFilter).toBe("al");
    expect(result.current.state.columnFilters).toEqual([
      { id: "is_active", value: ["true"] },
      { id: "roles", value: ["member", "admin"] },
    ]);
  });

  it("should_write_page_and_size_to_url_and_omit_defaults_when_paginating", () => {
    const { result } = setup();

    act(() => result.current.state.onPaginationChange({ pageIndex: 1, pageSize: 20 }));
    expect(result.current.search).toBe("?page=2&size=20");

    act(() => result.current.state.onPaginationChange({ pageIndex: 0, pageSize: 10 }));
    expect(result.current.search).toBe("");
  });

  it("should_support_updater_function_when_changing_pagination", () => {
    const { result } = setup("?page=2");

    act(() =>
      result.current.state.onPaginationChange((old) => ({ ...old, pageIndex: old.pageIndex + 1 })),
    );

    expect(result.current.search).toBe("?page=3");
    expect(result.current.state.pagination.pageIndex).toBe(2);
  });

  it("should_write_sort_and_reset_page_when_sorting_changes", () => {
    const { result } = setup("?page=4");

    act(() => result.current.state.onSortingChange([{ id: "username", desc: true }]));
    expect(result.current.search).toBe("?sort=username&order=desc");

    act(() => result.current.state.onSortingChange([]));
    expect(result.current.search).toBe("");
    expect(result.current.state.sorting).toEqual(OPTIONS.defaultSorting);
  });

  it("should_write_q_and_reset_page_when_global_filter_changes", () => {
    const { result } = setup("?page=2&size=20");

    act(() => result.current.state.onGlobalFilterChange("  alice "));
    expect(result.current.search).toBe("?size=20&q=alice");

    act(() => result.current.state.onGlobalFilterChange(""));
    expect(result.current.search).toBe("?size=20");
  });

  it("should_write_repeated_keys_and_reset_page_when_column_filters_change", () => {
    const { result } = setup("?page=2");

    act(() =>
      result.current.state.onColumnFiltersChange([
        { id: "roles", value: ["member", "admin"] },
        { id: "is_active", value: ["false"] },
      ]),
    );
    expect(result.current.search).toBe("?is_active=false&role=member&role=admin");

    act(() => result.current.state.onColumnFiltersChange([]));
    expect(result.current.search).toBe("");
  });

  it("should_ignore_unknown_column_filters_when_not_configured", () => {
    const { result } = setup();

    act(() => result.current.state.onColumnFiltersChange([{ id: "unknown", value: ["x"] }]));

    expect(result.current.search).toBe("");
  });

  it("should_jump_to_last_page_when_current_page_exceeds_page_count", () => {
    const { result } = setup("?page=9");

    act(() => result.current.state.ensurePageInRange(3));
    expect(result.current.search).toBe("?page=3");

    act(() => result.current.state.ensurePageInRange(1));
    expect(result.current.search).toBe("");
  });

  it("should_clear_managed_keys_only_when_reset", () => {
    const { result } = setup("?page=2&q=a&sort=id&order=asc&role=member&tab=x");

    act(() => result.current.state.reset());

    expect(result.current.search).toBe("?tab=x");
  });
});
