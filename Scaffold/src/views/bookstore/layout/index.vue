<!-- 读者端 - 公共布局（顶部导航 + 内容区 + 页脚） -->
<template>
  <div class="reader-layout">
    <header class="reader-header">
      <div class="reader-container reader-header__inner">
        <RouterLink class="reader-brand" :to="HOME_PATH">
          <ArtLogo size="32" />
          <span class="reader-brand__name">{{ systemName }}</span>
        </RouterLink>

        <nav class="reader-nav">
          <RouterLink
            v-for="item in navList"
            :key="item.path"
            :to="item.path"
            class="reader-nav__item"
            :class="{ 'is-active': isNavActive(item.path) }"
          >
            {{ $t(item.label) }}
          </RouterLink>
        </nav>

        <div class="reader-search">
          <ElInput
            v-model.trim="searchKeyword"
            class="reader-search-input reader-search__input"
            placeholder="搜索书名 / 作者 / 标签"
            clearable
            @keyup.enter="goSearch"
            @clear="goSearch"
          >
            <template #prefix>
              <ArtSvgIcon icon="ri:search-line" />
            </template>
          </ElInput>
        </div>

        <div class="reader-actions">
          <!-- 小屏：搜索收进图标 -->
          <ArtIconButton icon="ri:search-line" class="reader-search-toggle" @click="toggleSearch" />

          <template v-if="isLogin">
            <nav class="reader-quick">
              <RouterLink
                v-for="item in quickNavList"
                :key="item.path"
                :to="item.path"
                class="reader-nav__item"
                :class="{ 'is-active': isNavActive(item.path) }"
              >
                {{ $t(item.label) }}
              </RouterLink>
            </nav>

            <span class="reader-actions__divider"></span>
          </template>

          <ArtIconButton icon="ri:settings-line" class="reader-settings" @click="openSetting" />

          <!-- 黑夜 / 白天切换（与后台顶栏一致） -->
          <ArtIconButton
            :icon="isDark ? 'ri:sun-fill' : 'ri:moon-line'"
            class="reader-theme-toggle"
            @click="toggleTheme"
          />

          <ReaderUserMenu v-if="isLogin" />
          <template v-else>
            <ElButton text size="small" @click="toLogin">登录</ElButton>
            <ElButton type="primary" size="small" round @click="toRegister">注册</ElButton>
          </template>
        </div>
      </div>

      <!-- 小屏：点击搜索图标后在顶栏下方展开的搜索框 -->
      <div v-if="searchOpen" class="reader-mobile-search">
        <div class="reader-container">
          <ElInput
            ref="mobileSearchRef"
            v-model.trim="searchKeyword"
            class="reader-search-input"
            placeholder="搜索书名 / 作者 / 标签"
            clearable
            @keyup.enter="goSearch"
            @keyup.esc="closeSearch"
            @clear="goSearch"
          >
            <template #prefix>
              <ArtSvgIcon icon="ri:search-line" />
            </template>
          </ElInput>
        </div>
      </div>
    </header>

    <main class="reader-main">
      <div class="reader-container">
        <RouterView />
      </div>
    </main>

    <footer class="reader-footer">
      <div class="reader-container"> © {{ year }} {{ systemName }} 书城 · 阅读让生活更美好 </div>
    </footer>

    <!-- 与后台共用的设置面板（读者端仅保留系统主题色） -->
    <ArtSettingsPanel scope="reader" />
  </div>
</template>

<script setup lang="ts">
  import AppConfig from '@/config'
  import ReaderUserMenu from '../components/ReaderUserMenu.vue'
  import { useUserStore } from '@/store/modules/user'
  import { useSettingStore } from '@/store/modules/setting'
  import { useTheme } from '@/hooks/core/useTheme'
  import { SystemThemeEnum } from '@/enums/appEnum'
  import { themeAnimation } from '@/utils/ui/animation'
  import { READER_HOME_PATH } from '@/utils/sys/role'
  import { mittBus } from '@/utils/sys'

  defineOptions({ name: 'ReaderLayout' })

  const HOME_PATH = `${READER_HOME_PATH}/home`
  const systemName = AppConfig.systemInfo.name
  const year = new Date().getFullYear()

  const router = useRouter()
  const route = useRoute()
  const userStore = useUserStore()
  const { isLogin } = storeToRefs(userStore)

  const settingStore = useSettingStore()
  const { isDark } = storeToRefs(settingStore)
  const { switchThemeStyles } = useTheme()

  /**
   * 读者端首次进入默认黑夜样式，之后以用户手动切换结果为准
   * （主题配置与后台共用同一份 store，切换后两边同步）
   */
  const READER_THEME_FLAG = 'reader-theme-initialized'
  if (!localStorage.getItem(READER_THEME_FLAG)) {
    localStorage.setItem(READER_THEME_FLAG, '1')
    if (!isDark.value) {
      switchThemeStyles(SystemThemeEnum.DARK)
    }
  }

  /** 黑夜 / 白天切换（与后台顶栏一致，带扩散动画） */
  const toggleTheme = (e: MouseEvent): void => {
    localStorage.setItem(READER_THEME_FLAG, '1')
    themeAnimation(e)
  }

  /** 读者端主导航（label 为 i18n key） */
  const navList = [
    { label: 'menus.bookstore.home', path: HOME_PATH },
    { label: 'menus.bookstore.library', path: `${READER_HOME_PATH}/library` }
  ]

  /** 右侧快捷入口（头像左侧） */
  const quickNavList = [
    { label: 'menus.bookstore.shelf', path: `${READER_HOME_PATH}/shelf` },
    { label: 'menus.bookstore.history', path: `${READER_HOME_PATH}/history` }
  ]

  /** 详情页（/bookstore/book/:id）归入「书库」高亮 */
  const isNavActive = (path: string): boolean => {
    if (path === `${READER_HOME_PATH}/library`) {
      return route.path === path || route.path.startsWith(`${READER_HOME_PATH}/book/`)
    }
    return route.path === path
  }

  const toLogin = () => {
    router.push({ name: 'H5Login' })
  }

  const toRegister = () => {
    router.push({ name: 'H5Register' })
  }

  /** 顶部搜索：回车后到书库按关键词检索（跨分类） */
  const searchKeyword = ref('')

  /** 小屏搜索：折叠为图标，点击后在顶栏下方展开 */
  const searchOpen = ref(false)
  const mobileSearchRef = ref<{ focus: () => void } | null>(null)

  const toggleSearch = async (): Promise<void> => {
    searchOpen.value = !searchOpen.value
    if (searchOpen.value) {
      await nextTick()
      mobileSearchRef.value?.focus()
    }
  }

  const closeSearch = (): void => {
    searchOpen.value = false
  }

  const goSearch = () => {
    const keyword = searchKeyword.value.trim()
    searchOpen.value = false
    router.push({
      path: `${READER_HOME_PATH}/library`,
      query: keyword ? { keyword } : undefined
    })
  }

  // 从其他入口（如首页搜索、清空搜索）进入书库时，顶栏搜索框与 URL 关键词保持同步
  watch(
    () => route.query.keyword,
    (value) => {
      searchKeyword.value = typeof value === 'string' ? value : ''
    }
  )

  // 路由变化时收起小屏搜索面板
  watch(
    () => route.fullPath,
    () => {
      searchOpen.value = false
    }
  )

  /** 打开与后台共用的设置面板（读者端仅保留系统主题色） */
  const openSetting = (): void => {
    mittBus.emit('openSetting')
  }
</script>

<style lang="scss" scoped>
  .reader-layout {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    color: var(--art-gray-800);
    background: var(--default-bg-color);
  }

  .reader-container {
    width: 100%;
    max-width: 1200px;
    padding: 0 24px;
    margin: 0 auto;

    @media (width <= 640px) {
      padding: 0 16px;
    }
  }

  .reader-header {
    position: sticky;
    top: 0;
    z-index: 20;
    background: color-mix(in srgb, var(--default-box-color) 92%, transparent);
    border-bottom: 1px solid var(--art-gray-300);
    backdrop-filter: blur(8px);
    transition:
      background-color 0.2s,
      border-color 0.2s;

    &__inner {
      display: flex;
      gap: 32px;
      align-items: center;
      height: 64px;

      @media (width <= 900px) {
        gap: 14px;
      }
    }
  }

  .reader-brand {
    display: flex;
    gap: 10px;
    align-items: center;
    color: var(--art-gray-900);
    text-decoration: none;
    transition: color 0.2s;

    &__name {
      font-size: 17px;
      font-weight: 600;
      white-space: nowrap;

      @media (width <= 640px) {
        display: none;
      }
    }
  }

  .reader-nav {
    display: flex;
    flex-shrink: 0;
    gap: 26px;
    align-items: center;
    overflow-x: auto;
    scrollbar-width: none;

    @media (width <= 640px) {
      gap: 16px;
    }

    &::-webkit-scrollbar {
      display: none;
    }

    &__item {
      font-size: 14px;
      color: var(--art-gray-600);
      white-space: nowrap;
      text-decoration: none;
      transition: color 0.2s;

      &:hover {
        color: var(--el-color-primary);
      }

      &.is-active {
        font-weight: 600;
        color: var(--el-color-primary);
      }
    }
  }

  .reader-search {
    display: flex;
    flex: 1;
    justify-content: center;
    min-width: 0;

    @media (width <= 768px) {
      display: none;
    }

    &__input {
      max-width: 300px;
    }
  }

  // 桌面顶栏与小屏展开面板共用的搜索框样式
  .reader-search-input {
    width: 100%;

    :deep(.el-input__wrapper) {
      height: 36px;
      padding: 0 12px;
      background: transparent;
      border-radius: 8px;
      box-shadow: 0 0 0 1px var(--art-gray-300) inset;
      transition: box-shadow 0.2s;

      &.is-focus {
        box-shadow: 0 0 0 1px var(--el-color-primary) inset;
      }
    }

    :deep(.el-input__prefix) {
      color: var(--art-gray-500);
    }
  }

  // 小屏：搜索图标
  .reader-search-toggle {
    display: none;

    @media (width <= 768px) {
      display: inline-flex;
    }
  }

  // 小屏：展开在顶栏下方的搜索框
  .reader-mobile-search {
    display: none;
    padding-bottom: 12px;

    @media (width <= 768px) {
      display: block;
    }
  }

  .reader-actions {
    display: flex;
    gap: 8px;
    align-items: center;
    margin-left: auto;
    flex-shrink: 0;

    @media (width <= 640px) {
      gap: 2px;
    }

    &__divider {
      width: 1px;
      height: 16px;
      margin: 0 4px;
      background: var(--art-gray-300);
    }
  }

  .reader-quick {
    display: flex;
    gap: 18px;
    align-items: center;

    @media (width <= 640px) {
      gap: 12px;
    }
  }

  .reader-settings:hover :deep(.art-svg-icon) {
    animation: reader-rotate180 0.5s;
  }

  // 超小屏：压缩图标与间距，保证书架/历史、搜索、齿轮、黑白切换、头像同时放下
  @media (width <= 480px) {
    .reader-header__inner {
      gap: 6px;
    }

    .reader-nav {
      gap: 12px;
      flex-shrink: 1;
    }

    .reader-actions {
      gap: 0;

      &__divider {
        display: none;
      }
    }

    .reader-search-toggle,
    .reader-settings,
    .reader-theme-toggle {
      width: 30px;
      height: 30px;
      font-size: 18px;
    }

    :deep(img.size-8\.5) {
      width: 30px;
      height: 30px;
    }
  }

  @keyframes reader-rotate180 {
    0% {
      transform: rotate(0);
    }

    100% {
      transform: rotate(180deg);
    }
  }

  .reader-main {
    flex: 1;
    padding: 28px 0 56px;
  }

  .reader-footer {
    padding: 20px 0;
    font-size: 12px;
    color: var(--art-gray-500);
    text-align: center;
    border-top: 1px solid var(--art-gray-300);
  }
</style>
