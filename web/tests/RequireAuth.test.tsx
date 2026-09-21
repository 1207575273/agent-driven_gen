import { authToken } from "@/lib/auth-token";
import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RequireAuth } from "../src/features/iam/auth/RequireAuth";
import { jsonResponse, makeMe, renderWithProviders } from "./utils";

function App() {
  return (
    <Routes>
      <Route path="/login" element={<div>登录页</div>} />
      <Route
        path="/secret"
        element={
          <RequireAuth>
            <div>受保护内容</div>
          </RequireAuth>
        }
      />
    </Routes>
  );
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  authToken.clear();
  fetchMock = vi.fn(async (request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === "/api/v1/auth/me") {
      const auth = request.headers.get("Authorization");
      if (auth === "Bearer good") {
        return jsonResponse(makeMe(["*"]));
      }
      return jsonResponse({ detail: "invalid token", code: "unauthorized" }, 401);
    }
    throw new Error(`unhandled fetch: ${request.method} ${url.pathname}`);
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  authToken.clear();
});

describe("RequireAuth", () => {
  it("should redirect to /login when there is no token", async () => {
    renderWithProviders(<App />, "/secret");

    expect(await screen.findByText("登录页")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("should render children when /me succeeds with a valid token", async () => {
    authToken.set("good");

    renderWithProviders(<App />, "/secret");

    expect(await screen.findByText("受保护内容")).toBeInTheDocument();
  });

  it("should clear token and redirect when /me returns 401", async () => {
    authToken.set("expired");

    renderWithProviders(<App />, "/secret");

    expect(await screen.findByText("登录页")).toBeInTheDocument();
    expect(authToken.get()).toBeNull();
  });
});
