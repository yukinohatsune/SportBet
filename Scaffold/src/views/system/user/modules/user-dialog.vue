<template>
  <ElDialog
    v-model="dialogVisible"
    :title="dialogType === 'add' ? '添加用户' : '编辑用户'"
    width="30%"
    align-center
  >
    <ElForm ref="formRef" :model="formData" :rules="rules" label-width="80px">
      <ElFormItem label="用户名" prop="username">
        <ElInput v-model="formData.username" placeholder="请输入用户名" />
      </ElFormItem>
      <ElFormItem label="邮箱" prop="email">
        <ElInput v-model="formData.email" placeholder="请输入邮箱" />
      </ElFormItem>
      <ElFormItem label="角色" prop="roleIds">
        <ElSelect v-model="formData.roleIds" multiple placeholder="请选择角色" class="w-full">
          <ElOption
            v-for="role in roleOptions"
            :key="role.id"
            :label="role.roleName"
            :value="role.id"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem v-if="dialogType === 'edit'" label="状态" prop="status">
        <ElSelect v-model="formData.status">
          <ElOption label="启用" :value="1" />
          <ElOption label="禁用" :value="0" />
        </ElSelect>
      </ElFormItem>
      <ElAlert
        v-if="dialogType === 'add'"
        title="新增用户默认密码 123456，不选角色时默认分配 normal 角色"
        type="info"
        :closable="false"
        show-icon
      />
    </ElForm>
    <template #footer>
      <div class="dialog-footer">
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import {
    fetchAddUser,
    fetchAssignUserRoles,
    fetchGetRoleList,
    fetchGetUserRoleIds,
    fetchUpdateUser
  } from '@/api/system-manage'
  import type { FormInstance, FormRules } from 'element-plus'

  interface Props {
    visible: boolean
    type: string
    userData?: Partial<Api.SystemManage.UserListItem>
  }

  interface Emits {
    (e: 'update:visible', value: boolean): void
    (e: 'submit'): void
  }

  const props = defineProps<Props>()
  const emit = defineEmits<Emits>()

  // 对话框显示控制
  const dialogVisible = computed({
    get: () => props.visible,
    set: (value) => emit('update:visible', value)
  })

  const dialogType = computed(() => props.type)

  // 表单实例
  const formRef = ref<FormInstance>()
  const submitting = ref(false)

  // 角色下拉选项（后端全部角色）
  const roleOptions = ref<Api.SystemManage.RoleListItem[]>([])

  onMounted(async () => {
    const page = await fetchGetRoleList({ current: 1, size: 100 })
    roleOptions.value = page.records
  })

  // 表单数据（与后端 sys_user 字段一致）
  const formData = reactive({
    username: '',
    email: '',
    status: 1,
    roleIds: [] as string[]
  })

  // 表单验证规则
  const rules: FormRules = {
    username: [
      { required: true, message: '请输入用户名', trigger: 'blur' },
      { min: 2, max: 20, message: '长度在 2 到 20 个字符', trigger: 'blur' }
    ],
    email: [
      { required: true, message: '请输入邮箱', trigger: 'blur' },
      { type: 'email', message: '请输入正确的邮箱格式', trigger: 'blur' }
    ],
    roleIds: [
      { required: true, type: 'array', min: 1, message: '请至少选择一个角色', trigger: 'change' }
    ]
  }

  /**
   * 初始化表单数据
   * 根据对话框类型（新增/编辑）填充表单
   */
  const initFormData = () => {
    const isEdit = props.type === 'edit' && props.userData
    const row = props.userData

    formData.username = isEdit && row ? row.username || '' : ''
    formData.email = isEdit && row ? row.email || '' : ''
    formData.status = isEdit && row && row.status !== undefined ? row.status : 1
    formData.roleIds = []
  }

  /**
   * 监听对话框状态变化
   * 当对话框打开时初始化表单数据并清除验证状态
   */
  watch(
    () => [props.visible, props.type, props.userData],
    async ([visible]) => {
      if (visible) {
        initFormData()
        // 编辑时回填角色（后端返回字符串 ID 数组，与下拉选项可直接匹配）
        if (props.type === 'edit' && props.userData?.id) {
          try {
            formData.roleIds = await fetchGetUserRoleIds(props.userData.id)
          } catch {
            formData.roleIds = []
          }
        }
        nextTick(() => {
          formRef.value?.clearValidate()
        })
      }
    },
    { immediate: true }
  )

  /**
   * 提交表单
   * 新增: POST /api/admin/user
   * 编辑: PUT /api/admin/user/{id}
   */
  const handleSubmit = async () => {
    if (!formRef.value) return

    const valid = await formRef.value.validate().catch(() => false)
    if (!valid) return

    submitting.value = true
    try {
      if (dialogType.value === 'add') {
        await fetchAddUser({
          username: formData.username,
          email: formData.email,
          roleIds: formData.roleIds
        })
        ElMessage.success('添加成功，默认密码 123456')
      } else {
        const id = props.userData?.id
        if (!id) return
        await fetchUpdateUser(id, {
          username: formData.username,
          email: formData.email,
          status: formData.status
        })
        // 角色单独接口整体覆盖
        await fetchAssignUserRoles(id, formData.roleIds)
        ElMessage.success('更新成功')
      }
      dialogVisible.value = false
      emit('submit')
    } finally {
      submitting.value = false
    }
  }
</script>
