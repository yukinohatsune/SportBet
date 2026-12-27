<!-- 读者端 - 我的书架（登录后可见） -->
<template>
  <div class="reader-shelf">
    <header class="page-head">
      <div>
        <h1 class="page-head__title">我的书架</h1>
        <p class="page-head__desc">共收藏 {{ shelfBooks.length }} 本，随时继续阅读</p>
      </div>
      <ElButton text @click="goLibrary">
        <ArtSvgIcon icon="ri:book-2-line" class="mr-1" />
        去书库逛逛
      </ElButton>
    </header>

    <div v-if="shelfBooks.length" class="shelf-grid">
      <BookCard
        v-for="book in shelfBooks"
        :key="book.id"
        :book="book"
        removable
        @click="openBook"
        @remove="removeBook"
      />
    </div>

    <ReaderEmpty
      v-else
      icon="ri:bookmark-3-line"
      title="书架还是空的"
      desc="去书库挑选几本喜欢的书加入书架吧"
    >
      <ElButton type="primary" @click="goLibrary">去书库逛逛</ElButton>
    </ReaderEmpty>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import BookCard from '../components/BookCard.vue'
  import ReaderEmpty from '../components/ReaderEmpty.vue'
  import { useReaderShelf } from '../composables/useReaderShelf'
  import { READER_HOME_PATH } from '@/utils/sys/role'
  import type { Book } from '../types'

  defineOptions({ name: 'BookstoreShelf' })

  const router = useRouter()

  // 详情页「加入书架」与书架页共用同一份 mock 数据（localStorage 持久化）
  const { shelfBooks, removeBook: removeFromShelf } = useReaderShelf()

  const goLibrary = () => {
    router.push(`${READER_HOME_PATH}/library`)
  }

  /** 打开书籍详情页 */
  const openBook = (book: Book) => {
    router.push(`${READER_HOME_PATH}/book/${book.id}`)
  }

  const removeBook = async (book: Book) => {
    const confirmed = await ElMessageBox.confirm(
      `确定将《${book.title}》移出书架吗？`,
      '移出书架',
      {
        confirmButtonText: '移除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
      .then(() => true)
      .catch(() => false)
    if (!confirmed) return

    // TODO: 接入后端后调用移除接口
    removeFromShelf(book.id)
    ElMessage.success('已移出书架')
  }
</script>

<style lang="scss" scoped>
  .page-head {
    display: flex;
    gap: 16px;
    align-items: flex-end;
    justify-content: space-between;

    &__title {
      font-size: 26px;
      font-weight: 700;
      color: var(--art-gray-900);
    }

    &__desc {
      margin-top: 6px;
      font-size: 13px;
      color: var(--art-gray-500);
    }
  }

  .shelf-grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 24px 18px;
    margin-top: 26px;

    @media (width <= 1100px) {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    @media (width <= 900px) {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    @media (width <= 640px) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
