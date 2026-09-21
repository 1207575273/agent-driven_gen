"""iam 接口集成测试: 真实路由 + 真实守卫 + 真实 JWT + 内存 SQLite, 只走 GET / POST。"""

from httpx import AsyncClient

from conftest import ADMIN_PASSWORD, ADMIN_USERNAME, MEMBER_PASSWORD, MEMBER_USERNAME, SeededUsers

AUTH = "/api/v1/auth"
USERS = "/api/v1/users"
ROLES = "/api/v1/roles"


# ---- auth ----
async def test_should_login_and_read_me(client: AsyncClient, seeded: SeededUsers) -> None:
    login = await client.post(f"{AUTH}/login", json={"username": ADMIN_USERNAME, "password": ADMIN_PASSWORD})

    assert login.status_code == 200
    token = login.json()["access_token"]
    me = await client.get(f"{AUTH}/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    body = me.json()
    assert body["username"] == ADMIN_USERNAME
    assert [r["code"] for r in body["roles"]] == ["platform_admin"]
    assert body["permission_codes"] == ["*"]
    assert "password_hash" not in body


async def test_should_reject_wrong_password_with_401(client: AsyncClient, seeded: SeededUsers) -> None:
    resp = await client.post(f"{AUTH}/login", json={"username": ADMIN_USERNAME, "password": "nope"})

    assert resp.status_code == 401
    assert resp.json()["code"] == "invalid_credentials"


async def test_should_change_own_password(client: AsyncClient, member_client: AsyncClient) -> None:
    resp = await member_client.post(
        f"{AUTH}/change-password", json={"old_password": MEMBER_PASSWORD, "new_password": "newpass123"}
    )

    assert resp.status_code == 200
    relogin = await client.post(f"{AUTH}/login", json={"username": MEMBER_USERNAME, "password": "newpass123"})
    assert relogin.status_code == 200


async def test_should_reject_change_password_with_wrong_old(member_client: AsyncClient) -> None:
    resp = await member_client.post(
        f"{AUTH}/change-password", json={"old_password": "nope", "new_password": "newpass123"}
    )

    assert resp.status_code == 400
    assert resp.json()["code"] == "wrong_password"


# ---- users ----
async def test_should_create_list_update_and_delete_user(admin_client: AsyncClient) -> None:
    created = await admin_client.post(
        USERS, json={"username": "carol", "display_name": "Carol", "password": "pw123456", "role_codes": ["member"]}
    )
    assert created.status_code == 201
    user_id = created.json()["id"]
    assert [r["code"] for r in created.json()["roles"]] == ["member"]

    page = await admin_client.get(f"{USERS}?limit=10&offset=0")
    assert page.json()["total"] == 3

    updated = await admin_client.post(f"{USERS}/{user_id}/update", json={"display_name": "Carol X", "is_active": False})
    assert updated.json()["display_name"] == "Carol X"
    assert updated.json()["is_active"] is False

    deleted = await admin_client.post(f"{USERS}/{user_id}/delete")
    assert deleted.json() == {"success": True}
    assert (await admin_client.get(f"{USERS}/{user_id}")).status_code == 404


async def test_should_block_deactivated_user_immediately(
    client: AsyncClient, admin_client: AsyncClient, seeded: SeededUsers
) -> None:
    from conftest import bearer

    await admin_client.post(f"{USERS}/{seeded.member_id}/update", json={"is_active": False})

    # 令牌本身仍有效, 但守卫每次回库校验 is_active, 停用即时生效
    resp = await client.get(f"{AUTH}/me", headers=bearer(seeded.member_id))
    assert resp.status_code == 401
    login = await client.post(f"{AUTH}/login", json={"username": MEMBER_USERNAME, "password": MEMBER_PASSWORD})
    assert login.json()["code"] == "user_inactive"


async def test_should_assign_roles_and_gain_permissions(
    client: AsyncClient, admin_client: AsyncClient, seeded: SeededUsers
) -> None:
    from conftest import bearer

    role = await admin_client.post(
        ROLES, json={"code": "user_viewer", "name": "看用户", "permission_codes": ["user:read"]}
    )
    assert role.status_code == 201
    before = await client.get(USERS, headers=bearer(seeded.member_id))
    assert before.status_code == 403

    assigned = await admin_client.post(
        f"{USERS}/{seeded.member_id}/roles", json={"role_codes": ["member", "user_viewer"]}
    )
    assert [r["code"] for r in assigned.json()["roles"]] == ["member", "user_viewer"]

    after = await client.get(USERS, headers=bearer(seeded.member_id))
    assert after.status_code == 200
    still_forbidden = await client.post(
        USERS, json={"username": "x", "display_name": "x", "password": "pw123456"}, headers=bearer(seeded.member_id)
    )
    assert still_forbidden.status_code == 403


async def test_should_reject_duplicate_username_with_409(admin_client: AsyncClient) -> None:
    resp = await admin_client.post(
        USERS, json={"username": ADMIN_USERNAME, "display_name": "dup", "password": "pw123456"}
    )

    assert resp.status_code == 409
    assert resp.json()["code"] == "username_taken"


# ---- roles ----
async def test_should_list_permission_catalog(admin_client: AsyncClient) -> None:
    resp = await admin_client.get("/api/v1/permissions")

    assert resp.status_code == 200
    items = resp.json()
    iam_codes = {"*", "user:read", "user:write", "role:read", "role:write"}
    assert iam_codes <= {item["code"] for item in items}
    # 其他已启用模块的权限码也会出现在目录里, 只断言 iam 自己的归属正确
    assert all(item["module"] == "iam" for item in items if item["code"] in iam_codes)


async def test_should_manage_role_lifecycle(admin_client: AsyncClient) -> None:
    created = await admin_client.post(ROLES, json={"code": "auditor", "name": "审计"})
    assert created.status_code == 201
    role_id = created.json()["id"]

    perms = await admin_client.post(
        f"{ROLES}/{role_id}/permissions", json={"permission_codes": ["role:read", "user:read"]}
    )
    assert perms.json()["permission_codes"] == ["role:read", "user:read"]

    renamed = await admin_client.post(f"{ROLES}/{role_id}/update", json={"name": "审计员"})
    assert renamed.json()["name"] == "审计员"

    page = await admin_client.get(f"{ROLES}?limit=10")
    assert page.json()["total"] == 3

    deleted = await admin_client.post(f"{ROLES}/{role_id}/delete")
    assert deleted.json() == {"success": True}
    assert (await admin_client.get(f"{ROLES}/{role_id}")).status_code == 404


async def test_should_reject_unknown_permission_code_with_400(admin_client: AsyncClient) -> None:
    resp = await admin_client.post(ROLES, json={"code": "x", "name": "X", "permission_codes": ["ghost:fly"]})

    assert resp.status_code == 400
    assert resp.json()["code"] == "unknown_permission"


async def test_should_protect_system_role_and_held_role_from_deletion(admin_client: AsyncClient) -> None:
    page = (await admin_client.get(f"{ROLES}?limit=10")).json()
    member = next(r for r in page["items"] if r["code"] == "member")

    resp = await admin_client.post(f"{ROLES}/{member['id']}/delete")

    assert resp.status_code == 400
    assert resp.json()["code"] == "role_protected"


async def test_should_validate_role_code_format(admin_client: AsyncClient) -> None:
    assert (await admin_client.post(ROLES, json={"code": "Bad Code", "name": "X"})).status_code == 422


# ---- server-side list query ----
async def test_should_filter_users_by_query_status_and_role(admin_client: AsyncClient) -> None:
    await admin_client.post(USERS, json={"username": "carol", "display_name": "Carol Lee", "password": "pw123456"})
    await admin_client.post(
        USERS, json={"username": "dave", "display_name": "Dave", "password": "pw123456", "role_codes": ["member"]}
    )
    dave_id = (await admin_client.get(f"{USERS}?q=dave")).json()["items"][0]["id"]
    await admin_client.post(f"{USERS}/{dave_id}/update", json={"is_active": False})

    by_q = (await admin_client.get(f"{USERS}?q=Lee")).json()
    by_status = (await admin_client.get(f"{USERS}?is_active=false")).json()
    by_role = (await admin_client.get(f"{USERS}?role=member")).json()
    combined = (await admin_client.get(f"{USERS}?role=member&is_active=true")).json()

    assert [u["username"] for u in by_q["items"]] == ["carol"]
    assert [u["username"] for u in by_status["items"]] == ["dave"]
    assert {u["username"] for u in by_role["items"]} == {"bob", "dave"}
    assert [u["username"] for u in combined["items"]] == ["bob"]
    assert by_role["total"] == 2


async def test_should_sort_users_and_keep_total_across_pages(admin_client: AsyncClient) -> None:
    for name in ("zed", "amy"):
        await admin_client.post(USERS, json={"username": name, "display_name": name, "password": "pw123456"})

    desc = (await admin_client.get(f"{USERS}?sort=username&order=desc&limit=2&offset=0")).json()
    page2 = (await admin_client.get(f"{USERS}?sort=username&order=desc&limit=2&offset=2")).json()

    assert [u["username"] for u in desc["items"]] == ["zed", "bob"]
    assert [u["username"] for u in page2["items"]] == ["amy", "admin"]
    assert desc["total"] == page2["total"] == 4


async def test_should_reject_unknown_sort_field_and_unknown_query_param(admin_client: AsyncClient) -> None:
    assert (await admin_client.get(f"{USERS}?sort=password_hash")).status_code == 422
    assert (await admin_client.get(f"{USERS}?limit=0")).status_code == 422
    assert (await admin_client.get(f"{ROLES}?sort=nope")).status_code == 422


async def test_should_filter_roles_by_query(admin_client: AsyncClient) -> None:
    await admin_client.post(ROLES, json={"code": "auditor", "name": "审计员"})

    by_code = (await admin_client.get(f"{ROLES}?q=audit")).json()
    by_name = (await admin_client.get(f"{ROLES}?q=管理员")).json()
    system_only = (await admin_client.get(f"{ROLES}?is_system=true&sort=code")).json()

    assert [r["code"] for r in by_code["items"]] == ["auditor"]
    assert [r["code"] for r in by_name["items"]] == ["platform_admin"]
    assert [r["code"] for r in system_only["items"]] == ["member", "platform_admin"]
