<template>
  <div class="h5-auth-page">
    <div class="h5-auth-card">
      <div class="h5-auth-brand"> <span class="h5-brand__accent">ESPORT</span>BET </div>
      <h1 class="h5-auth-title">找回密码</h1>
      <p class="h5-auth-sub">通过注册邮箱验证身份后设置新密码</p>

      <div class="h5-field">
        <label class="h5-label">注册邮箱</label>
        <input
          v-model="form.email"
          class="h5-input"
          type="email"
          placeholder="请输入注册时使用的邮箱"
          maxlength="100"
          autocomplete="email"
          @blur="touched.email = true"
        />
        <div v-if="showErr('email') && errors.email" class="h5-field-err">{{ errors.email }}</div>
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
        <label class="h5-label">新密码</label>
        <input
          v-model="form.newPassword"
          class="h5-input"
          type="password"
          placeholder="请输入新密码（6-20 位）"
          maxlength="20"
          autocomplete="new-password"
          @blur="touched.newPassword = true"
        />
        <div v-if="showErr('newPassword') && errors.newPassword" class="h5-field-err">
          {{ errors.newPassword }}
        </div>
      </div>

      <div class="h5-field">
        <label class="h5-label">确认新密码</label>
        <input
          v-model="form.confirmPassword"
          class="h5-input"
          type="password"
          placeholder="请再次输入新密码"
          maxlength="20"
          autocomplete="new-password"
          @blur="touched.confirmPassword = true"
          @keyup.enter="handleSubmit"
        />
        <div v-if="showErr('confirmPassword') && errors.confirmPassword" class="h5-field-err">
          {{ errors.confirmPassword }}
        </div>
      </div>

      <div class="h5-tip h5-tip--warn">
        重置密码成功后该账号所有登录设备将被强制下线，请使用新密码重新登录。
      </div>

      <button
        type="button"
        class="h5-btn h5-btn--block"
        :disabled="submitting"
        @click="handleSubmit"
      >
        {{ submitting ? '提交中...' : '重置密码' }}
      </button>

      <div class="h5-auth-links" style="justify-content: center">
        <RouterLink to="/h5/login">‹ 返回登录</RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import { fetchResetForgetPassword, fetchSendForgetCode } from '@/api/auth'

  defineOptions({ name: 'H5ForgetPassword' })

  const router = useRouter()

  const form = reactive({
    email: '',
    code: '',
    newPassword: '',
    confirmPassword: ''
  })

  const touched = reactive({
    email: false,
    code: false,
    newPassword: false,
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
      email: '',
      code: '',
      newPassword: '',
      confirmPassword: ''
    }
    const email = form.email.trim()
    if (!email) e.email = '请输入注册邮箱'
    else if (!EMAIL_RE.test(email)) e.email = '邮箱格式不正确'

    const code = form.code.trim()
    if (!code) e.code = '请输入邮箱验证码'
    else if (!/^\d{6}$/.test(code)) e.code = '验证码为 6 位数字'

    if (!form.newPassword) e.newPassword = '请输入新密码'
    else if (form.newPassword.length < 6 || form.newPassword.length > 20) {
      e.newPassword = '密码长度需为 6-20 位'
    }

    if (!form.confirmPassword) e.confirmPassword = '请再次输入新密码'
    else if (form.confirmPassword !== form.newPassword) e.confirmPassword = '两次输入的密码不一致'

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
      await fetchSendForgetCode(email)
      ElMessage.success('若该邮箱已注册，验证码已发送，请查收邮件')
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
      await fetchResetForgetPassword({
        email: form.email.trim(),
        code: form.code.trim(),
        newPassword: form.newPassword,
        confirmPassword: form.confirmPassword
      })
      ElMessage.success('密码重置成功，请使用新密码登录')
      router.replace({ path: '/h5/login', query: { account: form.email.trim() } })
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
