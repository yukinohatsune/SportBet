<template>
  <ElDialog
    v-model="visible"
    :title="dialogType === 'add' ? '新增角色' : '编辑角色'"
    width="30%"
    align-center
    @close="handleClose"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
      <ElFormItem label="角色名称" prop="roleName">
        <ElInput v-model="form.roleName" placeholder="请输入角色名称" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="角色编码" prop="roleCode">
        <ElInput v-model="form.roleCode" placeholder="如：editor（全库唯一）" maxlength="50" />
      </ElFormItem>
      <ElFormItem label="角色描述" prop="description">
        <ElInput
          v-model="form.description"
          type="textarea"
          :rows="3"
          maxlength="200"
          show-word-limit
          placeholder="请输入角色描述"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="handleClose">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
  import { fetchAddRole, fetchUpdateRole } from '@/api/system-manage'
  import type { FormInstance, FormRules } from 'element-plus'

  type RoleListItem = Api.SystemManage.RoleListItem

  interface Props {
    modelValue: boolean
    dialogType: 'add' | 'edit'
    roleData?: RoleListItem
  }

  interface Emits {
    (e: 'update:modelValue', value: boolean): void
    (e: 'success'): void
  }

  const props = withDefaults(defineProps<Props>(), {
    modelValue: false,
    dialogType: 'add',
    roleData: undefined
  })

  const emit = defineEmits<Emits>()

  const formRef = ref<FormInstance>()
  const submitting = ref(false)

  /**
   * 弹窗显示状态双向绑定
   */
  const visible = computed({
    get: () => props.modelValue,
    set: (value) => emit('update:modelValue', value)
  })

  /**
   * 表单验证规则（与后端 RoleAddDTO 约束一致）
   */
  const rules = reactive<FormRules>({
    roleName: [
      { required: true, message: '请输入角色名称', trigger: 'blur' },
      { min: 2, max: 50, message: '长度在 2 到 50 个字符', trigger: 'blur' }
    ],
    roleCode: [
      { required: true, message: '请输入角色编码', trigger: 'blur' },
      { min: 2, max: 50, message: '长度在 2 到 50 个字符', trigger: 'blur' }
    ]
  })

  /**
   * 表单数据（与后端 sys_role 字段一致）
   */
  const form = reactive({
    roleName: '',
    roleCode: '',
    description: ''
  })

  /**
   * 监听弹窗打开，初始化表单数据
   */
  watch(
    () => [props.modelValue, props.dialogType, props.roleData],
    ([opened]) => {
      if (opened) initForm()
    },
    { immediate: true }
  )

  /**
   * 初始化表单数据
   * 根据弹窗类型填充表单或重置表单
   */
  const initForm = () => {
    if (props.dialogType === 'edit' && props.roleData) {
      form.roleName = props.roleData.roleName || ''
      form.roleCode = props.roleData.roleCode || ''
      form.description = props.roleData.description || ''
    } else {
      form.roleName = ''
      form.roleCode = ''
      form.description = ''
    }
    nextTick(() => {
      formRef.value?.clearValidate()
    })
  }

  /**
   * 关闭弹窗并重置表单
   */
  const handleClose = () => {
    visible.value = false
    formRef.value?.resetFields()
  }

  /**
   * 提交表单
   * 新增: POST /api/admin/roles
   * 编辑: PUT /api/admin/roles（body 带 id）
   */
  const handleSubmit = async () => {
    if (!formRef.value) return

    const valid = await formRef.value.validate().catch(() => false)
    if (!valid) return

    submitting.value = true
    try {
      if (props.dialogType === 'add') {
        await fetchAddRole({
          roleName: form.roleName,
          roleCode: form.roleCode,
          description: form.description
        })
        ElMessage.success('新增成功')
      } else {
        const id = props.roleData?.id
        if (!id) return
        await fetchUpdateRole(id, {
          roleName: form.roleName,
          roleCode: form.roleCode,
          description: form.description
        })
        ElMessage.success('更新成功')
      }
      emit('success')
      handleClose()
    } finally {
      submitting.value = false
    }
  }
</script>
