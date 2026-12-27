<template>
  <ArtSearchBar
    ref="searchBarRef"
    v-model="formData"
    :items="formItems"
    :rules="rules"
    @reset="handleReset"
    @search="handleSearch"
  >
  </ArtSearchBar>
</template>

<script setup lang="ts">
  interface Props {
    modelValue: Api.SystemManage.RoleSearchParams
  }
  interface Emits {
    (e: 'update:modelValue', value: Api.SystemManage.RoleSearchParams): void
    (e: 'search', params: Api.SystemManage.RoleSearchParams): void
    (e: 'reset'): void
  }
  const props = defineProps<Props>()
  const emit = defineEmits<Emits>()

  // 表单数据双向绑定
  const searchBarRef = ref()
  const formData = computed({
    get: () => props.modelValue,
    set: (val) => emit('update:modelValue', val)
  })

  // 校验规则
  const rules = {}

  // 表单配置（后端列表接口仅支持 keyword，模糊匹配角色名称/编码）
  const formItems = computed(() => [
    {
      label: '关键词',
      key: 'keyword',
      type: 'input',
      placeholder: '角色名称 / 编码',
      clearable: true
    }
  ])

  // 事件
  function handleReset() {
    emit('reset')
  }

  async function handleSearch(params: Api.SystemManage.RoleSearchParams) {
    await searchBarRef.value.validate()
    emit('search', params)
  }
</script>
