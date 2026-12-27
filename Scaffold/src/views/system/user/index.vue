<!-- 用户管理页面 -->
<!-- art-full-height 自动计算出页面剩余高度 -->
<!-- art-table-card 一个符合系统样式的 class，同时自动撑满剩余高度 -->
<!-- 更多 useTable 使用示例请移步至 功能示例 下面的高级表格示例或者查看官方文档 -->
<!-- useTable 文档：https://www.artd.pro/docs/zh/guide/hooks/use-table.html -->
<template>
  <div class="user-page art-full-height">
    <!-- 搜索栏 -->
    <UserSearch v-model="searchForm" @search="handleSearch" @reset="resetSearchParams"></UserSearch>

    <ElCard class="art-table-card">
      <!-- 表格头部 -->
      <ArtTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElSpace wrap>
            <ElButton @click="showDialog('add')" v-ripple>新增用户</ElButton>
            <ElButton :disabled="!selectedRows.length" @click="batchDeleteUsers" v-ripple>
              批量删除{{ selectedRows.length ? ` (${selectedRows.length})` : '' }}
            </ElButton>
          </ElSpace>
        </template>
      </ArtTableHeader>

      <!-- 表格 -->
      <ArtTable
        :loading="loading"
        :data="data"
        :columns="columns"
        :pagination="pagination"
        @selection-change="handleSelectionChange"
        @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange"
      >
      </ArtTable>

      <!-- 用户弹窗 -->
      <UserDialog
        v-model:visible="dialogVisible"
        :type="dialogType"
        :user-data="currentUserData"
        @submit="handleDialogSubmit"
      />

      <!-- 钱包与人工调账弹窗 -->
      <UserWalletDialog
        v-model:visible="walletDialogVisible"
        :user="walletTargetUser"
        @changed="refreshData"
      />
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import { useTable } from '@/hooks/core/useTable'
  import {
    fetchBatchDeleteUsers,
    fetchDeleteUser,
    fetchGetUserList,
    fetchUpdateUserStatus
  } from '@/api/system-manage'
  import UserSearch from './modules/user-search.vue'
  import UserDialog from './modules/user-dialog.vue'
  import UserWalletDialog from './modules/user-wallet-dialog.vue'
  import { ElButton, ElMessageBox, ElSwitch } from 'element-plus'
  import { DialogType } from '@/types'
  import { useUserStore } from '@/store/modules/user'

  defineOptions({ name: 'User' })

  type UserListItem = Api.SystemManage.UserListItem

  // 弹窗相关
  const dialogType = ref<DialogType>('add')
  const dialogVisible = ref(false)
  const currentUserData = ref<Partial<UserListItem>>({})

  // 钱包与人工调账弹窗
  const walletDialogVisible = ref(false)
  const walletTargetUser = ref<UserListItem | null>(null)

  // 选中行
  const selectedRows = ref<UserListItem[]>([])

  // 当前登录用户（禁止禁用/删除自己）
  const userStore = useUserStore()

  // 状态切换中的用户 ID 集合（控制开关 loading）
  const statusUpdating = reactive(new Set<string>())

  // 搜索表单（后端列表接口仅支持 keyword 模糊匹配用户名/邮箱）
  const searchForm = ref<Api.SystemManage.UserSearchParams>({
    keyword: ''
  })

  /**
   * 后端时间（ISO 字符串）转展示格式
   */
  const formatTime = (value?: string) => (value ? value.replace('T', ' ').slice(0, 19) : '')

  const {
    columns,
    columnChecks,
    data,
    loading,
    pagination,
    getData,
    searchParams,
    resetSearchParams,
    handleSizeChange,
    handleCurrentChange,
    refreshData
  } = useTable({
    // 核心配置
    core: {
      apiFn: fetchGetUserList,
      apiParams: {
        current: 1,
        size: 20,
        ...searchForm.value
      },
      // 自定义分页字段映射，未设置时将使用全局配置 tableConfig.ts 中的 paginationKey
      // paginationKey: {
      //   current: 'pageNum',
      //   size: 'pageSize'
      // },
      columnsFactory: () => [
        { type: 'selection' }, // 勾选列
        { type: 'index', width: 60, label: '序号' }, // 序号
        { prop: 'username', label: '用户名', width: 200 },
        { prop: 'email', label: '邮箱', minWidth: 240 },
        {
          prop: 'roleNames',
          label: '角色',
          width: 160,
          formatter: (row) => (row.roleNames?.length ? row.roleNames.join('、') : '-')
        },
        {
          prop: 'status',
          label: '状态',
          width: 100,
          formatter: (row) =>
            h(ElSwitch, {
              modelValue: row.status,
              activeValue: 1,
              inactiveValue: 0,
              loading: statusUpdating.has(row.id),
              beforeChange: () => handleStatusBeforeChange(row)
            })
        },
        {
          prop: 'createdAt',
          label: '创建日期',
          width: 180,
          sortable: true,
          formatter: (row) => formatTime(row.createdAt)
        },
        {
          prop: 'operation',
          label: '操作',
          width: 200,
          fixed: 'right', // 固定列
          formatter: (row) =>
            h('div', [
              h(ArtButtonTable, {
                type: 'edit',
                onClick: () => showDialog('edit', row)
              }),
              h(ArtButtonTable, {
                type: 'delete',
                onClick: () => deleteUser(row)
              }),
              h(
                ElButton,
                {
                  link: true,
                  type: 'primary',
                  onClick: () => openWalletDialog(row)
                },
                () => '钱包/调账'
              )
            ])
        }
      ]
    }
  })

  /**
   * 搜索处理
   * @param params 参数
   */
  const handleSearch = (params: Api.SystemManage.UserSearchParams) => {
    // 搜索参数赋值
    Object.assign(searchParams, params)
    getData()
  }

  /**
   * 打开钱包与人工调账弹窗
   */
  const openWalletDialog = (row: UserListItem): void => {
    walletTargetUser.value = row
    walletDialogVisible.value = true
  }

  /**
   * 显示用户弹窗
   */
  const showDialog = (type: DialogType, row?: UserListItem): void => {
    dialogType.value = type
    currentUserData.value = row || {}
    nextTick(() => {
      dialogVisible.value = true
    })
  }

  /**
   * 删除用户（后端级联清理并立即失效该用户会话）
   */
  const deleteUser = (row: UserListItem): void => {
    ElMessageBox.confirm(`确定删除用户「${row.username}」吗？删除后不可恢复`, '删除用户', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'error'
    }).then(async () => {
      await fetchDeleteUser(row.id)
      ElMessage.success('删除成功')
      refreshData()
    })
  }

  /**
   * 处理弹窗提交事件（弹窗内已完成接口调用，此处刷新列表）
   */
  const handleDialogSubmit = async () => {
    dialogVisible.value = false
    currentUserData.value = {}
    refreshData()
  }

  /**
   * 启用/禁用前校验
   * 禁用会强制该用户下线，需二次确认；不允许禁用当前登录账号
   * @returns 返回 true 时开关才会切换
   */
  const handleStatusBeforeChange = async (row: UserListItem): Promise<boolean> => {
    const target = row.status === 1 ? 0 : 1

    if (target === 0 && row.id === userStore.info.userId) {
      ElMessage.warning('不能禁用当前登录账号')
      return false
    }

    if (target === 0) {
      const confirmed = await ElMessageBox.confirm(
        `确定禁用用户「${row.username}」吗？禁用后该用户将被强制下线`,
        '禁用用户',
        { confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning' }
      )
        .then(() => true)
        .catch(() => false)
      if (!confirmed) return false
    }

    statusUpdating.add(row.id)
    try {
      await fetchUpdateUserStatus(row.id, target)
      row.status = target
      ElMessage.success(target === 1 ? '用户已启用' : '用户已禁用')
      return true
    } catch {
      return false
    } finally {
      statusUpdating.delete(row.id)
    }
  }

  /**
   * 批量删除用户（后端级联清理并逐个失效会话）
   */
  const batchDeleteUsers = async (): Promise<void> => {
    if (!selectedRows.value.length) return

    if (selectedRows.value.some((row) => row.id === userStore.info.userId)) {
      ElMessage.warning('不能删除当前登录账号')
      return
    }

    const confirmed = await ElMessageBox.confirm(
      `确定删除选中的 ${selectedRows.value.length} 个用户吗？删除后不可恢复`,
      '批量删除用户',
      { confirmButtonText: '确定', cancelButtonText: '取消', type: 'error' }
    )
      .then(() => true)
      .catch(() => false)
    if (!confirmed) return

    await fetchBatchDeleteUsers(selectedRows.value.map((row) => row.id))
    ElMessage.success('批量删除成功')
    selectedRows.value = []
    refreshData()
  }

  /**
   * 处理表格行选择变化
   */
  const handleSelectionChange = (selection: UserListItem[]): void => {
    selectedRows.value = selection
  }
</script>
