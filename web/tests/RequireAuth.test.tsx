import { RequireAuth } from "@/features/iam/auth/RequireAuth";
import { authToken } from "@/lib/auth-token";
import { screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockFetch } from "./mock-fetch";
import { LocationProbe, jsonResponse, makeMe, renderWithProviders } from "./utils";

function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <>
            <p>登录页</p>
            <LocationProbe />
          </>
        }
      />
      <Route
        path="/users"
        element={
          <RequireAuth>
            <p>受保护内容</p>
          </RequireAuth>
        }
      />
    </Routes>
  );
}

describe("RequireAuth", () => {
  beforeEach(() => {
    authToken.clear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    authToken.clear();
  });

  it("should_redirect_to_login_when_no_token", async () => {
    mockFetch({});
    renderWithProviders(<App />, "/users");

    expect(await screen.findByText("登录页")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/login");
    expect(screen.queryByText("受保护内容")).not.toBeInTheDocument();
  });

  it("should_render_children_when_token_valid", async () => {
    authToken.set("jwt");
    const fetchMock = mockFetch({ "GET /api/v1/auth/me": () => makeMe(["*"]) });
    renderWithProviders(<App />, "/users");

    expect(await screen.findByText("受保护内容")).toBeInTheDocument();
    expect(fetchMock.find("GET", "/api/v1/auth/me")?.headers.get("Authorization")).toBe(
      "Bearer jwt",
    );
  });

  it("should_clear_token_and_redirect_when_me_returns_401", async () => {
    authToken.set("expired");
    mockFetch({
      "GET /api/v1/auth/me": () =>
        jsonResponse({ detail: "令牌已过期", code: "unauthorized" }, 401),
    });
    renderWithProviders(<App />, "/users");

    expect(await screen.findByText("登录页")).toBeInTheDocument();
    await waitFor(() => expect(authToken.get()).toBeNull());
  });
});
