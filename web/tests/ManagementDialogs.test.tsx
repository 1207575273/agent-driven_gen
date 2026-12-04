import { RolesDialogs } from "@/features/iam/components/roles-dialogs";
import { RolesProvider, useRoles } from "@/features/iam/components/roles-provider";
import { UsersDialogs } from "@/features/iam/components/users-dialogs";
import { UsersProvider, useUsers } from "@/features/iam/components/users-provider";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ROLES, makeUser, renderWithProviders } from "./utils";

function RoleEditors() {
  const { setOpen, setCurrentRow } = useRoles();
  return (
    <>
      {ROLES.map((role) => (
        <button
          key={role.id}
          type="button"
          onClick={() => {
            setCurrentRow(role);
            setOpen("edit");
          }}
        >
          编辑 {role.code}
        </button>
      ))}
      <RolesDialogs />
    </>
  );
}

const USERS = [makeUser(1, "alice"), makeUser(2, "bob")];
function UserEditors() {
  const { setOpen, setCurrentRow } = useUsers();
  return (
    <>
      {USERS.map((user) => (
        <button
          key={user.id}
          type="button"
          onClick={() => {
            setCurrentRow(user);
            setOpen("edit");
          }}
        >
          编辑 {user.username}
        </button>
      ))}
      <UsersDialogs roleCatalog={{ status: "ready", roles: ROLES }} />
    </>
  );
}

describe("Management dialogs", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("should_keep_the_next_role_editor_open_when_switching_records_quickly", () => {
    renderWithProviders(
      <RolesProvider>
        <RoleEditors />
      </RolesProvider>,
    );
    const first = screen.getByRole("button", { name: "编辑 platform_admin" });
    const second = screen.getByRole("button", { name: "编辑 member" });
    fireEvent.click(first);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "取消" }));
    fireEvent.click(second);
    act(() => vi.advanceTimersByTime(350));

    expect(within(screen.getByRole("dialog")).getByLabelText("角色码")).toHaveValue("member");
  });

  it("should_keep_the_next_user_editor_open_when_switching_records_quickly", () => {
    renderWithProviders(
      <UsersProvider>
        <UserEditors />
      </UsersProvider>,
    );
    const first = screen.getByRole("button", { name: "编辑 alice" });
    const second = screen.getByRole("button", { name: "编辑 bob" });
    fireEvent.click(first);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "取消" }));
    fireEvent.click(second);
    act(() => vi.advanceTimersByTime(350));

    expect(within(screen.getByRole("dialog")).getByLabelText("用户名")).toHaveValue("bob");
  });
});
