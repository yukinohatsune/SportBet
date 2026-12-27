<template>
  <div class="sb-page">
    <!-- 批次列表 -->
    <template v-if="mode === 'batches'">
      <ElCard class="sb-filter-card" shadow="never">
        <ElForm :inline="true" class="sb-filter-form" @submit.prevent>
          <ElFormItem label="批次号 / 备注">
            <ElInput
              v-model.trim="batchQuery.keyword"
              clearable
              placeholder="批次号或备注"
              style="width: 220px"
              @keyup.enter="loadBatches(1)"
            />
          </ElFormItem>
          <ElFormItem>
            <ElButton type="primary" @click="loadBatches(1)">查询</ElButton>
            <ElButton @click="resetBatchQuery">重置</ElButton>
          </ElFormItem>
        </ElForm>
      </ElCard>

      <ElCard class="sb-table-card" shadow="never">
        <div class="sb-toolbar">
          <div class="sb-toolbar-left">
            <ElButton type="primary" @click="openBatchDialog">新建卡密批次</ElButton>
          </div>
          <div class="sb-toolbar-right">
            <ElButton :loading="batchLoading" @click="loadBatches()">刷新</ElButton>
          </div>
        </div>
        <div class="sb-tip">
          卡密固定 11 档面额（10 元 ~ 1,000,000 元），生成后有效期 1 年；导出 CSV
          为明文卡号，仅管理员可操作，请妥善保管并在导出后及时清理本地文件。
          仅「未使用」且未过期的卡密可作废。
        </div>
        <ElTable v-loading="batchLoading" :data="batches" border stripe>
          <ElTableColumn label="批次号" min-width="200">
            <template #default="{ row }">
              <span class="sb-code">{{ row.batchNo }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="面额" width="130" align="right">
            <template #default="{ row }">
              <span class="sb-money">{{ fenToYuan(row.faceValue, true) }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="quantity" label="数量" width="80" align="center" />
          <ElTableColumn label="未使用 / 已使用 / 已作废" width="190" align="center">
            <template #default="{ row }">
              <template
                v-if="row.unusedCount != null || row.usedCount != null || row.voidCount != null"
              >
                <span class="sb-money--in">{{ row.unusedCount ?? 0 }}</span>
                /
                <span>{{ row.usedCount ?? 0 }}</span>
                /
                <span class="sb-money--out">{{ row.voidCount ?? 0 }}</span>
              </template>
              <span v-else class="sb-muted">-</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="备注" min-width="150">
            <template #default="{ row }">
              <span>{{ row.remark || '-' }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="制作人" width="120">
            <template #default="{ row }">{{ row.createdByName || '-' }}</template>
          </ElTableColumn>
          <ElTableColumn label="制作时间" width="170">
            <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="190" fixed="right">
            <template #default="{ row }">
              <ElButton link type="primary" @click="openKeys(row)">查看卡密</ElButton>
              <ElButton link type="primary" @click="exportBatch(row)">导出 CSV</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
        <div class="sb-pagination">
          <ElPagination
            v-model:current-page="batchPage.current"
            v-model:page-size="batchPage.size"
            :total="batchPage.total"
            :page-sizes="[10, 20, 50]"
            layout="total, sizes, prev, pager, next"
            background
            @size-change="loadBatches(1)"
            @current-change="loadBatches()"
          />
        </div>
      </ElCard>
    </template>

    <!-- 卡密列表 -->
    <template v-else>
      <ElCard class="sb-filter-card" shadow="never">
        <ElForm :inline="true" class="sb-filter-form" @submit.prevent>
          <ElFormItem label="当前批次">
            <span class="current-batch">
              <span class="sb-code">{{ currentBatch?.batchNo || '-' }}</span>
              <span class="sb-muted">
                面额 {{ fenToYuan(currentBatch?.faceValue, true) }} · 数量
                {{ currentBatch?.quantity ?? '-' }}
              </span>
            </span>
          </ElFormItem>
          <ElFormItem label="状态">
            <ElSelect v-model="keyQuery.status" clearable placeholder="全部" style="width: 130px">
              <ElOption label="未使用" value="UNUSED" />
              <ElOption label="已使用" value="USED" />
              <ElOption label="已过期" value="EXPIRED" />
              <ElOption label="已作废" value="VOID" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="卡号">
            <ElInput
              v-model.trim="keyQuery.cardNo"
              clearable
              placeholder="精确 / 前缀匹配"
              style="width: 220px"
              @keyup.enter="loadKeys(1)"
            />
          </ElFormItem>
          <ElFormItem>
            <ElButton type="primary" @click="loadKeys(1)">查询</ElButton>
            <ElButton @click="resetKeyQuery">重置</ElButton>
            <ElButton @click="backToBatches">返回批次列表</ElButton>
          </ElFormItem>
        </ElForm>
      </ElCard>

      <ElCard class="sb-table-card" shadow="never">
        <div class="sb-toolbar">
          <div class="sb-toolbar-left">
            <ElButton type="danger" plain :disabled="!selectedKeys.length" @click="handleBatchVoid">
              批量作废{{ selectedKeys.length ? `（${selectedKeys.length}）` : '' }}
            </ElButton>
          </div>
          <div class="sb-toolbar-right">
            <ElButton @click="exportCurrentKeys">导出当前筛选 CSV</ElButton>
            <ElButton :loading="keyLoading" @click="loadKeys()">刷新</ElButton>
          </div>
        </div>
        <ElTable
          ref="keyTableRef"
          v-loading="keyLoading"
          :data="keys"
          border
          stripe
          @selection-change="handleKeySelectionChange"
        >
          <ElTableColumn
            type="selection"
            width="48"
            :selectable="isSelectableKey"
            reserve-selection
          />
          <ElTableColumn label="卡号" min-width="230">
            <template #default="{ row }">
              <span class="sb-code">{{ row.cardNo }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="面额" width="120" align="right">
            <template #default="{ row }">
              <span class="sb-money">{{ fenToYuan(row.faceValue, true) }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="状态" width="90" align="center">
            <template #default="{ row }">
              <ElTag :type="cardTag(row.status)" size="small">
                {{ CARD_STATUS_LABEL[row.status as CardStatus] || row.status }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn label="制作时间" width="160">
            <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
          </ElTableColumn>
          <ElTableColumn label="到期时间" width="160">
            <template #default="{ row }">{{ formatDateTime(row.expireAt) }}</template>
          </ElTableColumn>
          <ElTableColumn label="兑换人 / 时间" width="190">
            <template #default="{ row }">
              <template v-if="row.redeemedAt">
                <div>{{ row.redeemedByName || row.redeemedBy || '-' }}</div>
                <div class="sb-muted">{{ formatDateTime(row.redeemedAt, true) }}</div>
              </template>
              <span v-else class="sb-muted">-</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="作废时间" width="160">
            <template #default="{ row }">
              {{ row.voidedAt ? formatDateTime(row.voidedAt, true) : '-' }}
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="100" fixed="right">
            <template #default="{ row }">
              <ElButton
                link
                type="danger"
                :disabled="row.status !== 'UNUSED'"
                @click="handleVoidKey(row)"
              >
                作废
              </ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
        <div class="sb-pagination">
          <ElPagination
            v-model:current-page="keyPage.current"
            v-model:page-size="keyPage.size"
            :total="keyPage.total"
            :page-sizes="[10, 20, 50, 100]"
            layout="total, sizes, prev, pager, next"
            background
            @size-change="loadKeys(1)"
            @current-change="loadKeys()"
          />
        </div>
      </ElCard>
    </template>

    <!-- 新建批次弹窗 -->
    <ElDialog v-model="batchDialogVisible" title="新建卡密批次" width="500px" destroy-on-close>
      <ElForm ref="batchFormRef" :model="batchForm" :rules="batchRules" label-width="90px">
        <ElFormItem label="面额档位" prop="faceValue">
          <ElSelect v-model="batchForm.faceValue" placeholder="请选择面额" style="width: 100%">
            <ElOption
              v-for="value in CARD_FACE_VALUES"
              :key="value"
              :label="`${value.toLocaleString()} 元`"
              :value="yuanToFen(value)"
            />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="生成数量" prop="quantity">
          <ElInputNumber
            v-model="batchForm.quantity"
            :min="1"
            :max="10000"
            controls-position="right"
            style="width: 100%"
          />
        </ElFormItem>
        <ElFormItem label="备注">
          <ElInput
            v-model.trim="batchForm.remark"
            maxlength="200"
            placeholder="选填，如渠道 / 用途说明"
          />
        </ElFormItem>
      </ElForm>
      <div class="sb-tip">
        生成后卡密有效期 = 制作时间 + 1
        年，过期不可兑换；兑换成功即置为「已使用」并增加用户余额与待打码金额。
        卡密为高熵随机字符串，生成后请及时导出并妥善保管。
      </div>
      <template #footer>
        <ElButton @click="batchDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="batchSubmitting" @click="submitBatch">确认生成</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
  import {
    batchVoidCardKeys,
    createCardBatch,
    fetchCardBatches,
    fetchCardKeys,
    voidCardKey
  } from '@/api/sportbet-admin'
  import type { CardBatchItem, CardKeyItem, CardStatus } from '@/types/sportbet'
  import {
    CARD_FACE_VALUES,
    CARD_STATUS_LABEL,
    fenToYuan,
    formatDateTime,
    yuanToFen
  } from '@/utils/sportbet'

  defineOptions({ name: 'CardManage' })

  const mode = ref<'batches' | 'keys'>('batches')

  // ==================== 批次 ====================
  const batchLoading = ref(false)
  const batchSubmitting = ref(false)
  const batches = ref<CardBatchItem[]>([])
  const batchQuery = reactive({ keyword: '' })
  const batchPage = reactive({ current: 1, size: 20, total: 0 })

  const batchDialogVisible = ref(false)
  const batchFormRef = ref<FormInstance>()
  const batchForm = reactive<{ faceValue: number | undefined; quantity: number; remark: string }>({
    faceValue: undefined,
    quantity: 10,
    remark: ''
  })
  const batchRules: FormRules = {
    faceValue: [{ required: true, message: '请选择面额档位', trigger: 'change' }],
    quantity: [{ required: true, message: '请输入生成数量', trigger: 'blur' }]
  }

  const loadBatches = async (nextPage?: number) => {
    if (nextPage) batchPage.current = nextPage
    batchLoading.value = true
    try {
      const res = await fetchCardBatches({
        keyword: batchQuery.keyword,
        page: batchPage.current,
        size: batchPage.size
      })
      batches.value = res.records || []
      batchPage.total = res.total || 0
    } finally {
      batchLoading.value = false
    }
  }

  const resetBatchQuery = () => {
    batchQuery.keyword = ''
    loadBatches(1)
  }

  const openBatchDialog = () => {
    Object.assign(batchForm, { faceValue: undefined, quantity: 10, remark: '' })
    batchDialogVisible.value = true
    nextTick(() => batchFormRef.value?.clearValidate())
  }

  const submitBatch = async () => {
    if (!batchFormRef.value) return
    const valid = await batchFormRef.value.validate().catch(() => false)
    if (!valid || batchForm.faceValue == null) return
    try {
      await ElMessageBox.confirm(
        `将生成 ${batchForm.quantity} 张面额 ${fenToYuan(batchForm.faceValue, true)} 的卡密（有效期 1 年），确定生成吗？`,
        '确认生成卡密批次',
        { type: 'warning', confirmButtonText: '确认生成', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    batchSubmitting.value = true
    try {
      const batch = await createCardBatch({
        faceValue: batchForm.faceValue,
        quantity: batchForm.quantity,
        remark: batchForm.remark || undefined
      })
      ElMessage.success(`批次已生成：${batch?.batchNo || ''}`)
      batchDialogVisible.value = false
      await loadBatches(1)
    } finally {
      batchSubmitting.value = false
    }
  }

  // ==================== 卡密 ====================
  const keyLoading = ref(false)
  const keys = ref<CardKeyItem[]>([])
  const currentBatch = ref<CardBatchItem | null>(null)
  const keyTableRef = ref()
  const selectedKeys = ref<CardKeyItem[]>([])
  const keyQuery = reactive<{ status: CardStatus | ''; cardNo: string }>({ status: '', cardNo: '' })
  const keyPage = reactive({ current: 1, size: 20, total: 0 })

  const cardTag = (status: CardStatus): 'success' | 'info' | 'warning' | 'danger' => {
    if (status === 'UNUSED') return 'success'
    if (status === 'USED') return 'info'
    if (status === 'EXPIRED') return 'warning'
    return 'danger'
  }

  const isSelectableKey = (row: CardKeyItem) => row.status === 'UNUSED'

  const handleKeySelectionChange = (rows: CardKeyItem[]) => {
    selectedKeys.value = rows
  }

  const openKeys = (batch: CardBatchItem) => {
    currentBatch.value = batch
    mode.value = 'keys'
    resetKeyQuery()
  }

  const backToBatches = () => {
    mode.value = 'batches'
    currentBatch.value = null
  }

  const loadKeys = async (nextPage?: number) => {
    if (!currentBatch.value) return
    if (nextPage) keyPage.current = nextPage
    keyLoading.value = true
    try {
      const res = await fetchCardKeys({
        batchId: currentBatch.value.id,
        status: keyQuery.status,
        cardNo: keyQuery.cardNo,
        page: keyPage.current,
        size: keyPage.size
      })
      keys.value = res.records || []
      keyPage.total = res.total || 0
    } finally {
      keyLoading.value = false
    }
  }

  const resetKeyQuery = () => {
    keyQuery.status = ''
    keyQuery.cardNo = ''
    selectedKeys.value = []
    keyTableRef.value?.clearSelection?.()
    loadKeys(1)
  }

  const handleVoidKey = async (row: CardKeyItem) => {
    try {
      await ElMessageBox.confirm(
        `确定作废卡密 ${row.cardNo}（面额 ${fenToYuan(row.faceValue, true)}）吗？作废后不可兑换、不可恢复。`,
        '作废卡密',
        { type: 'warning', confirmButtonText: '确认作废', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    await voidCardKey(row.id)
    ElMessage.success('卡密已作废')
    await loadKeys()
  }

  const handleBatchVoid = async () => {
    if (!selectedKeys.value.length) return
    try {
      await ElMessageBox.confirm(
        `确定作废选中的 ${selectedKeys.value.length} 张未使用卡密吗？作废后不可兑换、不可恢复。`,
        '批量作废卡密',
        { type: 'warning', confirmButtonText: '确认作废', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    await batchVoidCardKeys(selectedKeys.value.map((item) => item.id))
    ElMessage.success('批量作废成功')
    selectedKeys.value = []
    keyTableRef.value?.clearSelection?.()
    await loadKeys()
  }

  // ==================== CSV 导出 ====================
  const escapeCsv = (value: unknown) => {
    const text = value == null ? '' : String(value)
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }

  const downloadCsv = (filename: string, headers: string[], rows: unknown[][]) => {
    const lines = [
      headers.map(escapeCsv).join(','),
      ...rows.map((row) => row.map(escapeCsv).join(','))
    ]
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  /** 分批拉取筛选条件下全部卡密（用于导出明文 CSV） */
  const fetchAllKeysForExport = async (params: {
    batchId?: string
    status?: CardStatus | ''
    cardNo?: string
  }): Promise<CardKeyItem[]> => {
    const size = 500
    const all: CardKeyItem[] = []
    let page = 1
    // 上限保护，避免异常情况下无限循环
    while (page <= 100) {
      const res = await fetchCardKeys({
        batchId: params.batchId,
        status: params.status,
        cardNo: params.cardNo,
        page,
        size
      })
      const records = res.records || []
      all.push(...records)
      if (records.length < size || all.length >= (res.total || 0)) break
      page += 1
    }
    return all
  }

  const exportKeysToCsv = async (
    filename: string,
    params: { batchId?: string; status?: CardStatus | ''; cardNo?: string },
    emptyHint: string
  ) => {
    try {
      await ElMessageBox.confirm(
        '导出内容为 CSV 明文卡密，仅限管理员操作。导出后请妥善保管文件，使用完毕及时删除，避免泄露。确定导出吗？',
        '导出明文卡密',
        { type: 'warning', confirmButtonText: '确认导出', cancelButtonText: '取消' }
      )
    } catch {
      return
    }
    const all = await fetchAllKeysForExport(params)
    if (!all.length) {
      ElMessage.warning(emptyHint)
      return
    }
    downloadCsv(
      filename,
      ['卡号', '面额(元)', '状态', '制作时间', '到期时间', '兑换人', '兑换时间', '作废时间'],
      all.map((item) => [
        item.cardNo,
        fenToYuan(item.faceValue),
        CARD_STATUS_LABEL[item.status] || item.status,
        formatDateTime(item.createdAt, true),
        formatDateTime(item.expireAt, true),
        item.redeemedByName || item.redeemedBy || '',
        item.redeemedAt ? formatDateTime(item.redeemedAt, true) : '',
        item.voidedAt ? formatDateTime(item.voidedAt, true) : ''
      ])
    )
    ElMessage.success(`已导出 ${all.length} 条卡密`)
  }

  const exportBatch = async (batch: CardBatchItem) => {
    const filename = `cards_${batch.batchNo}_${fenToYuan(batch.faceValue).replace('.', '')}yuan.csv`
    await exportKeysToCsv(filename, { batchId: batch.id }, '该批次暂无卡密可导出')
  }

  const exportCurrentKeys = async () => {
    if (!currentBatch.value) return
    const suffix = keyQuery.status ? `_${keyQuery.status}` : ''
    const filename = `cards_${currentBatch.value.batchNo}${suffix}.csv`
    await exportKeysToCsv(
      filename,
      {
        batchId: currentBatch.value.id,
        status: keyQuery.status,
        cardNo: keyQuery.cardNo
      },
      '当前筛选条件下暂无可导出的卡密'
    )
  }

  onMounted(() => {
    loadBatches(1)
  })
</script>

<style scoped>
  .current-batch {
    display: inline-flex;
    gap: 8px;
    align-items: center;
  }
</style>
