import { RequireAuth } from "@/features/iam/auth/RequireAuth";
import { LoginPage } from "@/features/iam/pages/LoginPage";
import { authToken } from "@/lib/auth-token";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockFetch } from "./mock-fetch";
import { ProbeRoutes, jsonResponse, makeMe, renderWithProviders } from "./utils";

describe("LoginPage", () => {
  beforeEach(() => {
    authToken.clear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    authToken.clear();
  });

  it("should_expose_separate_brand_and_sign_in_surfaces_when_visiting_login", () => {
    renderWithProviders(<LoginPage />, "/login");

    const brand = screen.getByText("DDD Base").closest('[data-slot="login-brand"]');
    const form = screen.getByRole("region", { name: "登录" });
    expect(brand).toBeInTheDocument();
    expect(form).toHaveAttribute("data-slot", "login-form");
    expect(brand).not.toContainElement(form);
    expect(within(form).getByRole("button", { name: "登录" })).toBeVisible();
  });

  it.each([true, false])(
    "should_render_the_development_hint_only_when_DEV_is_enabled (DEV=%s)",
    (development) => {
      vi.stubEnv("DEV", development);
      renderWithProviders(<LoginPage />, "/login");

      const hint = screen.queryByText(/开发环境默认账号/);
      expect(hint !== null).toBe(development);
    },
  );

  it("should_show_validation_errors_when_submitting_empty_form", async () => {
    const fetchMock = mockFetch({});
    renderWithProviders(<LoginPage />, "/login");

    await userEvent.click(screen.getByRole("button", { name: "登录" }));

    expect(await screen.findByText("请输入用户名")).toBeInTheDocument();
    expect(screen.getByText("请输入密码")).toBeInTheDocument();
    expect(fetchMock.calls).toHaveLength(0);
  });

  it("should_store_token_and_redirect_when_login_succeeds", async () => {
    const fetchMock = mockFetch({
      "POST /api/v1/auth/login": () => ({
        access_token: "jwt-token",
        token_type: "bearer",
        expires_in_minutes: 60,
      }),
    });
    renderWithProviders(<ProbeRoutes element={<LoginPage />} />, "/login");

    await userEvent.type(screen.getByLabelText("用户名"), "admin");
    await userEvent.type(screen.getByLabelText("密码"), "admin123");
    await userEvent.click(screen.getByRole("button", { name: "登录" }));

    await waitFor(() => expect(authToken.get()).toBe("jwt-token"));
    expect(fetchMock.find("POST", "/api/v1/auth/login")?.body).toEqual({
      username: "admin",
      password: "admin123",
    });
    // 已持有令牌时 LoginPage 自己会跳到 /, 探针路径应变化
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/"));
  });

  it("should_return_to_the_protected_page_when_signing_in_from_a_deep_link", async () => {
    mockFetch({
      "POST /api/v1/auth/login": () => ({
        access_token: "jwt-token",
        token_type: "bearer",
        expires_in_minutes: 60,
      }),
      "GET /api/v1/auth/me": () => makeMe(["*"]),
    });
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<p>工作台入口</p>} />
        <Route
          path="/users"
          element={
            <RequireAuth>
              <p>用户入口</p>
            </RequireAuth>
          }
        />
      </Routes>,
      "/users",
    );

    await userEvent.type(await screen.findByLabelText("用户名"), "admin");
    await userEvent.type(screen.getByLabelText("密码"), "admin123");
    await userEvent.click(screen.getByRole("button", { name: "登录" }));

    expect(await screen.findByText("用户入口")).toBeVisible();
  });

  it("should_show_backend_detail_when_credentials_are_wrong", async () => {
    mockFetch({
      "POST /api/v1/auth/login": () =>
        jsonResponse({ detail: "用户名或密码错误", code: "invalid_credentials" }, 401),
    });
    renderWithProviders(<LoginPage />, "/login");

    await userEvent.type(screen.getByLabelText("用户名"), "admin");
    await userEvent.type(screen.getByLabelText("密码"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "登录" }));

    const form = screen.getByTestId("login-form");
    expect(await within(form).findByRole("alert")).toHaveTextContent("用户名或密码错误");
    expect(authToken.get()).toBeNull();
  });

  it("should_toggle_password_visibility_when_clicking_eye_button", async () => {
    mockFetch({});
    renderWithProviders(<LoginPage />, "/login");
    const input = screen.getByLabelText("密码");
    expect(input).toHaveAttribute("type", "password");

    await userEvent.click(screen.getByRole("button", { name: "显示密码" }));

    expect(input).toHaveAttribute("type", "text");
  });
});
