/**
 * API 接口类型定义模块
 *
 * 提供所有后端接口的类型定义
 *
 * ## 主要功能
 *
 * - 通用类型（分页参数、响应结构等）
 * - 认证类型（登录、用户信息等）
 * - 系统管理类型（用户、角色等）
 * - 全局命名空间声明
 *
 * ## 使用场景
 *
 * - API 请求参数类型约束
 * - API 响应数据类型定义
 * - 接口文档类型同步
 *
 * ## 注意事项
 *
 * - 在 .vue 文件使用需要在 eslint.config.mjs 中配置 globals: { Api: 'readonly' }
 * - 使用全局命名空间，无需导入即可使用
 *
 * ## 使用方式
 *
 * ```typescript
 * const params: Api.Auth.LoginParams = { userName: 'admin', password: '123456' }
 * const response: Api.Auth.UserInfo = await fetchUserInfo()
 * ```
 *
 * @module types/api/api
 * @author Art Design Pro Team
 */

declare namespace Api {
  /** 通用类型 */
  namespace Common {
    /** 分页参数 */
    interface PaginationParams {
      /** 当前页码 */
      current: number
      /** 每页条数 */
      size: number
      /** 总条数 */
      total: number
    }

    /** 通用搜索参数 */
    type CommonSearchParams = Pick<PaginationParams, 'current' | 'size'>

    /** 分页响应基础结构 */
    interface PaginatedResponse<T = any> {
      records: T[]
      current: number
      size: number
      total: number
    }

    /** 启用状态 */
    type EnableStatus = '1' | '2'
  }

  /** 认证类型 */
  namespace Auth {
    /** 登录参数 */
    interface LoginParams {
      account: string
      password: string
    }

    /** 登录响应 */
    interface LoginResponse {
      token: string
      refreshToken: string
    }

    /** 用户信息 */
    interface UserInfo {
      buttons: string[]
      roles: string[]
      userId: string
      userName: string
      email: string
      avatar?: string
    }

    /** 个人中心用户档案（GET /api/user/info 原始响应，直接使用后端字段） */
    interface UserProfile {
      id: string
      username: string
      email: string
      /** 1 启用 / 0 禁用 */
      status: number
      /** 角色编码列表：super / admin / normal */
      roles: string[]
      createdAt: string
    }

    /** 修改密码参数（后端 POST /api/user/reset-password，新密码 6-20 位） */
    interface ResetPasswordParams {
      oldPassword: string
      newPassword: string
      confirmPassword: string
    }

    /** 注册参数（POST /api/auth/register，邮箱验证码 6 位、5 分钟内有效） */
    interface RegisterParams {
      username: string
      password: string
      confirmPassword: string
      email: string
      code: string
    }

    /** 找回密码参数（POST /api/auth/forget-password/reset，验证码 6 位、5 分钟内有效） */
    interface ForgetPasswordParams {
      email: string
      code: string
      newPassword: string
      confirmPassword: string
    }
  }

  /** 系统管理类型 */
  namespace SystemManage {
    /** 用户列表 */
    type UserList = Api.Common.PaginatedResponse<UserListItem>

    /** 用户列表项（对应后端 sys_user 实体，雪花 ID 后端序列化为字符串） */
    interface UserListItem {
      id: string
      username: string
      email: string
      /** 1 启用 / 0 禁用 */
      status: number
      /** 角色名称列表（列表接口填充） */
      roleNames: string[]
      createdAt: string
      updatedAt: string
    }

    /** 用户搜索参数（后端列表接口仅支持 keyword 模糊匹配用户名/邮箱） */
    type UserSearchParams = Partial<{ keyword: string } & Api.Common.CommonSearchParams>

    /** 角色列表 */
    type RoleList = Api.Common.PaginatedResponse<RoleListItem>

    /** 角色列表项（对应后端 sys_role 实体，雪花 ID 后端序列化为字符串） */
    interface RoleListItem {
      id: string
      roleName: string
      roleCode: string
      description: string
      createdAt: string
      updatedAt: string
    }

    /** 角色搜索参数（后端列表接口仅支持 keyword 模糊匹配角色名/编码） */
    type RoleSearchParams = Partial<{ keyword: string } & Api.Common.CommonSearchParams>
  }
}
