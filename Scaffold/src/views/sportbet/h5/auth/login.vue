<template>
  <div class="h5-auth-page">
    <div class="h5-auth-card">
      <div class="h5-auth-brand"> <span class="h5-brand__accent">ESPORT</span>BET </div>
      <h1 class="h5-auth-title" style="margin-bottom: 20px">欢迎回来</h1>

      <div class="h5-field">
        <label class="h5-label">账号</label>
        <input
          v-model="form.account"
          class="h5-input"
          type="text"
          placeholder="请输入用户名或邮箱"
          maxlength="64"
          autocomplete="username"
          @keyup.enter="handleSubmit"
        />
      </div>

      <div class="h5-field">
        <label class="h5-label">密码</label>
        <input
          v-model="form.password"
          class="h5-input"
          type="password"
          placeholder="请输入登录密码"
          maxlength="20"
          autocomplete="current-password"
          @keyup.enter="handleSubmit"
        />
      </div>

      <button
        type="button"
        class="h5-btn h5-btn--block"
        style="margin-top: 6px"
        :disabled="loading"
        @click="handleSubmit"
      >
        {{ loading ? '登录中...' : '登录' }}
      </button>

      <div class="h5-auth-links">
        <RouterLink to="/h5/register">注册新账号</RouterLink>
        <RouterLink to="/h5/forget-password">忘记密码？</RouterLink>
      </div>

      <div class="h5-auth-links" style="justify-content: center; margin-top: 18px">
        <RouterLink to="/h5" style="color: var(--h5-muted)">先逛逛赛事 ›</RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import { fetchGetUserInfo, fetchLogin } from '@/api/auth'
  import { useUserStore } from '@/store/modules/user'
  import { READER_HOME_PATH, isAdminRoles, isReaderPath } from '@/utils/sys/role'

  defineOptions({ name: 'H5Login' })

  const route = useRoute()
  const router = useRouter()
  const userStore = useUserStore()

  const form = reactive({
    account: '',
    password: ''
  })
  const loading = ref(false)

  const handleSubmit = async () => {
    const account = form.account.trim()
    const password = form.password
    if (!account) {
      ElMessage.warning('请输入用户名或邮箱')
      return
    }
    if (!password) {
      ElMessage.warning('请输入登录密码')
      return
    }
    if (loading.value) return
    loading.value = true
    try {
      const { token, refreshToken } = await fetchLogin({ account, password })
      if (!token) throw new Error('登录失败：未返回令牌')
      userStore.setToken(token, refreshToken)

      const userInfo = await fetchGetUserInfo()
      userStore.setUserInfo(userInfo)
      userStore.checkAndClearWorktabs()
      userStore.setLoginStatus(true)

      ElMessage.success('登录成功')

      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
      const isSafeRedirect = redirect.startsWith('/')
      if (isAdminRoles(userInfo.roles)) {
        // 管理员：回到后台目标页；redirect 指向 H5 域时回后台首页
        router.replace(isSafeRedirect && !isReaderPath(redirect) ? redirect : '/')
      } else if (isSafeRedirect && isReaderPath(redirect) && redirect !== '/h5/login') {
        // 普通用户：回到 H5 目标页
        router.replace(redirect)
      } else {
        router.replace(READER_HOME_PATH)
      }
    } finally {
      loading.value = false
    }
  }

  onMounted(() => {
    const account = typeof route.query.account === 'string' ? route.query.account : ''
    if (account) form.account = account
    if (userStore.isLogin) {
      if (isAdminRoles(userStore.info?.roles)) {
        router.replace('/')
      } else {
        router.replace(READER_HOME_PATH)
      }
    }
  })
</script>
