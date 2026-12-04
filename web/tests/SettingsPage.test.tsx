import { SettingsPage } from "@/features/iam/pages/SettingsPage";
import { authToken } from "@/lib/auth-token";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider } from "next-themes";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockFetch } from "./mock-fetch";
import { makeMe, renderWithProviders } from "./utils";

describe("SettingsPage", () => {
  beforeEach(() => authToken.set("jwt"));
  afterEach(() => {
    vi.unstubAllGlobals();
    authToken.clear();
    localStorage.removeItem("theme");
    document.documentElement.classList.remove("dark", "light");
    document.documentElement.style.removeProperty("color-scheme");
  });

  it("should_identify_the_current_account_when_opening_the_security_deep_link", async () => {
    mockFetch({ "GET /api/v1/auth/me": () => makeMe([]) });
    renderWithProviders(<SettingsPage />, "/settings?tab=security");

    expect(screen.getByRole("tabpanel", { name: "安全" })).toBeVisible();
    const account = await screen.findByRole("region", { name: "当前账号" });
    expect(within(account).getByText("@admin")).toBeVisible();
  });

  it("should_activate_the_focused_tab_only_when_confirmed_with_the_keyboard", async () => {
    mockFetch({ "GET /api/v1/auth/me": () => makeMe([]) });
    renderWithProviders(<SettingsPage />, "/settings?tab=security");

    const security = screen.getByRole("tab", { name: "安全" });
    const appearance = screen.getByRole("tab", { name: "外观" });
    await userEvent.click(security);
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(appearance).toHaveFocus());
    expect(security).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("tabpanel", { name: "外观" })).toBeVisible();
  });

  it("should_pair_each_theme_choice_with_a_decorative_preview_when_viewing_appearance", () => {
    mockFetch({ "GET /api/v1/auth/me": () => makeMe([]) });
    renderWithProviders(<SettingsPage />, "/settings?tab=appearance");

    for (const [value, label] of [
      ["light", "浅色"],
      ["dark", "深色"],
      ["system", "跟随系统"],
    ]) {
      const choice = screen.getByRole("radio", { name: label });
      const preview = choice.closest("label")?.querySelector(`[data-theme-preview="${value}"]`);
      expect(preview).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("should_apply_the_theme_when_navigating_choices_with_arrow_keys", async () => {
    mockFetch({ "GET /api/v1/auth/me": () => makeMe([]) });
    renderWithProviders(
      <ThemeProvider attribute="class" defaultTheme="light">
        <SettingsPage />
      </ThemeProvider>,
      "/settings?tab=appearance",
    );

    const user = userEvent.setup();
    const dark = screen.getByRole("radio", { name: "深色" });
    await user.click(screen.getByRole("radio", { name: "浅色" }));
    await user.keyboard("{ArrowRight>}");
    await waitFor(() => expect(dark).toHaveFocus());
    await user.keyboard("{/ArrowRight}");
    expect(dark).toBeChecked();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("should_expose_the_permission_codes_on_demand_when_the_profile_has_concrete_permissions", async () => {
    mockFetch({ "GET /api/v1/auth/me": () => makeMe(["user:read", "role:read"]) });
    renderWithProviders(<SettingsPage />, "/settings");

    const summary = await screen.findByText("查看 2 项权限");
    const details = summary.closest("details");
    expect(details).not.toHaveAttribute("open");
    await userEvent.click(summary);
    expect(details).toHaveAttribute("open");
    expect(screen.getByText("user:read")).toBeVisible();
    await userEvent.click(summary);
    expect(details).not.toHaveAttribute("open");
  });

  it("should_describe_wildcard_access_when_the_profile_has_all_permissions", async () => {
    mockFetch({ "GET /api/v1/auth/me": () => makeMe(["*"]) });
    renderWithProviders(<SettingsPage />, "/settings");

    expect(await screen.findByText("全部权限")).toBeVisible();
    expect(screen.queryByText("*")).not.toBeInTheDocument();
  });
});
