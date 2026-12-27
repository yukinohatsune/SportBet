/**
 * 读者端章节 mock 数据
 *
 * 章节按书籍 ID 确定性生成（同一本书每次生成结果一致），
 * 标题由「意象 × 事件」词组组合后打乱，保证同一本书内不重复；
 * 后端章节接口就绪后，删除本文件并改为 API 请求（保持 Chapter 类型不变）。
 *
 * @module views/bookstore/data/chapters
 */
import type { Book, BookCategory, Chapter } from '../types'
import { createRandom, shuffle } from './random'

/** 章节标题词库（按分类取用，20 × 20 = 400 种组合） */
const CHAPTER_WORDS: Record<BookCategory, { imagery: string[]; action: string[] }> = {
  玄幻: {
    imagery: [
      '苍梧',
      '剑冢',
      '山门',
      '荒原',
      '雷池',
      '天阙',
      '孤城',
      '长夜',
      '雪岭',
      '云海',
      '古碑',
      '残阳',
      '深谷',
      '剑阁',
      '寒潭',
      '断崖',
      '石阶',
      '青灯',
      '旧道',
      '星台'
    ],
    action: [
      '试剑',
      '悟道',
      '夜行',
      '问心',
      '破境',
      '来客',
      '旧约',
      '登临',
      '残卷',
      '风起',
      '听雨',
      '论道',
      '归人',
      '惊变',
      '血战',
      '长歌',
      '独行',
      '问剑',
      '落雪',
      '启程'
    ]
  },
  都市: {
    imagery: [
      '深夜',
      '旧城',
      '长街',
      '巷口',
      '天台',
      '便利店',
      '早班车',
      '雨夜',
      '灯火',
      '站台',
      '老楼',
      '江边',
      '街角',
      '出租屋',
      '咖啡店',
      '信箱',
      '旧照片',
      '公交',
      '广场',
      '窗口'
    ],
    action: [
      '来客',
      '来信',
      '重逢',
      '未眠',
      '打烊',
      '归途',
      '沉默',
      '清晨',
      '有风',
      '加班',
      '散场',
      '初雪',
      '告别',
      '等候',
      '擦肩',
      '晚归',
      '开门',
      '来电',
      '抬头',
      '再见'
    ]
  },
  科幻: {
    imagery: [
      '深空',
      '星图',
      '舰队',
      '空间站',
      '休眠舱',
      '边界',
      '信号',
      '残骸',
      '光年',
      '荒星',
      '舰桥',
      '轨道',
      '数据海',
      '舱门',
      '反应堆',
      '观测站',
      '虫洞',
      '陨石带',
      '母舰',
      '静默区'
    ],
    action: [
      '回响',
      '跃迁',
      '失联',
      '返航',
      '苏醒',
      '冷却',
      '低语',
      '坐标',
      '残响',
      '启程',
      '警报',
      '对接',
      '断电',
      '迫降',
      '破译',
      '追踪',
      '重启',
      '漂流',
      '静默',
      '点火'
    ]
  },
  历史: {
    imagery: [
      '长安',
      '汴京',
      '北境',
      '宫墙',
      '驿道',
      '朝堂',
      '城头',
      '铁匠铺',
      '边关',
      '旧案',
      '朱雀街',
      '江南',
      '书院',
      '宫门',
      '军营',
      '洛阳',
      '驿馆',
      '长街',
      '河堤',
      '塞外'
    ],
    action: [
      '夜雪',
      '烽烟',
      '来客',
      '家书',
      '论策',
      '归乡',
      '风起',
      '旧梦',
      '虎符',
      '山河',
      '春秋',
      '惊蛰',
      '行军',
      '雨落',
      '辞行',
      '封刀',
      '立冬',
      '望月',
      '传令',
      '开城'
    ]
  },
  悬疑: {
    imagery: [
      '大雾',
      '祠堂',
      '午夜',
      '暗室',
      '旧钟',
      '档案',
      '镜中',
      '电梯',
      '雨夜',
      '证物',
      '阁楼',
      '走廊',
      '地下库',
      '旧宅',
      '电话亭',
      '长巷',
      '病房',
      '后山',
      '天台',
      '房间'
    ],
    action: [
      '灯影',
      '敲门',
      '失踪',
      '低语',
      '回声',
      '裂痕',
      '无人',
      '尽头',
      '归档',
      '现身',
      '缺席',
      '疑点',
      '对视',
      '反转',
      '沉默',
      '追踪',
      '停电',
      '醒来',
      '目击',
      '倒影'
    ]
  },
  言情: {
    imagery: [
      '春日',
      '南风',
      '星光',
      '旧课本',
      '汽水',
      '操场',
      '月光',
      '雨停',
      '归途',
      '来日',
      '教室',
      '天台',
      '便利店',
      '街灯',
      '晚风',
      '校门',
      '唱片店',
      '海边',
      '车站',
      '窗前'
    ],
    action: [
      '初见',
      '心动',
      '告白',
      '并肩',
      '重逢',
      '等你',
      '有风',
      '未晚',
      '悄悄',
      '方长',
      '擦肩',
      '回信',
      '心事',
      '晴日',
      '小满',
      '夏夜',
      '微光',
      '约定',
      '同行',
      '安好'
    ]
  }
}

const pad = (value: number): string => String(value).padStart(2, '0')

/** 格式化为 YYYY-MM-DD（避免 toISOString 时区偏移） */
function formatDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * 获取书籍章节列表（mock）
 *
 * 章节数按总字数估算（约 2600 字/章，限制在 24 ~ 400 章），
 * 最后一章更新日期与书籍 updatedAt 保持一致。
 */
export function getBookChapters(book: Book): Chapter[] {
  const total = Math.max(24, Math.min(400, Math.round(book.wordCount / 2600)))
  const random = createRandom(book.id * 97 + 13)
  const { imagery, action } = CHAPTER_WORDS[book.category]

  // 生成「意象 + 事件」组合并打乱，同一本书内章节标题不重复
  const combos: string[] = []
  for (const first of imagery) {
    for (const second of action) combos.push(first + second)
  }
  const titles = shuffle(combos, random)

  const lastDate = new Date(`${book.updatedAt}T00:00:00`)
  const chapters: Chapter[] = []
  for (let index = 1; index <= total; index++) {
    const date = new Date(lastDate)
    date.setDate(date.getDate() - (total - index))
    chapters.push({
      id: book.id * 10000 + index,
      index,
      title: titles[index - 1],
      wordCount: 2200 + Math.floor(random() * 1600),
      updatedAt: formatDate(date)
    })
  }
  return chapters
}
