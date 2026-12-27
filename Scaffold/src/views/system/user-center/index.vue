<!-- 个人中心页面 -->
<template>
  <div class="w-full h-full p-0 bg-transparent border-none shadow-none">
    <div class="relative flex-b mt-2.5 max-md:block max-md:mt-1">
      <!-- 左侧：用户档案卡片 -->
      <div class="flex w-112 mr-5 max-md:w-full max-md:mr-0">
        <div class="art-card-sm relative flex flex-col flex-1 p-9 pb-8 overflow-hidden text-center">
          <img
            class="absolute top-0 left-0 w-full h-50 object-cover"
            src="@imgs/avatar/ruanmei.jpg"
          />
          <img
            class="relative z-10 w-20 h-20 mt-30 mx-auto object-cover border-2 border-white rounded-full"
            src="@imgs/avatar/avatar.jpg"
          />
          <h2 class="mt-5 text-xl font-normal">{{ profile?.username || userInfo.userName }}</h2>
          <p class="mt-2 text-sm text-g-500">{{ roleNamesText || '-' }}</p>

          <div class="flex flex-col justify-center flex-1 gap-8 w-75 mx-auto mt-7.5 text-left">
            <div>
              <ArtSvgIcon icon="ri:mail-line" class="text-g-700" />
              <span class="ml-2 text-sm">{{ profile?.email || userInfo.email || '-' }}</span>
            </div>
            <div>
              <ArtSvgIcon icon="ri:calendar-line" class="text-g-700" />
              <span class="ml-2 text-sm">{{ formatTime(profile?.createdAt) }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="flex flex-1 overflow-hidden max-md:w-full max-md:mt-3.5">
        <!-- 更改密码 -->
        <div class="art-card-sm flex flex-col flex-1">
          <h1 class="p-4 text-xl font-normal border-b border-g-300">更改密码</h1>

          <ElForm
            ref="pwdFormRef"
            :model="pwdForm"
            :rules="rules"
            class="box-border p-5"
            label-width="86px"
            label-position="top"
          >
            <ElFormItem label="当前密码" prop="oldPassword">
              <ElInput v-model="pwdForm.oldPassword" type="password" show-password />
            </ElFormItem>

            <ElFormItem label="新密码" prop="newPassword">
              <ElInput
                v-model="pwdForm.newPassword"
                type="password"
                show-password
                placeholder="6-20 位"
              />
            </ElFormItem>

            <ElFormItem label="确认新密码" prop="confirmPassword">
              <ElInput v-model="pwdForm.confirmPassword" type="password" show-password />
            </ElFormItem>

            <div class="flex-c justify-end [&_.el-button]:!w-27.5">
              <ElButton
                type="primary"
                :loading="submitting"
                class="w-22.5"
                v-ripple
                @click="handleResetPassword"
              >
                保存
              </ElButton>
            </div>
          </ElForm>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  import type { FormInstance, FormRules } from 'element-plus'
  import { useUserStore } from '@/store/modules/user'
  import { fetchGetUserProfile, fetchResetPassword } from '@/api/auth'

  defineOptions({ name: 'UserCenter' })

  const userStore = useUserStore()
  const userInfo = computed(() => userStore.getUserInfo)

  // 用户档案（GET /api/user/info）
  const profile = ref<Api.Auth.UserProfile | null>(null)

  /**
   * 角色编码 → 中文名（兼容 store 中的 R_* 标识，用于接口失败时的兜底展示）
   */
  const ROLE_TEXT: Record<string, string> = {
    super: '超级管理员',
    admin: '管理员',
    normal: '普通用户',
    R_SUPER: '超级管理员',
    R_ADMIN: '管理员',
    R_USER: '普通用户'
  }

  const roleNames = computed(() => {
    const roles = profile.value?.roles ?? userInfo.value.roles ?? []
    return roles.map((role) => ROLE_TEXT[role] ?? role)
  })
  const roleNamesText = computed(() => roleNames.value.join('、'))

  /**
   * 后端时间 ISO 格式转常规展示
   */
  const formatTime = (value?: string) => (value ? value.replace('T', ' ').slice(0, 19) : '-')

  /**
   * 加载个人档案（keep-alive 页面激活时也会刷新，避免缓存住加载失败的状态）
   */
  const loadProfile = async () => {
    try {
      profile.value = await fetchGetUserProfile()
    } catch {
      // 接口异常时页面用 store 中的登录信息兜底展示
    }
  }

  onMounted(loadProfile)

  // 首次挂载时 onActivated 紧随 onMounted 触发，跳过以免重复请求；之后每次切回页面都刷新
  let skipFirstActivate = true
  onActivated(() => {
    if (skipFirstActivate) {
      skipFirstActivate = false
      return
    }
    loadProfile()
  })

  // 修改密码
  const pwdFormRef = ref<FormInstance>()
  const submitting = ref(false)

  const pwdForm = reactive({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  })

  /**
   * 校验规则与后端 PasswordResetDTO 保持一致：必填、6-20 位、新旧不同、两次一致
   */
  const rules = reactive<FormRules>({
    oldPassword: [{ required: true, message: '请输入当前密码', trigger: 'blur' }],
    newPassword: [
      { required: true, message: '请输入新密码', trigger: 'blur' },
      { min: 6, max: 20, message: '密码长度必须在 6-20 位之间', trigger: 'blur' },
      {
        validator: (_rule, value, callback) => {
          if (value && value === pwdForm.oldPassword) callback(new Error('新密码不能与旧密码相同'))
          else callback()
        },
        trigger: 'blur'
      }
    ],
    confirmPassword: [
      { required: true, message: '请再次输入新密码', trigger: 'blur' },
      {
        validator: (_rule, value, callback) => {
          if (value !== pwdForm.newPassword) callback(new Error('两次输入的新密码不一致'))
          else callback()
        },
        trigger: 'blur'
      }
    ]
  })

  /**
   * 提交改密：成功后后端已强制下线，前端清理登录态并跳转登录页
   */
  const handleResetPassword = async () => {
    if (!pwdFormRef.value) return
    const valid = await pwdFormRef.value.validate().catch(() => false)
    if (!valid) return

    submitting.value = true
    try {
      await fetchResetPassword({ ...pwdForm })
      ElMessage.success('密码修改成功，请重新登录')
      userStore.logOut()
    } finally {
      submitting.value = false
    }
  }
</script>
