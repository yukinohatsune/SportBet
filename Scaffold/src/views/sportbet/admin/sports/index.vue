<template>
  <div class="sb-page">
    <ElCard class="sb-filter-card" shadow="never">
      <ElTabs v-model="activeTab">
        <ElTabPane label="项目配置" name="sports">
          <ElForm :inline="true" class="sb-filter-form" @submit.prevent>
            <ElFormItem label="一级分类">
              <ElSelect
                v-model="sportQuery.category"
                clearable
                placeholder="全部"
                style="width: 140px"
              >
                <ElOption label="电竞" value="ESPORTS" />
              </ElSelect>
            </ElFormItem>
            <ElFormItem label="项目名称">
              <ElInput
                v-model.trim="sportQuery.keyword"
                clearable
                placeholder="项目名称"
                style="width: 180px"
                @keyup.enter="loadSports(1)"
              />
            </ElFormItem>
            <ElFormItem>
              <ElButton type="primary" @click="loadSports(1)">查询</ElButton>
              <ElButton @click="resetSportQuery">重置</ElButton>
            </ElFormItem>
          </ElForm>
        </ElTabPane>
        <ElTabPane label="外部数据源映射" name="sources">
          <ElForm :inline="true" class="sb-filter-form" @submit.prevent>
            <ElFormItem label="所属项目">
              <ElSelect
                v-model="sourceQuery.sportId"
                clearable
                filterable
                placeholder="全部项目"
                style="width: 170px"
              >
                <ElOption
                  v-for="item in allSports"
                  :key="item.id"
                  :label="item.name"
                  :value="item.id"
                />
              </ElSelect>
            </ElFormItem>
            <ElFormItem label="数据源">
              <ElSelect
                v-model="sourceQuery.dataSource"
                clearable
                placeholder="全部"
                style="width: 170px"
              >
                <ElOption
                  v-for="item in sourceOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </ElSelect>
            </ElFormItem>
            <ElFormItem>
              <ElButton type="primary" @click="loadSources(1)">查询</ElButton>
              <ElButton @click="resetSourceQuery">重置</ElButton>
            </ElFormItem>
          </ElForm>
        </ElTabPane>
      </ElTabs>
    </ElCard>

    <!-- 项目配置 -->
    <ElCard v-if="activeTab === 'sports'" class="sb-table-card" shadow="never">
      <div class="sb-toolbar">
        <div class="sb-toolbar-left">
          <ElButton type="primary" @click="openSportDialog()">新增项目</ElButton>
        </div>
        <div class="sb-toolbar-right">
          <ElButton :loading="sportLoading" @click="loadSports()">刷新</ElButton>
        </div>
      </div>
      <div class="sb-tip">
        项目归属一级分类；「可能平局」决定胜负盘是否生成「平」选项；比分盘模板为
        JSON（按赛制分组），创建赛事时据此自动生成盘口选项。本期仅提供英雄联盟 / 王者荣耀 / CS2 /
        DOTA2 / 无畏契约五种电竞项目盘口。
      </div>
      <ElTable v-loading="sportLoading" :data="sports" border stripe>
        <ElTableColumn prop="name" label="项目名称" min-width="130" />
        <ElTableColumn label="一级分类" width="100">
          <template #default="{ row }">
            <ElTag :type="row.category === 'ESPORTS' ? 'primary' : 'warning'" size="small">
              {{ CATEGORY_LABEL[row.category as Category] || row.category }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="可能平局" width="100" align="center">
          <template #default="{ row }">
            <ElTag :type="row.allowDraw ? 'success' : 'info'" size="small">
              {{ row.allowDraw ? '是' : '否' }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="比分盘模板（赛制）" min-width="200">
          <template #default="{ row }">
            <span>{{ templateSummary(row.scoreTemplate) }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="启用" width="90" align="center">
          <template #default="{ row }">
            <ElTag :type="row.enabled ? 'success' : 'danger'" size="small">
              {{ row.enabled ? '启用' : '停用' }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="sort" label="排序" width="80" align="center" />
        <ElTableColumn label="最近更新" width="170">
          <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <ElButton link type="primary" @click="openSportDialog(row)">编辑</ElButton>
            <ElButton link type="danger" @click="handleDeleteSport(row)">删除</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
      <div class="sb-pagination">
        <ElPagination
          v-model:current-page="sportPage.current"
          v-model:page-size="sportPage.size"
          :total="sportPage.total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          background
          @size-change="loadSports(1)"
          @current-change="loadSports()"
        />
      </div>
    </ElCard>

    <!-- 数据源映射 -->
    <ElCard v-else class="sb-table-card" shadow="never">
      <div class="sb-toolbar">
        <div class="sb-toolbar-left">
          <ElButton type="primary" @click="openSourceDialog()">新增映射</ElButton>
        </div>
        <div class="sb-toolbar-right">
          <ElButton :loading="sourceLoading" @click="loadSources()">刷新</ElButton>
        </div>
      </div>
      <div class="sb-tip">
        维护项目与外部数据源的映射（同步时按 数据源 + 外部代码 匹配项目，未映射的比赛会跳过）：
        电竞对应 PandaScore videogame slug（如 league-of-legends、king-of-glory）。本期仅接入
        PandaScore。
      </div>
      <ElTable v-loading="sourceLoading" :data="sources" border stripe>
        <ElTableColumn label="所属项目" min-width="140">
          <template #default="{ row }">
            {{ row.sportName || sportName(row.sportId) }}
          </template>
        </ElTableColumn>
        <ElTableColumn label="数据源" width="170">
          <template #default="{ row }">
            <ElTag size="small" effect="plain">
              {{ DATA_SOURCE_LABEL[row.dataSource as DataSource] || row.dataSource }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn prop="externalCode" label="外部代码 / 联赛" min-width="180">
          <template #default="{ row }">
            <span class="sb-code">{{ row.externalCode }}</span>
          </template>
        </ElTableColumn>
        <ElTableColumn label="启用" width="90" align="center">
          <template #default="{ row }">
            <ElTag :type="row.enabled ? 'success' : 'danger'" size="small">
              {{ row.enabled ? '启用' : '停用' }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn label="更新时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        </ElTableColumn>
        <ElTableColumn label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <ElButton link type="primary" @click="openSourceDialog(row)">编辑</ElButton>
            <ElButton link type="danger" @click="handleDeleteSource(row)">删除</ElButton>
          </template>
        </ElTableColumn>
      </ElTable>
      <div class="sb-pagination">
        <ElPagination
          v-model:current-page="sourcePage.current"
          v-model:page-size="sourcePage.size"
          :total="sourcePage.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          background
          @size-change="loadSources(1)"
          @current-change="loadSources()"
        />
      </div>
    </ElCard>

    <!-- 项目弹窗 -->
    <ElDialog
      v-model="sportDialogVisible"
      :title="sportForm.id ? '编辑项目' : '新增项目'"
      width="680px"
    >
      <ElForm ref="sportFormRef" :model="sportForm" :rules="sportRules" label-width="100px">
        <ElFormItem label="项目名称" prop="name">
          <ElInput
            v-model.trim="sportForm.name"
            maxlength="50"
            placeholder="如：英雄联盟 / 王者荣耀"
          />
        </ElFormItem>
        <ElFormItem label="一级分类" prop="category">
          <ElRadioGroup v-model="sportForm.category">
            <ElRadio value="ESPORTS">电竞</ElRadio>
          </ElRadioGroup>
        </ElFormItem>
        <ElRow :gutter="12">
          <ElCol :span="8">
            <ElFormItem label="可能平局">
              <ElSwitch v-model="sportForm.allowDraw" :active-value="1" :inactive-value="0" />
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="启用">
              <ElSwitch v-model="sportForm.enabled" :active-value="1" :inactive-value="0" />
            </ElFormItem>
          </ElCol>
          <ElCol :span="8">
            <ElFormItem label="排序">
              <ElInputNumber
                v-model="sportForm.sort"
                :min="0"
                :max="9999"
                controls-position="right"
              />
            </ElFormItem>
          </ElCol>
        </ElRow>
        <ElFormItem label="比分盘模板">
          <div class="template-box">
            <div class="template-actions">
              <ElButton size="small" @click="fillDefaultTemplate">载入电竞默认模板</ElButton>
              <ElButton size="small" @click="formatTemplateJson">格式化 JSON</ElButton>
              <span class="sb-muted"
                >结构：{"赛制":[{"group":分组名或null,"options":["选项文本"]}]}</span
              >
            </div>
            <ElInput
              v-model="sportForm.scoreTemplateText"
              type="textarea"
              :rows="8"
              placeholder='例如：{"BO3":[{"group":null,"options":["2:0","2:1","1:2","0:2"]}]}'
              class="template-input"
            />
          </div>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="sportDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="sportSubmitting" @click="submitSport">保存</ElButton>
      </template>
    </ElDialog>

    <!-- 映射弹窗 -->
    <ElDialog
      v-model="sourceDialogVisible"
      :title="sourceForm.id ? '编辑数据源映射' : '新增数据源映射'"
      width="500px"
    >
      <ElForm ref="sourceFormRef" :model="sourceForm" :rules="sourceRules" label-width="100px">
        <ElFormItem label="所属项目" prop="sportId">
          <ElSelect
            v-model="sourceForm.sportId"
            filterable
            placeholder="请选择项目"
            style="width: 100%"
          >
            <ElOption
              v-for="item in allSports"
              :key="item.id"
              :label="item.name"
              :value="item.id"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="数据源" prop="dataSource">
          <ElSelect v-model="sourceForm.dataSource" placeholder="请选择数据源" style="width: 100%">
            <ElOption
              v-for="item in sourceOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="外部代码" prop="externalCode">
          <ElInput
            v-model.trim="sourceForm.externalCode"
            maxlength="64"
            placeholder="如 league-of-legends / king-of-glory"
          />
        </ElFormItem>
        <ElFormItem label="启用">
          <ElSwitch v-model="sourceForm.enabled" :active-value="1" :inactive-value="0" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="sourceDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="sourceSubmitting" @click="submitSource">保存</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import {
    addSport,
    addSportSource,
    deleteSport,
    deleteSportSource,
    fetchAdminSports,
    fetchSportSources,
    updateSport,
    updateSportSource
  } from '@/api/sportbet-admin'
  import type { Category, DataSource, SportItem, SportSourceItem } from '@/types/sportbet'
  import {
    CATEGORY_LABEL,
    DATA_SOURCE_LABEL,
    defaultEsportsTemplate,
    formatDateTime,
    parseScoreTemplate
  } from '@/utils/sportbet'

  defineOptions({ name: 'SportConfig' })

  const activeTab = ref<'sports' | 'sources'>('sports')

  // ==================== 项目列表 ====================
  const sportLoading = ref(false)
  const sports = ref<SportItem[]>([])
  const allSports = ref<SportItem[]>([])
  const sportQuery = reactive<{ category: Category | ''; keyword: string }>({
    category: '',
    keyword: ''
  })
  const sportPage = reactive({ current: 1, size: 20, total: 0 })

  const loadSports = async (page?: number) => {
    if (page) sportPage.current = page
    sportLoading.value = true
    try {
      const res = await fetchAdminSports({
        category: sportQuery.category,
        keyword: sportQuery.keyword,
        page: sportPage.current,
        size: sportPage.size
      })
      sports.value = res.records || []
      sportPage.total = res.total || 0
    } finally {
      sportLoading.value = false
    }
  }

  const resetSportQuery = () => {
    sportQuery.category = ''
    sportQuery.keyword = ''
    loadSports(1)
  }

  /** 加载全量项目供下拉选择 */
  const loadAllSports = async () => {
    try {
      const res = await fetchAdminSports({ page: 1, size: 200 })
      allSports.value = res.records || []
    } catch {
      allSports.value = []
    }
  }

  const sportName = (id: string) => allSports.value.find((item) => item.id === id)?.name || '-'

  const templateSummary = (raw?: string | null) => {
    const template = parseScoreTemplate(raw)
    const keys = Object.keys(template)
    if (!keys.length) return '未配置'
    return keys
      .map((key) => {
        const count = (template[key] || []).reduce(
          (sum, group) => sum + (group.options?.length || 0),
          0
        )
        return `${key}（${count} 项）`
      })
      .join('、')
  }

  // 项目弹窗
  const sportDialogVisible = ref(false)
  const sportSubmitting = ref(false)
  const sportFormRef = ref<FormInstance>()
  const sportForm = reactive({
    id: '',
    name: '',
    category: 'ESPORTS' as Category,
    allowDraw: 0,
    enabled: 1,
    sort: 0,
    scoreTemplateText: ''
  })

  const sportRules: FormRules = {
    name: [{ required: true, message: '请输入项目名称', trigger: 'blur' }],
    category: [{ required: true, message: '请选择一级分类', trigger: 'change' }]
  }

  const openSportDialog = (row?: SportItem) => {
    if (row) {
      Object.assign(sportForm, {
        id: row.id,
        name: row.name,
        category: row.category,
        allowDraw: Number(row.allowDraw) ? 1 : 0,
        enabled: Number(row.enabled) ? 1 : 0,
        sort: row.sort ?? 0,
        scoreTemplateText: row.scoreTemplate
          ? JSON.stringify(parseScoreTemplate(row.scoreTemplate), null, 2)
          : ''
      })
    } else {
      Object.assign(sportForm, {
        id: '',
        name: '',
        category: 'ESPORTS',
        allowDraw: 0,
        enabled: 1,
        sort: 0,
        scoreTemplateText: JSON.stringify(defaultEsportsTemplate(), null, 2)
      })
    }
    sportDialogVisible.value = true
    nextTick(() => sportFormRef.value?.clearValidate())
  }

  const fillDefaultTemplate = () => {
    sportForm.scoreTemplateText = JSON.stringify(defaultEsportsTemplate(), null, 2)
  }

  const formatTemplateJson = () => {
    const text = sportForm.scoreTemplateText.trim()
    if (!text) return
    try {
      sportForm.scoreTemplateText = JSON.stringify(JSON.parse(text), null, 2)
    } catch {
      ElMessage.warning('模板 JSON 格式不正确，无法格式化')
    }
  }

  const submitSport = async () => {
    if (!sportFormRef.value) return
    const valid = await sportFormRef.value.validate().catch(() => false)
    if (!valid) return

    let scoreTemplate: string | null = null
    const text = sportForm.scoreTemplateText.trim()
    if (text) {
      try {
        const parsed = JSON.parse(text)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          ElMessage.error('比分盘模板必须是 JSON 对象')
          return
        }
        for (const key of Object.keys(parsed)) {
          const groups = parsed[key]
          if (!Array.isArray(groups)) {
            ElMessage.error(`赛制 ${key} 的值必须是分组数组`)
            return
          }
          for (const group of groups) {
            if (!Array.isArray(group?.options)) {
              ElMessage.error(`赛制 ${key} 的分组缺少 options 数组`)
              return
            }
          }
        }
        scoreTemplate = JSON.stringify(parsed)
      } catch {
        ElMessage.error('比分盘模板 JSON 格式不正确')
        return
      }
    }

    sportSubmitting.value = true
    try {
      const payload = {
        name: sportForm.name,
        category: sportForm.category,
        allowDraw: sportForm.allowDraw,
        scoreTemplate,
        enabled: sportForm.enabled,
        sort: sportForm.sort
      }
      if (sportForm.id) {
        await updateSport(sportForm.id, payload)
        ElMessage.success('项目已更新')
      } else {
        await addSport(payload)
        ElMessage.success('项目已新增')
      }
      sportDialogVisible.value = false
      await Promise.all([loadSports(), loadAllSports()])
    } finally {
      sportSubmitting.value = false
    }
  }

  const handleDeleteSport = async (row: SportItem) => {
    try {
      await ElMessageBox.confirm(
        `确定删除项目「${row.name}」吗？已关联的赛事与映射可能受影响，建议优先停用。`,
        '删除项目',
        { type: 'warning', confirmButtonText: '确定删除', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    await deleteSport(row.id)
    ElMessage.success('删除成功')
    await Promise.all([loadSports(), loadAllSports()])
  }

  // ==================== 数据源映射 ====================
  const sourceLoading = ref(false)
  const sources = ref<SportSourceItem[]>([])
  const sourceQuery = reactive<{ sportId: string; dataSource: DataSource | '' }>({
    sportId: '',
    dataSource: ''
  })
  const sourcePage = reactive({ current: 1, size: 50, total: 0 })
  const sourceOptions: Array<{ value: DataSource; label: string }> = [
    { value: 'PANDASCORE', label: 'PandaScore（电竞）' }
  ]

  const loadSources = async (page?: number) => {
    if (page) sourcePage.current = page
    sourceLoading.value = true
    try {
      const res = await fetchSportSources({
        sportId: sourceQuery.sportId,
        dataSource: sourceQuery.dataSource,
        page: sourcePage.current,
        size: sourcePage.size
      })
      sources.value = res.records || []
      sourcePage.total = res.total || 0
    } finally {
      sourceLoading.value = false
    }
  }

  const resetSourceQuery = () => {
    sourceQuery.sportId = ''
    sourceQuery.dataSource = ''
    loadSources(1)
  }

  const sourceDialogVisible = ref(false)
  const sourceSubmitting = ref(false)
  const sourceFormRef = ref<FormInstance>()
  const sourceForm = reactive({
    id: '',
    sportId: '',
    dataSource: 'PANDASCORE' as DataSource,
    externalCode: '',
    enabled: 1
  })

  const sourceRules: FormRules = {
    sportId: [{ required: true, message: '请选择所属项目', trigger: 'change' }],
    dataSource: [{ required: true, message: '请选择数据源', trigger: 'change' }],
    externalCode: [{ required: true, message: '请输入外部代码', trigger: 'blur' }]
  }

  const openSourceDialog = (row?: SportSourceItem) => {
    if (row) {
      Object.assign(sourceForm, {
        id: row.id,
        sportId: row.sportId,
        dataSource: row.dataSource,
        externalCode: row.externalCode,
        enabled: Number(row.enabled) ? 1 : 0
      })
    } else {
      Object.assign(sourceForm, {
        id: '',
        sportId: sourceQuery.sportId || '',
        dataSource: 'PANDASCORE',
        externalCode: '',
        enabled: 1
      })
    }
    sourceDialogVisible.value = true
    nextTick(() => sourceFormRef.value?.clearValidate())
  }

  const submitSource = async () => {
    if (!sourceFormRef.value) return
    const valid = await sourceFormRef.value.validate().catch(() => false)
    if (!valid) return
    sourceSubmitting.value = true
    try {
      const payload = {
        sportId: sourceForm.sportId,
        dataSource: sourceForm.dataSource,
        externalCode: sourceForm.externalCode,
        enabled: sourceForm.enabled
      }
      if (sourceForm.id) {
        await updateSportSource(sourceForm.id, payload)
        ElMessage.success('映射已更新')
      } else {
        await addSportSource(payload)
        ElMessage.success('映射已新增')
      }
      sourceDialogVisible.value = false
      await loadSources()
    } finally {
      sourceSubmitting.value = false
    }
  }

  const handleDeleteSource = async (row: SportSourceItem) => {
    try {
      await ElMessageBox.confirm(
        `确定删除「${DATA_SOURCE_LABEL[row.dataSource] || row.dataSource} / ${row.externalCode}」映射吗？`,
        '删除映射',
        { type: 'warning', confirmButtonText: '确定删除', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    await deleteSportSource(row.id)
    ElMessage.success('删除成功')
    await loadSources()
  }

  onMounted(async () => {
    await loadAllSports()
    await Promise.all([loadSports(), loadSources()])
  })
</script>

<style scoped>
  .template-box {
    width: 100%;
  }

  .template-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    margin-bottom: 8px;
  }

  .template-input :deep(.el-textarea__inner) {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    line-height: 1.6;
  }
</style>
