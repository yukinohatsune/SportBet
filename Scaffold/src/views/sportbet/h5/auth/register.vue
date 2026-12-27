<template>
  <div class="h5-auth-page">
    <div class="h5-auth-card">
      <div class="h5-auth-brand"> <span class="h5-brand__accent">ESPORT</span>BET </div>
      <h1 class="h5-auth-title">创建账号</h1>
      <p class="h5-auth-sub">注册后即可兑换卡密、参与竞猜与申请提现</p>

      <div class="h5-field">
        <label class="h5-label">用户名</label>
        <input
          v-model="form.username"
          class="h5-input"
          type="text"
          placeholder="2-20 位字母、数字或下划线"
          maxlength="20"
          autocomplete="username"
          @blur="touched.username = true"
        />
        <div v-if="showErr('username') && errors.username" class="h5-field-err">
          {{ errors.username }}
        </div>
      </div>

      <div class="h5-field">
        <label class="h5-label">邮箱</label>
        <input
          v-model="form.email"
          class="h5-input"
          type="email"
          placeholder="请输入常用邮箱（用于验证与找回密码）"
          maxlength="100"
          autocomplete="email"
          @blur="touched.email = true"
        />
        <div v-if="showErr('email') && errors.email" class="h5-field-err">
          {{ errors.email }}
        </div>
      </div>

      <div class="h5-field">
        <label class="h5-label">邮箱验证码</label>
        <div class="h5-input-row">
          <input
            v-model="form.code"
            class="h5-input"
            type="text"
            inputmode="numeric"
            placeholder="6 位验证码"
            maxlength="6"
            autocomplete="one-time-code"
            @blur="touched.code = true"
          />
          <button
            type="button"
            class="h5-btn h5-btn--ghost h5-btn--sm"
            style="flex-shrink: 0; min-height: 40px"
            :disabled="countdown > 0 || sendingCode"
            @click="handleSendCode"
          >
            {{ countdown > 0 ? `${countdown}s 后重发` : sendingCode ? '发送中...' : '发送验证码' }}
          </button>
        </div>
        <div v-if="showErr('code') && errors.code" class="h5-field-err">{{ errors.code }}</div>
      </div>

      <div class="h5-field">
        <label class="h5-label">密码</label>
        <input
          v-model="form.password"
          class="h5-input"
          type="password"
          placeholder="请输入密码（6-20 位）"
          maxlength="20"
          autocomplete="new-password"
          @blur="touched.password = true"
        />
        <div v-if="showErr('password') && errors.password" class="h5-field-err">
          {{ errors.password }}
        </div>
      </div>

      <div class="h5-field">
        <label class="h5-label">确认密码</label>
        <input
          v-model="form.confirmPassword"
          class="h5-input"
          type="password"
          placeholder="请再次输入密码"
          maxlength="20"
          autocomplete="new-password"
          @blur="touched.confirmPassword = true"
          @keyup.enter="handleSubmit"
        />
        <div v-if="showErr('confirmPassword') && errors.confirmPassword" class="h5-field-err">
          {{ errors.confirmPassword }}
        </div>
      </div>

      <button
        type="button"
        class="h5-btn h5-btn--block"
        style="margin-top: 6px"
        :disabled="submitting"
        @click="handleSubmit"
      >
        {{ submitting ? '注册中...' : '注册' }}
      </button>

      <div class="h5-auth-links" style="justify-content: center">
        <span style="color: var(--h5-muted)">已有账号？</span>
        <RouterLink to="/h5/login">去登录</RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import { fetchRegister, fetchSendEmailCode } from '@/api/auth'

  defineOptions({ name: 'H5Register' })

  const router = useRouter()

  const form = reactive({
    username: '',
    email: '',
    code: '',
    password: '',
    confirmPassword: ''
  })

  const touched = reactive({
    username: false,
    email: false,
    code: false,
    password: false,
    confirmPassword: false
  })

  const submitted = ref(false)
  const submitting = ref(false)
  const sendingCode = ref(false)
  const countdown = ref(0)

  let timer: ReturnType<typeof setInterval> | null = null

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  const errors = computed(() => {
    const e: Record<keyof typeof form, string> = {
      username: '',
      email: '',
      code: '',
      password: '',
      confirmPassword: ''
    }
    const username = form.username.trim()
    if (!username) e.username = '请输入用户名'
    else if (!/^[A-Za-z0-9_]{2,20}$/.test(username)) {
      e.username = '用户名长度 2-20 位，仅支持字母、数字、下划线'
    }

    const email = form.email.trim()
    if (!email) e.email = '请输入邮箱'
    else if (!EMAIL_RE.test(email)) e.email = '邮箱格式不正确'

    const code = form.code.trim()
    if (!code) e.code = '请输入邮箱验证码'
    else if (!/^\d{6}$/.test(code)) e.code = '验证码为 6 位数字'

    if (!form.password) e.password = '请输入密码'
    else if (form.password.length < 6 || form.password.length > 20) {
      e.password = '密码长度需为 6-20 位'
    }

    if (!form.confirmPassword) e.confirmPassword = '请再次输入密码'
    else if (form.confirmPassword !== form.password) e.confirmPassword = '两次输入的密码不一致'

    return e
  })

  const firstError = computed(() => {
    const values = Object.values(errors.value)
    return values.find((msg) => !!msg) || ''
  })

  const showErr = (field: keyof typeof touched) => {
    return submitted.value || touched[field] || !!form[field]
  }

  const startCountdown = () => {
    countdown.value = 60
    if (timer) clearInterval(timer)
    timer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) {
        countdown.value = 0
        if (timer) {
          clearInterval(timer)
          timer = null
        }
      }
    }, 1000)
  }

  const handleSendCode = async () => {
    if (countdown.value > 0 || sendingCode.value) return
    const email = form.email.trim()
    if (!email || !EMAIL_RE.test(email)) {
      ElMessage.warning('请先输入正确的邮箱地址')
      return
    }
    sendingCode.value = true
    try {
      await fetchSendEmailCode(email)
      ElMessage.success('验证码已发送，请查收邮件')
      startCountdown()
    } finally {
      sendingCode.value = false
    }
  }

  const handleSubmit = async () => {
    submitted.value = true
    if (firstError.value) {
      ElMessage.warning(firstError.value)
      return
    }
    if (submitting.value) return
    submitting.value = true
    try {
      const username = form.username.trim()
      await fetchRegister({
        username,
        password: form.password,
        confirmPassword: form.confirmPassword,
        email: form.email.trim(),
        code: form.code.trim()
      })
      ElMessage.success('注册成功，请登录')
      router.replace({ path: '/h5/login', query: { account: username } })
    } finally {
      submitting.value = false
    }
  }

  onBeforeUnmount(() => {
    if (timer) clearInterval(timer)
  })
</script>

<style scoped>
  .h5-field-err {
    margin-top: 5px;
    font-size: 12px;
    color: var(--h5-danger);
  }
</style>
