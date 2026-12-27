/**
 * 读者端书籍 mock 数据
 *
 * TODO: 后端书籍接口就绪后，删除本文件并改为 API 请求（保持 Book 类型不变）。
 *
 * @module views/bookstore/data/books
 */
import type { Book, BookCategory } from '../types'

/** 书籍列表（mock，6 分类 × 4 本） */
export const MOCK_BOOKS: Book[] = [
  // ===== 玄幻 =====
  {
    id: 1,
    title: '剑起苍梧',
    author: '青灯煮酒',
    category: '玄幻',
    tags: ['东方玄幻', '热血', '剑修'],
    intro: '少年自苍梧山下执剑而起，一剑破万法，踏碎九重天阙。',
    status: 'serial',
    wordCount: 2684000,
    popularity: 982000,
    rating: 9.4,
    updatedAt: '2026-12-01'
  },
  {
    id: 2,
    title: '万古灵台',
    author: '北冥有鱼',
    category: '玄幻',
    tags: ['宗门', '天骄', '升级流'],
    intro: '灵台九重，一步一劫。废柴少年逆天改命，重铸万古灵台。',
    status: 'serial',
    wordCount: 3120000,
    popularity: 876000,
    rating: 9.1,
    updatedAt: '2026-11-30'
  },
  {
    id: 3,
    title: '荒天纪',
    author: '石中火',
    category: '玄幻',
    tags: ['洪荒', '成长', '热血'],
    intro: '荒古大地，万族林立，一名边城少年在血与火中书写自己的纪元。',
    status: 'finished',
    wordCount: 1960000,
    popularity: 654000,
    rating: 8.9,
    updatedAt: '2026-10-18'
  },
  {
    id: 4,
    title: '太初问道',
    author: '云中鹤',
    category: '玄幻',
    tags: ['仙侠', '求道', '群像'],
    intro: '大道三千，谁能走到尽头？一名小道士携一卷残经，问遍山河。',
    status: 'serial',
    wordCount: 2430000,
    popularity: 512000,
    rating: 8.7,
    updatedAt: '2026-11-29'
  },

  // ===== 都市 =====
  {
    id: 5,
    title: '深夜便利店',
    author: '南巷',
    category: '都市',
    tags: ['治愈', '群像', '生活'],
    intro: '凌晨两点的便利店，收留着这座城市每一个睡不着的人。',
    status: 'serial',
    wordCount: 860000,
    popularity: 731000,
    rating: 9.2,
    updatedAt: '2026-12-01'
  },
  {
    id: 6,
    title: '城市边缘',
    author: '白夜行',
    category: '都市',
    tags: ['现实', '悬疑', '犯罪'],
    intro: '一桩旧案，两段人生，在城市被遗忘的边缘重新交汇。',
    status: 'finished',
    wordCount: 1240000,
    popularity: 468000,
    rating: 8.8,
    updatedAt: '2026-09-30'
  },
  {
    id: 7,
    title: '重启人生计划',
    author: '一只咸鱼',
    category: '都市',
    tags: ['重生', '逆袭', '商战'],
    intro: '回到二十岁那年夏天，他决定把失去的一切，一样一样拿回来。',
    status: 'serial',
    wordCount: 1780000,
    popularity: 693000,
    rating: 9.0,
    updatedAt: '2026-11-28'
  },
  {
    id: 8,
    title: '逆流而上',
    author: '江海',
    category: '都市',
    tags: ['职场', '成长', '励志'],
    intro: '从流水线到董事会，他把每一次低谷都踩成了向上的台阶。',
    status: 'serial',
    wordCount: 950000,
    popularity: 386000,
    rating: 8.6,
    updatedAt: '2026-11-27'
  },

  // ===== 科幻 =====
  {
    id: 9,
    title: '星海拾荒者',
    author: '观星者',
    category: '科幻',
    tags: ['星际', '冒险', '机甲'],
    intro: '在废弃星域捡垃圾的年轻人，捡到了一块足以改写星图的芯片。',
    status: 'serial',
    wordCount: 2050000,
    popularity: 812000,
    rating: 9.3,
    updatedAt: '2026-12-01'
  },
  {
    id: 10,
    title: '第七舰队',
    author: '深空',
    category: '科幻',
    tags: ['太空歌剧', '战争', '群像'],
    intro: '人类文明最后的舰队，驶向一片从未被照亮的深空。',
    status: 'serial',
    wordCount: 1460000,
    popularity: 574000,
    rating: 8.9,
    updatedAt: '2026-11-26'
  },
  {
    id: 11,
    title: '意识边界',
    author: '零号',
    category: '科幻',
    tags: ['赛博朋克', '悬疑', 'AI'],
    intro: '当记忆可以被上传，谁能证明此刻的"我"还是我？',
    status: 'finished',
    wordCount: 720000,
    popularity: 449000,
    rating: 9.1,
    updatedAt: '2026-08-15'
  },
  {
    id: 12,
    title: '光年之外的信号',
    author: '星尘',
    category: '科幻',
    tags: ['硬科幻', '探索', '宇宙'],
    intro: '来自四点三光年外的一段重复信号，让整个人类屏住了呼吸。',
    status: 'serial',
    wordCount: 1180000,
    popularity: 362000,
    rating: 8.5,
    updatedAt: '2026-11-25'
  },

  // ===== 历史 =====
  {
    id: 13,
    title: '长安夜行',
    author: '洛水',
    category: '历史',
    tags: ['唐朝', '权谋', '探案'],
    intro: '长安城万家灯火之下，暗流涌动，一桩悬案牵出朝堂风云。',
    status: 'serial',
    wordCount: 1650000,
    popularity: 703000,
    rating: 9.2,
    updatedAt: '2026-11-30'
  },
  {
    id: 14,
    title: '大明匠人',
    author: '木鱼',
    category: '历史',
    tags: ['明朝', '种田', '工匠'],
    intro: '一个现代木匠魂归大明，用一双手造出属于工匠的盛世。',
    status: 'serial',
    wordCount: 2280000,
    popularity: 621000,
    rating: 8.9,
    updatedAt: '2026-11-28'
  },
  {
    id: 15,
    title: '北境烽火',
    author: '关山月',
    category: '历史',
    tags: ['战争', '家国', '铁血'],
    intro: '北境烽烟起，少年披甲去。这一去，便是山河万里。',
    status: 'finished',
    wordCount: 1320000,
    popularity: 487000,
    rating: 8.7,
    updatedAt: '2026-07-20'
  },
  {
    id: 16,
    title: '汴京风华',
    author: '苏小楼',
    category: '历史',
    tags: ['宋朝', '市井', '生活'],
    intro: '汴京城的烟火气里，藏着一个时代的繁华与叹息。',
    status: 'serial',
    wordCount: 980000,
    popularity: 415000,
    rating: 8.8,
    updatedAt: '2026-11-24'
  },

  // ===== 悬疑 =====
  {
    id: 17,
    title: '雾隐镇',
    author: '黑猫',
    category: '悬疑',
    tags: ['民俗', '推理', '惊悚'],
    intro: '大雾封镇的第七天，镇口多了一座谁也没见过的祠堂。',
    status: 'serial',
    wordCount: 890000,
    popularity: 758000,
    rating: 9.4,
    updatedAt: '2026-12-01'
  },
  {
    id: 18,
    title: '第十三层',
    author: '夜航',
    category: '悬疑',
    tags: ['密室', '心理', '反转'],
    intro: '电梯只有十二层，可每个午夜，都会有人在第十三层醒来。',
    status: 'finished',
    wordCount: 1120000,
    popularity: 536000,
    rating: 8.9,
    updatedAt: '2026-10-02'
  },
  {
    id: 19,
    title: '无声证词',
    author: '白纸',
    category: '悬疑',
    tags: ['刑侦', '法医', '硬核'],
    intro: '死者不会说话，但每一道伤痕都会留下证词。',
    status: 'serial',
    wordCount: 760000,
    popularity: 492000,
    rating: 9.0,
    updatedAt: '2026-11-29'
  },
  {
    id: 20,
    title: '午夜档案馆',
    author: '旧钟',
    category: '悬疑',
    tags: ['怪谈', '档案', '单元剧'],
    intro: '档案馆最深处的那扇门，只在午夜为"特殊访客"打开。',
    status: 'serial',
    wordCount: 640000,
    popularity: 371000,
    rating: 8.6,
    updatedAt: '2026-11-23'
  },

  // ===== 言情 =====
  {
    id: 21,
    title: '春日迟迟',
    author: '温言',
    category: '言情',
    tags: ['校园', '治愈', '双向奔赴'],
    intro: '那年春天来得很慢，好在最后，还是等到了你。',
    status: 'finished',
    wordCount: 680000,
    popularity: 812000,
    rating: 9.3,
    updatedAt: '2026-06-30'
  },
  {
    id: 22,
    title: '星光与你',
    author: '薄荷糖',
    category: '言情',
    tags: ['娱乐圈', '甜宠', '成长'],
    intro: '她追着星光站上舞台，却在聚光灯下撞见了他的目光。',
    status: 'serial',
    wordCount: 540000,
    popularity: 664000,
    rating: 9.1,
    updatedAt: '2026-11-30'
  },
  {
    id: 23,
    title: '南风知我意',
    author: '乔木',
    category: '言情',
    tags: ['都市', '久别重逢', '细腻'],
    intro: '南风再起时，她终于读懂了他藏在岁月里的心意。',
    status: 'finished',
    wordCount: 720000,
    popularity: 583000,
    rating: 8.9,
    updatedAt: '2026-09-12'
  },
  {
    id: 24,
    title: '时光里的告白',
    author: '小满',
    category: '言情',
    tags: ['青春', '暗恋', '校园'],
    intro: '那句迟到了十年的告白，被时光妥帖地收藏在旧课本里。',
    status: 'serial',
    wordCount: 460000,
    popularity: 452000,
    rating: 8.7,
    updatedAt: '2026-11-27'
  }
]

/**
 * 获取某分类的人气 TOP 书籍（首页推荐用）
 */
export function getCategoryTop(category: BookCategory, limit = 4): Book[] {
  return MOCK_BOOKS.filter((book) => book.category === category)
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, limit)
}

/**
 * 按标题模糊搜索书籍（预留）
 */
export function searchBooks(keyword: string): Book[] {
  const kw = keyword.trim().toLowerCase()
  if (!kw) return MOCK_BOOKS
  return MOCK_BOOKS.filter((book) =>
    [book.title, book.author, ...book.tags].some((text) => text.toLowerCase().includes(kw))
  )
}
