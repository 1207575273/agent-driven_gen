import { authToken } from "@/lib/auth-token";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "../src/features/iam/pages/LoginPage";
import { jsonResponse, renderWithProviders } from "./utils";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  authToken.clear();
  fetchMock = vi.fn(async (request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === "/api/v1/auth/login" && request.method === "POST") {
      const body = JSON.parse(await request.clone().text()) as { password: string };
      if (body.password !== "admin123") {
        return jsonResponse(
          { detail: "invalid username or password", code: "invalid_credentials" },
          401,
        );
      }
      return jsonResponse({
        access_token: "tok-123",
        token_type: "bearer",
        expires_in_minutes: 480,
      });
    }
    throw new Error(`unhandled fetch: ${request.method} ${url.pathname}`);
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  authToken.clear();
});

describe("LoginPage", () => {
  it("should show validation errors and not call login when fields are empty", async () => {
    renderWithProviders(<LoginPage />, "/login");

    fireEvent.submit(screen.getByTestId("login-form"));

    expect(await screen.findByText("请输入用户名")).toBeInTheDocument();
    expect(screen.getByText("请输入密码")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("should POST /auth/login and store the token on success", async () => {
    renderWithProviders(<LoginPage />, "/login");

    fireEvent.change(screen.getByLabelText("用户名"), { target: { value: "admin" } });
    fireEvent.change(screen.getByLabelText("密码"), { target: { value: "admin123" } });
    fireEvent.submit(screen.getByTestId("login-form"));

    await waitFor(() => expect(authToken.get()).toBe("tok-123"));
    const request = fetchMock.mock.calls[0]?.[0] as Request;
    expect(request.method).toBe("POST");
    expect(new URL(request.url).pathname).toBe("/api/v1/auth/login");
    expect(JSON.parse(await request.clone().text())).toEqual({
      username: "admin",
      password: "admin123",
    });
  });

  it("should keep token empty when credentials are rejected", async () => {
    renderWithProviders(<LoginPage />, "/login");

    fireEvent.change(screen.getByLabelText("用户名"), { target: { value: "admin" } });
    fireEvent.change(screen.getByLabelText("密码"), { target: { value: "wrong" } });
    fireEvent.submit(screen.getByTestId("login-form"));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await waitFor(() => expect(authToken.get()).toBeNull());
  });
});
