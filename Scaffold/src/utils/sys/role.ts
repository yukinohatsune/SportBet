/**
 * 角色域工具
 *
 * 前端采用单项目双壳模式：
 * - 读者壳（H5 前台）：游客与 normal 角色访问
 * - 管理壳（后台）：admin / super 角色访问
 *
 * @module utils/sys/role
 */

/** 读者端（H5 前台）首页路径 */
export const READER_HOME_PATH = '/h5'

/** 后台管理端角色 */
const ADMIN_ROLES = ['R_SUPER', 'R_ADMIN']

/** 读者角色 */
const READER_ROLE = 'R_USER'

/**
 * 是否后台管理端角色（管理员 / 超管）
 */
export function isAdminRoles(roles?: string[]): boolean {
  return !!roles?.some((role) => ADMIN_ROLES.includes(role))
}

/**
 * 是否读者角色（normal，且不具备任何后台角色）
 */
export function isReaderRoles(roles?: string[]): boolean {
  return !!roles?.includes(READER_ROLE) && !isAdminRoles(roles)
}

/**
 * 是否为读者端（H5 前台）路径
 */
export function isReaderPath(path: string): boolean {
  return path === READER_HOME_PATH || path.startsWith(`${READER_HOME_PATH}/`)
}
