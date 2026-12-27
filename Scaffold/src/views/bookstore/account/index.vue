<!-- 读者端 - 个人中心（复用后台个人中心页面，保证样式与后台一致） -->
<template>
  <UserCenter />
</template>

<script setup lang="ts">
  import UserCenter from '@/views/system/user-center/index.vue'

  defineOptions({ name: 'BookstoreAccount' })
</script>
