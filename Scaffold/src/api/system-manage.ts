import request from '@/utils/http'

// 获取用户列表
// 后端契约: GET /api/admin/user?page=1&size=20&keyword=
// 参数映射: current → page；响应为 sys_user 实体字段，供页面直接使用
export function fetchGetUserList(
  params: Api.SystemManage.UserSearchParams
): Promise<Api.SystemManage.UserList> {
  return request.get<Api.SystemManage.UserList>({
    url: '/api/admin/user',
    params: {
      page: params.current,
      size: params.size,
      keyword: params.keyword || ''
    }
  })
}

// 新增用户
// 后端契约: POST /api/admin/user { username, email, roleIds? }
// 后端默认密码 123456；roleIds 为空时默认分配 normal 角色
export function fetchAddUser(data: { username: string; email: string; roleIds?: string[] }) {
  return request.post<void>({
    url: '/api/admin/user',
    params: data
  })
}

// 编辑用户
// 后端契约: PUT /api/admin/user/{id} { username, email, status }
export function fetchUpdateUser(
  id: string,
  data: Pick<Api.SystemManage.UserListItem, 'username' | 'email' | 'status'>
) {
  return request.put<void>({
    url: `/api/admin/user/${id}`,
    params: data
  })
}

// 删除用户
// 后端契约: DELETE /api/admin/user/{id}
// 后端级联清理 sys_user_role 并立即失效该用户会话
export function fetchDeleteUser(id: string) {
  return request.del<void>({
    url: `/api/admin/user/${id}`
  })
}

// 启用/禁用用户
// 后端契约: PUT /api/admin/user/{id}/status?status=1|0
// 后端 status 为 @RequestParam，而 HTTP 封装会把 PUT 的 params 挪到 body，因此参数必须直接拼在 URL 上
// 禁用时后端会立即失效该用户会话（强制下线）
export function fetchUpdateUserStatus(id: string, status: number) {
  return request.put<void>({
    url: `/api/admin/user/${id}/status?status=${status}`
  })
}

// 批量删除用户
// 后端契约: DELETE /api/admin/user/batch body: [id, ...]
// DELETE 不会自动迁移 params，需显式用 data 传 body；雪花 ID 以字符串提交避免精度丢失
export function fetchBatchDeleteUsers(ids: string[]) {
  return request.del<void>({
    url: '/api/admin/user/batch',
    data: ids
  })
}

// 查询用户当前角色 ID 列表（后端返回字符串数组，避免雪花 ID 精度丢失）
export function fetchGetUserRoleIds(id: string) {
  return request.get<string[]>({
    url: `/api/admin/user/${id}/roles`
  })
}

// 给用户分配角色（整体覆盖）
// 后端契约: PUT /api/admin/user/{id}/roles body: [roleId, ...]
export function fetchAssignUserRoles(id: string, roleIds: string[]) {
  return request.put<void>({
    url: `/api/admin/user/${id}/roles`,
    params: roleIds
  })
}

// 获取角色列表
// 后端契约: GET /api/admin/roles?page=1&size=20&keyword=
// 参数映射: current → page；响应为 sys_role 实体字段，供页面直接使用
export function fetchGetRoleList(
  params: Api.SystemManage.RoleSearchParams
): Promise<Api.SystemManage.RoleList> {
  return request.get<Api.SystemManage.RoleList>({
    url: '/api/admin/roles',
    params: {
      page: params.current,
      size: params.size,
      keyword: params.keyword || ''
    }
  })
}

// 新增角色（仅 SUPER）
// 后端契约: POST /api/admin/roles { roleName, roleCode, description }
export function fetchAddRole(data: { roleName: string; roleCode: string; description: string }) {
  return request.post<void>({
    url: '/api/admin/roles',
    params: data
  })
}

// 编辑角色（仅 SUPER，后端接 Role 实体，需带 id）
// 后端契约: PUT /api/admin/roles { id, roleName, roleCode, description }
export function fetchUpdateRole(
  id: string,
  data: Pick<Api.SystemManage.RoleListItem, 'roleName' | 'roleCode' | 'description'>
) {
  return request.put<void>({
    url: '/api/admin/roles',
    params: { id, ...data }
  })
}

// 删除角色（仅 SUPER，后端级联清理 sys_user_role）
// 后端契约: DELETE /api/admin/roles/{id}
export function fetchDeleteRole(id: string) {
  return request.del<void>({
    url: `/api/admin/roles/${id}`
  })
}
