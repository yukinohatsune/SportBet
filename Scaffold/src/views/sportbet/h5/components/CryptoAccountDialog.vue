<template>
  <div class="h5-modal-mask" @click.self="emit('close')">
    <div class="h5-modal" role="dialog" aria-modal="true" aria-label="收款地址">
      <div class="h5-modal__head">
        <div class="h5-account-head">
          <button
            v-if="mode === 'form'"
            type="button"
            class="h5-account-back"
            aria-label="返回列表"
            @click="backToList"
          >
            ‹ 返回
          </button>
          <h3 class="h5-modal__title">
            {{ mode === 'form' ? (editingId ? '编辑收款账号' : '新增收款账号') : '收款地址' }}
          </h3>
        </div>
        <button type="button" class="h5-modal__close" aria-label="关闭" @click="emit('close')">
          ✕
        </button>
      </div>
      <div class="h5-modal__body">
        <div v-if="loading" class="h5-empty">加载中...</div>

        <!-- 账号列表视图 -->
        <template v-else-if="mode === 'list'">
          <div v-if="whitelistEmpty" class="h5-tip h5-tip--danger">
            当前未配置可用的提现网络白名单，暂时无法设置收款账号，请联系客服。
          </div>

          <template v-if="accounts.length > 0">
            <div class="h5-account-list-head">
              <span class="h5-label" style="margin-bottom: 0">已保存收款账号</span>
              <span class="h5-muted">{{ accounts.length }} / {{ CRYPTO_ACCOUNT_MAX }}</span>
            </div>

            <div
              v-for="account in accounts"
              :key="account.id"
              class="h5-account-card"
              :class="{ 'is-default': account.isDefault }"
            >
              <div class="h5-account-card__head">
                <span class="h5-account-card__name">{{ account.label || '未命名账号' }}</span>
                <span class="h5-account-card__tags">
                  <span v-if="account.isDefault" class="h5-tag h5-tag--primary">默认</span>
                  <span class="h5-tag h5-tag--info">
                    {{ account.cryptoCurrency }}-{{ account.cryptoNetwork }}
                  </span>
                  <span v-if="!inWhitelist(account)" class="h5-tag h5-tag--danger">不在白名单</span>
                </span>
              </div>
              <div class="h5-addr-box">{{ account.cryptoAddress }}</div>
              <div class="h5-muted" style="margin-top: 6px">
                更新于 {{ formatDateTime(account.updatedAt || account.createdAt, true) }}
              </div>
              <div class="h5-account-card__ops">
                <button
                  v-if="!account.isDefault"
                  type="button"
                  class="h5-btn h5-btn--ghost h5-btn--sm"
                  :disabled="busyId === account.id"
                  @click="handleSetDefault(account)"
                >
                  设为默认
                </button>
                <button
                  type="button"
                  class="h5-btn h5-btn--ghost h5-btn--sm"
                  :disabled="busyId === account.id"
                  @click="openEdit(account)"
                >
                  编辑
                </button>
                <button
                  type="button"
                  class="h5-btn h5-btn--danger h5-btn--sm"
                  :disabled="busyId === account.id"
                  @click="handleDelete(account)"
                >
                  删除
                </button>
              </div>
            </div>
          </template>
          <div v-else class="h5-tip h5-tip--warn">
            尚未设置收款账号，点击下方按钮添加；提现时需选择已保存的收款账号。
          </div>

          <div v-if="accounts.length < CRYPTO_ACCOUNT_MAX" class="h5-account-add">
            <button
              type="button"
              class="h5-btn h5-btn--block"
              :disabled="saving || whitelistEmpty"
              @click="openCreate"
            >
              新增收款账号
            </button>
          </div>
          <div v-else class="h5-tip h5-tip--warn">
            最多保存 {{ CRYPTO_ACCOUNT_MAX }} 个收款账号，已达上限；如需新增请先删除不常用的账号。
          </div>

          <div class="h5-muted" style="margin-top: 12px">
            最多可保存
            {{ CRYPTO_ACCOUNT_MAX }}
            个收款账号；提现时在提现页选择要使用的账号，提交时快照当时的币种、网络与地址，修改或删除仅对之后的提现申请生效；平台不做链上校验，请务必确认所选网络与地址完全匹配。
          </div>
        </template>

        <!-- 账号表单视图 -->
        <template v-else>
          <div v-if="whitelistEmpty" class="h5-tip h5-tip--danger">
            当前未配置可用的提现网络白名单，暂时无法保存收款账号，请联系客服。
          </div>

          <div class="h5-field">
            <label class="h5-label">备注名（选填）</label>
            <input
              v-model="form.label"
              class="h5-input"
              type="text"
              maxlength="20"
              placeholder="如 主力钱包 / 交易所，方便提现时区分"
              autocomplete="off"
            />
          </div>

          <div class="h5-field">
            <label class="h5-label">币种</label>
            <H5Select
              v-model="form.cryptoCurrency"
              :options="currencyOptions"
              :disabled="currencyOptions.length === 0"
              placeholder="请选择币种"
            />
          </div>

          <div class="h5-field">
            <label class="h5-label">网络</label>
            <H5Select
              v-model="form.cryptoNetwork"
              :options="networkOptions"
              :disabled="networkOptions.length === 0"
              placeholder="请选择网络"
            />
            <div class="h5-muted" style="margin-top: 5px">
              仅支持平台白名单内的低成本网络：{{ whitelistText || '未配置' }}
            </div>
          </div>

          <div class="h5-field">
            <label class="h5-label">收款地址</label>
            <textarea
              v-model="form.cryptoAddress"
              class="h5-textarea"
              placeholder="请输入或粘贴您的收款地址"
              maxlength="128"
              rows="3"
              autocomplete="off"
              spellcheck="false"
            ></textarea>
            <div class="h5-muted" style="margin-top: 5px; text-align: right">
              {{ form.cryptoAddress.trim().length }} / 128
            </div>
          </div>

          <div v-if="editingAccountWarning" class="h5-tip h5-tip--warn">
            {{ editingAccountWarning }}
          </div>

          <label v-if="!editingId && accounts.length > 0" class="h5-account-check">
            <input v-model="formIsDefault" type="checkbox" />
            <span>设为默认收款账号（提现时默认选中）</span>
          </label>
          <div v-else-if="!editingId" class="h5-muted" style="margin-bottom: 12px">
            首个收款账号将自动设为默认收款账号。
          </div>

          <div class="h5-muted" style="margin-bottom: 12px">
            保存前请再次核对币种、网络与地址；平台不做链上校验，地址填写错误可能导致资产无法追回。
          </div>

          <button
            type="button"
            class="h5-btn h5-btn--block"
            :disabled="saving || loading || whitelistEmpty"
            @click="handleSave"
          >
            {{ saving ? '保存中...' : editingId ? '保存修改' : '保存收款账号' }}
          </button>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { fetchPublicConfig } from '@/api/sportbet-public'
  import {
    CRYPTO_ACCOUNT_MAX,
    createMyCryptoAccount,
    deleteMyCryptoAccount,
    fetchMyCryptoAccounts,
    setDefaultMyCryptoAccount,
    updateMyCryptoAccount
  } from '@/api/sportbet-user'
  import type { CryptoAccount, PublicConfig } from '@/types/sportbet'
  import { formatDateTime } from '@/utils/sportbet'
  import H5Select from './H5Select.vue'

  defineOptions({ name: 'H5CryptoAccountDialog' })

  const emit = defineEmits<{
    (e: 'close'): void
    /** 账号列表发生变更（新增 / 编辑 / 删除 / 设为默认）后触发，供提现页刷新 */
    (e: 'changed'): void
  }>()

  const config = ref<PublicConfig | null>(null)
  const accounts = ref<CryptoAccount[]>([])
  const loading = ref(true)
  const saving = ref(false)
  const busyId = ref<string | null>(null)

  const mode = ref<'list' | 'form'>('list')
  const editingId = ref<string | null>(null)
  const formIsDefault = ref(false)

  const form = reactive({
    label: '',
    cryptoCurrency: '',
    cryptoNetwork: '',
    cryptoAddress: ''
  })

  /** 白名单组合：币种 → 网络列表 */
  const networkMap = computed<Record<string, string[]>>(() => {
    const map: Record<string, string[]> = {}
    const list = config.value?.withdrawCryptoNetworks || []
    list.forEach((item) => {
      const idx = item.indexOf('-')
      if (idx <= 0 || idx === item.length - 1) return
      const currency = item.slice(0, idx).trim().toUpperCase()
      const network = item
        .slice(idx + 1)
        .trim()
        .toUpperCase()
      if (!currency || !network) return
      if (!map[currency]) map[currency] = []
      if (!map[currency].includes(network)) map[currency].push(network)
    })
    return map
  })

  const currencyOptions = computed(() => Object.keys(networkMap.value))
  const networkOptions = computed(() => networkMap.value[form.cryptoCurrency] || [])
  const whitelistText = computed(() => (config.value?.withdrawCryptoNetworks || []).join('、'))
  const whitelistEmpty = computed(() => {
    const list = config.value?.withdrawCryptoNetworks
    return Array.isArray(list) && list.length === 0
  })

  const inWhitelist = (account: CryptoAccount) => {
    if (!config.value) return true
    const pair = `${account.cryptoCurrency}-${account.cryptoNetwork}`
    return config.value.withdrawCryptoNetworks.includes(pair)
  }

  const editingAccountWarning = computed(() => {
    if (!editingId.value) return ''
    const origin = accounts.value.find((a) => a.id === editingId.value)
    if (!origin || inWhitelist(origin)) return ''
    const pair = `${origin.cryptoCurrency}-${origin.cryptoNetwork}`
    return `原收款账号（${pair}）不在平台白名单内，已切换为白名单支持的币种与网络，请确认后保存。`
  })

  const accountName = (account: CryptoAccount) =>
    account.label || `${account.cryptoCurrency}-${account.cryptoNetwork}`

  const normalizeForm = () => {
    const currencies = currencyOptions.value
    if (currencies.length > 0 && !currencies.includes(form.cryptoCurrency)) {
      form.cryptoCurrency = currencies[0]
    }
    const networks = networkMap.value[form.cryptoCurrency] || []
    if (networks.length > 0 && !networks.includes(form.cryptoNetwork)) {
      form.cryptoNetwork = networks[0]
    }
  }

  watch(
    () => form.cryptoCurrency,
    () => {
      const networks = networkOptions.value
      if (networks.length > 0 && !networks.includes(form.cryptoNetwork)) {
        form.cryptoNetwork = networks[0]
      }
    }
  )

  const resetForm = () => {
    form.label = ''
    form.cryptoCurrency = ''
    form.cryptoNetwork = ''
    form.cryptoAddress = ''
    formIsDefault.value = false
  }

  const loadData = async () => {
    loading.value = true
    try {
      const [cfg, list] = await Promise.all([
        fetchPublicConfig().catch(() => null),
        fetchMyCryptoAccounts().catch(() => [])
      ])
      config.value = cfg
      accounts.value = list || []
    } finally {
      loading.value = false
    }
  }

  const reloadAccounts = async () => {
    try {
      accounts.value = (await fetchMyCryptoAccounts()) || []
    } catch {
      // 忽略
    }
  }

  const backToList = () => {
    mode.value = 'list'
    editingId.value = null
    resetForm()
  }

  const openCreate = () => {
    editingId.value = null
    resetForm()
    normalizeForm()
    mode.value = 'form'
  }

  const openEdit = (account: CryptoAccount) => {
    editingId.value = account.id || null
    form.label = account.label || ''
    form.cryptoCurrency = account.cryptoCurrency
    form.cryptoNetwork = account.cryptoNetwork
    form.cryptoAddress = account.cryptoAddress
    formIsDefault.value = false
    normalizeForm()
    mode.value = 'form'
  }

  const handleSetDefault = async (account: CryptoAccount) => {
    if (!account.id) return
    const name = accountName(account)
    try {
      await ElMessageBox.confirm(
        `确认将「${name}」设为默认收款账号吗？提现时将默认选中该账号。`,
        '设为默认收款账号',
        {
          confirmButtonText: '确认设置',
          cancelButtonText: '取消',
          type: 'info',
          customClass: 'h5-confirm-box'
        }
      )
    } catch {
      return
    }
    busyId.value = account.id
    try {
      accounts.value = (await setDefaultMyCryptoAccount(account.id)) || []
      ElMessage.success('已设为默认收款账号')
      emit('changed')
    } finally {
      busyId.value = null
    }
  }

  const handleDelete = async (account: CryptoAccount) => {
    if (!account.id) return
    const name = accountName(account)
    const defaultTip = account.isDefault
      ? '该账号为默认收款账号，删除后将自动把剩余最早的账号设为默认。'
      : ''
    try {
      await ElMessageBox.confirm(
        `确认删除收款账号「${name}」吗？${defaultTip}删除仅影响之后的提现申请，已提交的提现单仍按申请时快照不变。`,
        '删除收款账号',
        {
          confirmButtonText: '确认删除',
          cancelButtonText: '取消',
          type: 'warning',
          confirmButtonClass: 'el-button--danger',
          customClass: 'h5-confirm-box'
        }
      )
    } catch {
      return
    }
    busyId.value = account.id
    try {
      accounts.value = (await deleteMyCryptoAccount(account.id)) || []
      ElMessage.success('收款账号已删除')
      emit('changed')
    } finally {
      busyId.value = null
    }
  }

  const handleSave = async () => {
    const currency = form.cryptoCurrency.trim().toUpperCase()
    const network = form.cryptoNetwork.trim().toUpperCase()
    const address = form.cryptoAddress.trim()
    const label = form.label.trim()

    if (label.length > 20) {
      ElMessage.warning('备注名长度不能超过 20 个字')
      return
    }
    if (!currency || !network) {
      ElMessage.warning('请选择币种与网络')
      return
    }
    if (!(config.value?.withdrawCryptoNetworks || []).includes(`${currency}-${network}`)) {
      ElMessage.warning('所选币种与网络不在平台白名单内')
      return
    }
    if (!address) {
      ElMessage.warning('请输入收款地址')
      return
    }
    if (address.length > 128) {
      ElMessage.warning('收款地址长度不能超过 128 位')
      return
    }
    if (/\s/.test(address)) {
      ElMessage.warning('收款地址不能包含空格')
      return
    }
    if (
      accounts.value.some(
        (a) =>
          a.id !== editingId.value &&
          a.cryptoCurrency === currency &&
          a.cryptoNetwork === network &&
          a.cryptoAddress === address
      )
    ) {
      ElMessage.warning('该收款地址已存在，请勿重复添加')
      return
    }

    const nameText = label ? `${label}（${currency}-${network}）` : `${currency}-${network}`
    const defaultTip =
      !editingId.value && formIsDefault.value && accounts.value.length > 0
        ? '\n保存后将设为默认收款账号。'
        : ''
    try {
      await ElMessageBox.confirm(
        `请再次确认收款账号：\n${nameText}\n${address}${defaultTip}\n\n保存后仅对之后的提现申请生效；平台不做链上校验，地址填写错误可能导致资产无法追回。`,
        editingId.value ? '确认保存修改' : '确认新增收款账号',
        {
          confirmButtonText: '确认保存',
          cancelButtonText: '再检查一下',
          type: 'warning',
          customClass: 'h5-confirm-box'
        }
      )
    } catch {
      return
    }

    saving.value = true
    try {
      if (editingId.value) {
        await updateMyCryptoAccount(editingId.value, {
          label,
          cryptoCurrency: currency,
          cryptoNetwork: network,
          cryptoAddress: address
        })
        ElMessage.success('收款账号已更新')
      } else {
        await createMyCryptoAccount({
          label,
          cryptoCurrency: currency,
          cryptoNetwork: network,
          cryptoAddress: address,
          isDefault: accounts.value.length > 0 ? formIsDefault.value : undefined
        })
        ElMessage.success('收款账号已添加')
      }
      await reloadAccounts()
      emit('changed')
      backToList()
    } finally {
      saving.value = false
    }
  }

  onMounted(() => {
    loadData()
  })
</script>

<style scoped>
  .h5-account-head {
    display: flex;
    gap: 10px;
    align-items: center;
    min-width: 0;
  }

  .h5-account-back {
    padding: 0;
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    color: var(--h5-primary-2);
    white-space: nowrap;
    cursor: pointer;
    background: transparent;
    border: 0;
  }

  .h5-account-list-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  .h5-account-card {
    padding: 10px 12px;
    margin-bottom: 10px;
    background: var(--h5-bg-2);
    border: 1px solid var(--h5-border);
    border-radius: 11px;
  }

  .h5-account-card.is-default {
    border-color: rgb(16 185 129 / 42%);
  }

  .h5-account-card__head {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .h5-account-card__name {
    min-width: 0;
    overflow: hidden;
    font-size: 14px;
    font-weight: 700;
    color: #fff;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .h5-account-card__tags {
    display: inline-flex;
    flex-shrink: 0;
    gap: 4px;
    align-items: center;
  }

  .h5-account-card__ops {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: flex-end;
    margin-top: 8px;
  }

  .h5-account-add {
    margin-top: 12px;
  }

  .h5-account-check {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-bottom: 12px;
    font-size: 13px;
    color: var(--h5-text-2);
    cursor: pointer;
  }

  .h5-account-check input {
    width: 16px;
    height: 16px;
    accent-color: var(--h5-primary);
  }

  .h5-addr-box {
    padding: 10px 12px;
    font-family: ui-monospace, sfmono-regular, menlo, monaco, consolas, monospace;
    font-size: 13px;
    line-height: 1.6;
    color: #fff;
    word-break: break-all;
    background: var(--h5-card);
    border: 1px solid var(--h5-border);
    border-radius: 10px;
  }
</style>
