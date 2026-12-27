import request from '@/utils/http'

/**
 * 后端登录响应
 * POST /api/auth/login 返回: { token, userId, username, roles: ['super' | 'admin' | 'normal'] }
 */
interface BackendLoginResponse {
  token: string
  userId: string
  username: string
  roles: string[]
}

/**
 * 后端当前用户信息
 * GET /api/user/info 返回: { id, username, email, status, roles }
 */
interface BackendUserInfo {
  id: string
  username: string
  email: string
  status: number
  roles: string[]
}

/**
 * 后端角色编码 → 模板角色标识
 * 前端路由 meta.roles 使用 R_SUPER / R_ADMIN / R_USER
 */
const ROLE_MAP: Record<string, string> = {
  super: 'R_SUPER',
  admin: 'R_ADMIN',
  normal: 'R_USER'
}

/**
 * 登录
 * 后端契约: POST /api/auth/login { account, password }
 * @param params 登录参数（account 支持用户名或邮箱）
 * @returns 登录响应（后端为单 token 机制，refreshToken 恒为空）
 */
export async function fetchLogin(params: Api.Auth.LoginParams): Promise<Api.Auth.LoginResponse> {
  const data = await request.post<BackendLoginResponse>({
    url: '/api/auth/login',
    params: {
      account: params.account,
      password: params.password
    }
    // showSuccessMessage: true // 显示成功消息
    // showErrorMessage: false // 不显示错误消息
  })
  return { token: data.token, refreshToken: '' }
}

/**
 * 获取当前登录用户信息
 * 后端契约: GET /api/user/info
 * 将后端字段映射为模板结构，并将角色编码转换为 R_* 标识
 */
export async function fetchGetUserInfo(): Promise<Api.Auth.UserInfo> {
  const data = await request.get<BackendUserInfo>({
    url: '/api/user/info'
  })
  return {
    userId: data.id,
    userName: data.username,
    email: data.email,
    roles: (data.roles ?? []).map((role) => ROLE_MAP[role] ?? role),
    buttons: []
  }
}

/**
 * 获取个人中心用户档案
 * 后端契约: GET /api/user/info（含 status / createdAt / roles，直接使用后端字段）
 */
export function fetchGetUserProfile(): Promise<Api.Auth.UserProfile> {
  return request.get<Api.Auth.UserProfile>({
    url: '/api/user/info'
  })
}

/**
 * 修改密码
 * 后端契约: POST /api/user/reset-password { oldPassword, newPassword, confirmPassword }
 * 新密码 6-20 位，不能与旧密码相同；成功后后端强制下线，前端需清理登录态并跳转登录页
 */
export function fetchResetPassword(data: Api.Auth.ResetPasswordParams) {
  return request.post<void>({
    url: '/api/user/reset-password',
    params: data
  })
}

/**
 * 发送注册邮箱验证码
 * 后端契约: POST /api/auth/email/code { email }，同邮箱 60 秒内限流，邮箱已注册时直接报错
 */
export function fetchSendEmailCode(email: string) {
  return request.post<void>({
    url: '/api/auth/email/code',
    params: { email }
  })
}

/**
 * 注册
 * 后端契约: POST /api/auth/register { username, password, confirmPassword, email, code }
 * 注册成功后不自动登录，需去登录页登录
 */
export function fetchRegister(data: Api.Auth.RegisterParams) {
  return request.post<void>({
    url: '/api/auth/register',
    params: data
  })
}

/**
 * 主动退出登录
 * 后端契约: POST /api/user/logout（销毁 Redis 中的登录会话）
 * 会话可能已失效，失败不弹提示，由调用方继续本地登出
 */
export function fetchLogout() {
  return request.post<void>({
    url: '/api/user/logout',
    showErrorMessage: false
  })
}

/**
 * 找回密码 - 发送邮箱验证码
 * 后端契约: POST /api/auth/forget-password/send-code { email }
 * 无论邮箱是否注册都返回同一文案，同邮箱 60 秒内限流
 */
export function fetchSendForgetCode(email: string) {
  return request.post<void>({
    url: '/api/auth/forget-password/send-code',
    params: { email }
  })
}

/**
 * 找回密码 - 重置密码
 * 后端契约: POST /api/auth/forget-password/reset { email, code, newPassword, confirmPassword }
 * 新密码 6-20 位且不能与旧密码相同；成功后后端强制该用户所有设备下线
 */
export function fetchResetForgetPassword(data: Api.Auth.ForgetPasswordParams) {
  return request.post<void>({
    url: '/api/auth/forget-password/reset',
    params: data
  })
}
