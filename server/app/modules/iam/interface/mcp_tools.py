from app.modules.iam.application.role_service import list_role_page
from app.modules.iam.application.schemas import RoleListQuery, RolePublic
from app.modules.iam.domain.permissions import ROLE_READ
from app.modules.iam.infrastructure.repository import SqlAlchemyRoleRepository
from app.platform.pagination import Page
from app.platform.read_tool import define_read_tool
from app.platform.uow import UnitOfWork


async def list_roles(uow: UnitOfWork, query: RoleListQuery) -> Page[RolePublic]:
    return await list_role_page(SqlAlchemyRoleRepository(uow.session), query)


LIST_ROLES = define_read_tool(
    name="iam_list_roles",
    description="按条件筛选、排序并分页查询 IAM 角色。",
    permission=ROLE_READ,
    input_model=RoleListQuery,
    output_model=Page[RolePublic],
    handler=list_roles,
)
