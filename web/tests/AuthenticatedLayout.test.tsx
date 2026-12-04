import { AuthenticatedLayout } from "@/components/layout/authenticated-layout";
import { Main, PageHeader } from "@/components/layout/main";
import { screen, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "./utils";

function renderLayout() {
  renderWithProviders(
    <Routes>
      <Route element={<AuthenticatedLayout />}>
        <Route
          index
          element={
            <Main>
              <PageHeader title="工作台" />
            </Main>
          }
        />
      </Route>
    </Routes>,
  );
}

describe("AuthenticatedLayout", () => {
  it("should_expose_one_main_landmark_when_a_page_uses_the_shared_layout", () => {
    renderLayout();

    expect(within(screen.getByRole("main")).getByRole("heading", { name: "工作台" })).toBeVisible();
  });

  it("should_target_the_page_landmark_when_skipping_navigation", () => {
    renderLayout();

    const skipLink = screen.getByRole("link", { name: "跳到主内容" });
    const target = document.querySelector(skipLink.getAttribute("href") ?? "#missing");
    expect(target).toHaveAttribute("tabindex", "-1");
    expect(target).toBe(screen.getByRole("main"));
  });
});
