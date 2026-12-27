<!-- 角色管理页面 -->
<template>
  <div class="art-full-height">
    <RoleSearch
      v-show="showSearchBar"
      v-model="searchForm"
      @search="handleSearch"
      @reset="resetSearchParams"
    ></RoleSearch>

    <ElCard class="art-table-card" :style="{ 'margin-top': showSearchBar ? '12px' : '0' }">
      <ArtTableHeader
        v-model:columns="columnChecks"
        v-model:showSearchBar="showSearchBar"
        :loading="loading"
        @refresh="refreshData"
      >
        <template #left>
          <ElSpace wrap>
            <ElButton @click="showDialog('add')" v-ripple>新增角色</ElButton>
          </ElSpace>
        </template>
      </ArtTableHeader>

      <!-- 表格 -->
      <ArtTable
        :loading="loading"
        :data="data"
        :columns="columns"
        :pagination="pagination"
        @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange"
      >
      </ArtTable>

      <!-- 角色新增/编辑弹窗 -->
      <RoleEditDialog
        v-model="dialogVisible"
        :dialog-type="dialogType"
        :role-data="currentRoleData"
        @success="refreshData"
      />
    </ElCard>
  </div>
</template>

<script setup lang="ts">
  import ArtButtonTable from '@/components/core/forms/art-button-table/index.vue'
  import { useTable } from '@/hooks/core/useTable'
  import { fetchDeleteRole, fetchGetRoleList } from '@/api/system-manage'
  import RoleSearch from './modules/role-search.vue'
  import RoleEditDialog from './modules/role-edit-dialog.vue'
  import { ElMessageBox } from 'element-plus'

  defineOptions({ name: 'Role' })

  type RoleListItem = Api.SystemManage.RoleListItem

  // 搜索表单（后端列表接口仅支持 keyword 模糊匹配角色名/编码）
  const searchForm = ref<Api.SystemManage.RoleSearchParams>({
    keyword: ''
  })

  const showSearchBar = ref(false)

  const dialogVisible = ref(false)
  const currentRoleData = ref<RoleListItem | undefined>(undefined)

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
      apiFn: fetchGetRoleList,
      apiParams: {
        current: 1,
        size: 20,
        ...searchForm.value
      },
      columnsFactory: () => [
        { prop: 'roleName', label: '角色名称', minWidth: 140 },
        { prop: 'roleCode', label: '角色编码', minWidth: 120 },
        {
          prop: 'description',
          label: '角色描述',
          minWidth: 200,
          showOverflowTooltip: true,
          formatter: (row) => row.description || '-'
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
          width: 120,
          fixed: 'right',
          formatter: (row) =>
            h('div', [
              h(ArtButtonTable, {
                type: 'edit',
                onClick: () => showDialog('edit', row)
              }),
              h(ArtButtonTable, {
                type: 'delete',
                onClick: () => deleteRole(row)
              })
            ])
        }
      ]
    }
  })

  const dialogType = ref<'add' | 'edit'>('add')

  const showDialog = (type: 'add' | 'edit', row?: RoleListItem) => {
    dialogType.value = type
    currentRoleData.value = row
    dialogVisible.value = true
  }

  /**
   * 搜索处理
   * @param params 搜索参数
   */
  const handleSearch = (params: Api.SystemManage.RoleSearchParams) => {
    Object.assign(searchParams, params)
    getData()
  }

  /**
   * 删除角色（后端级联清理 sys_user_role 关联）
   */
  const deleteRole = (row: RoleListItem) => {
    ElMessageBox.confirm(
      `确定删除角色「${row.roleName}」吗？该角色下用户的关联关系会一并清除`,
      '删除角色',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'error'
      }
    ).then(async () => {
      await fetchDeleteRole(row.id)
      ElMessage.success('删除成功')
      refreshData()
    })
  }
</script>
