<!-- 读者端 - 观看历史（登录后可见） -->
<template>
  <div class="reader-history">
    <header class="page-head">
      <div>
        <h1 class="page-head__title">观看历史</h1>
        <p class="page-head__desc">共 {{ historyItems.length }} 条阅读记录</p>
      </div>
      <ElButton text type="danger" :disabled="!historyItems.length" @click="clearAll">
        清空历史
      </ElButton>
    </header>

    <ul v-if="historyItems.length" class="history-list">
      <li v-for="item in historyItems" :key="item.book.id" class="history-item">
        <BookCover
          :book="item.book"
          size="sm"
          class="history-item__cover"
          @click="openBook(item.book)"
        />

        <div class="history-item__main">
          <div class="history-item__top">
            <h3 class="history-item__title is-link" @click="openBook(item.book)">
              {{ item.book.title }}
            </h3>
            <span class="history-item__time">{{ item.readAt }}</span>
          </div>
          <p class="history-item__meta">
            {{ item.book.author }} · {{ item.book.category }} · {{ item.lastChapter }}
          </p>
          <div class="history-item__progress">
            <div class="history-item__bar">
              <span :style="{ width: `${item.progress}%` }"></span>
            </div>
            <span class="history-item__percent">已读 {{ item.progress }}%</span>
          </div>
        </div>

        <div class="history-item__actions">
          <ElButton size="small" type="primary" plain @click="continueRead(item)">
            继续阅读
          </ElButton>
          <ElButton size="small" text @click="remove(item)">移除</ElButton>
        </div>
      </li>
    </ul>

    <ReaderEmpty
      v-else
      icon="ri:time-line"
      title="还没有阅读记录"
      desc="去书库找一本喜欢的书，开始你的阅读之旅"
    >
      <ElButton type="primary" @click="goLibrary">去书库逛逛</ElButton>
    </ReaderEmpty>
  </div>
</template>

<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import BookCover from '../components/BookCover.vue'
  import ReaderEmpty from '../components/ReaderEmpty.vue'
  import { MOCK_HISTORY } from '../data/reading'
  import { READER_HOME_PATH } from '@/utils/sys/role'
  import type { Book, HistoryItem } from '../types'

  defineOptions({ name: 'BookstoreHistory' })

  const router = useRouter()

  // TODO: 接入后端阅读历史接口后，改为请求加载
  const historyItems = ref<HistoryItem[]>(MOCK_HISTORY)

  const goLibrary = () => {
    router.push(`${READER_HOME_PATH}/library`)
  }

  /** 打开书籍详情页 */
  const openBook = (book: Book) => {
    router.push(`${READER_HOME_PATH}/book/${book.id}`)
  }

  /** 继续阅读：解析「第 N 章」直接进入阅读器对应章节 */
  const continueRead = (item: HistoryItem) => {
    const matched = item.lastChapter.match(/第\s*(\d+)\s*章/)
    const index = matched ? Number(matched[1]) : 1
    router.push(`${READER_HOME_PATH}/read/${item.book.id}/${index}`)
  }

  const remove = (item: HistoryItem) => {
    // TODO: 接入后端后调用删除历史接口
    historyItems.value = historyItems.value.filter((row) => row.book.id !== item.book.id)
    ElMessage.success('已移除该条记录')
  }

  const clearAll = async () => {
    const confirmed = await ElMessageBox.confirm('确定清空全部阅读历史吗？', '清空历史', {
      confirmButtonText: '清空',
      cancelButtonText: '取消',
      type: 'warning'
    })
      .then(() => true)
      .catch(() => false)
    if (!confirmed) return

    historyItems.value = []
    ElMessage.success('阅读历史已清空')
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

  .history-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 24px;
  }

  .history-item {
    display: flex;
    gap: 16px;
    align-items: center;
    padding: 16px 20px;
    background: var(--default-box-color);
    border: 1px solid var(--art-gray-300);
    border-radius: 14px;
    transition: border-color 0.2s;

    &:hover {
      border-color: var(--el-color-primary-light-5);
    }

    &__cover {
      flex-shrink: 0;
      cursor: pointer;
    }

    &__main {
      flex: 1;
      min-width: 0;
    }

    &__top {
      display: flex;
      gap: 12px;
      align-items: baseline;
      justify-content: space-between;
    }

    &__title {
      overflow: hidden;
      font-size: 15px;
      font-weight: 600;
      color: var(--art-gray-900);
      text-overflow: ellipsis;
      white-space: nowrap;

      &.is-link {
        cursor: pointer;
        transition: color 0.2s;

        &:hover {
          color: var(--el-color-primary);
        }
      }
    }

    &__time {
      flex-shrink: 0;
      font-size: 12px;
      color: var(--art-gray-500);
    }

    &__meta {
      margin-top: 6px;
      overflow: hidden;
      font-size: 12px;
      color: var(--art-gray-500);
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &__progress {
      display: flex;
      gap: 10px;
      align-items: center;
      margin-top: 12px;
    }

    &__bar {
      flex: 1;
      max-width: 340px;
      height: 5px;
      overflow: hidden;
      background: var(--art-gray-200);
      border-radius: 999px;

      span {
        display: block;
        height: 100%;
        background: linear-gradient(
          90deg,
          var(--el-color-primary-light-5),
          var(--el-color-primary)
        );
        border-radius: inherit;
      }
    }

    &__percent {
      font-size: 11px;
      color: var(--art-gray-500);
    }

    &__actions {
      display: flex;
      gap: 6px;
      align-items: center;
    }

    @media (width <= 760px) {
      flex-wrap: wrap;

      &__main {
        flex: 1 1 calc(100% - 80px);
      }

      &__actions {
        width: 100%;
        justify-content: flex-end;
      }
    }
  }
</style>
