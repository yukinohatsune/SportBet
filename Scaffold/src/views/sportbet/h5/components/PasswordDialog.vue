<template>
  <div class="h5-modal-mask" @click.self="emit('close')">
    <div class="h5-modal" role="dialog" aria-modal="true" aria-label="修改密码">
      <div class="h5-modal__head">
        <h3 class="h5-modal__title">修改密码</h3>
        <button type="button" class="h5-modal__close" aria-label="关闭" @click="emit('close')">
          ✕
        </button>
      </div>
      <div class="h5-modal__body">
        <div class="h5-field">
          <label class="h5-label">原密码</label>
          <input
            v-model="form.oldPassword"
            class="h5-input"
            type="password"
            placeholder="请输入当前登录密码"
            maxlength="20"
            autocomplete="current-password"
            @blur="touched.old = true"
          />
          <div v-if="showErr('old') && oldErr" class="h5-field-err">{{ oldErr }}</div>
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
            @blur="touched.new = true"
          />
          <div v-if="showErr('new') && newErr" class="h5-field-err">{{ newErr }}</div>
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
            @blur="touched.confirm = true"
            @keyup.enter="handleSubmit"
          />
          <div v-if="showErr('confirm') && confirmErr" class="h5-field-err">{{ confirmErr }}</div>
        </div>

        <div class="h5-tip h5-tip--warn">
          修改密码成功后当前账号将在所有设备强制下线，需使用新密码重新登录。
        </div>

        <button
          type="button"
          class="h5-btn h5-btn--block"
          :disabled="submitting"
          @click="handleSubmit"
        >
          {{ submitting ? '提交中...' : '确认修改' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import { fetchLogout, fetchResetPassword } from '@/api/auth'
  import { useUserStore } from '@/store/modules/user'

  defineOptions({ name: 'H5PasswordDialog' })

  const emit = defineEmits<{ (e: 'close'): void }>()

  const userStore = useUserStore()

  const form = reactive({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  })

  const touched = reactive({
    old: false,
    new: false,
    confirm: false
  })

  const submitted = ref(false)
  const submitting = ref(false)

  const oldErr = computed(() => {
    if (!form.oldPassword) return '请输入原密码'
    return ''
  })

  const newErr = computed(() => {
    const pwd = form.newPassword
    if (!pwd) return '请输入新密码'
    if (pwd.length < 6 || pwd.length > 20) return '新密码长度需为 6-20 位'
    if (form.oldPassword && pwd === form.oldPassword) return '新密码不能与原密码相同'
    return ''
  })

  const confirmErr = computed(() => {
    if (!form.confirmPassword) return '请再次输入新密码'
    if (form.confirmPassword !== form.newPassword) return '两次输入的密码不一致'
    return ''
  })

  const firstError = computed(() => oldErr.value || newErr.value || confirmErr.value)

  const showErr = (field: keyof typeof touched) => {
    return submitted.value || touched[field] || !!form[`${field}Password` as keyof typeof form]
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
      await fetchResetPassword({
        oldPassword: form.oldPassword,
        newPassword: form.newPassword,
        confirmPassword: form.confirmPassword
      })
      ElMessage.success('密码修改成功，请重新登录')
      emit('close')
      try {
        await fetchLogout()
      } catch {
        // 强制下线后会话可能已失效，忽略
      }
      userStore.logOut()
    } finally {
      submitting.value = false
    }
  }
</script>

<style scoped>
  .h5-field-err {
    margin-top: 5px;
    font-size: 12px;
    color: var(--h5-danger);
  }
</style>
