-- ============================================================
-- SportBet 业务表结构（对应《需求文档》v1.6 / 《数据源文档》v1.0）
-- 数据库：MySQL 8.x / InnoDB / utf8mb4
-- 当前迭代先只做电竞（PandaScore）；本期仅提供英雄联盟 / 王者荣耀 / CS2 / DOTA2 / 无畏契约五种电竞项目盘口，FOOTBALL_DATA / BALLDONTLIE 映射为后续版本预留
--
-- 约定：
--   1. 主键统一 BIGINT，由应用层雪花算法生成（MyBatis-Plus ASSIGN_ID），不使用自增
--   2. 金额统一用 BIGINT 存「分」；比例统一用 INT 存「万分比」（500 = 5%）
--   3. 时间统一 DATETIME(3)，服务器时区 Asia/Shanghai
--   4. 状态 / 类型字段使用可读字符串编码，取值见字段注释
--   5. 不使用物理外键，关联一致性由索引 + 事务 + 业务条件更新保证
--   6. 沿用已有 sys_user / sys_role / sys_user_role，本脚本不修改它们
--      （用户封禁沿用 sys_user.status：0 禁用，同时拦截下注 / 提现 / 兑换并即时下线）
-- ============================================================

SET NAMES utf8mb4;

-- ========== 钱包账户 ==========
CREATE TABLE IF NOT EXISTS `sb_wallet` (
  `id`                   BIGINT      NOT NULL COMMENT '雪花ID主键',
  `user_id`              BIGINT      NOT NULL COMMENT '用户ID（sys_user.id）',
  `available_balance`    BIGINT      NOT NULL DEFAULT 0 COMMENT '可用余额（分）',
  `frozen_balance`       BIGINT      NOT NULL DEFAULT 0 COMMENT '冻结余额（分，提现审核/打款期间锁定）',
  `pending_wager_amount` BIGINT      NOT NULL DEFAULT 0 COMMENT '待打码金额（分）：卡密充值 +面额；已结算注单按抽水前下注额 1:1 抵扣，最低为 0',
  `last_card_redeem_at`  DATETIME(3) DEFAULT NULL COMMENT '最近一次卡密兑换成功时间（提现 24h 冷却判定）',
  `created_at`           DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at`           DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户钱包账户';

-- ========== 用户虚拟货币收款账号 ==========
-- 每用户可保存多个（上限 5 个，有账号时恰有一个默认账号）；在个人中心维护，提现时选择其中一个并快照到 sb_withdrawal。
CREATE TABLE IF NOT EXISTS `sb_user_crypto_account` (
  `id`               BIGINT       NOT NULL COMMENT '雪花ID主键',
  `user_id`          BIGINT       NOT NULL COMMENT '用户ID（sys_user.id）',
  `label`            VARCHAR(50)  DEFAULT NULL COMMENT '备注名（选填，如 主力钱包 / 交易所）',
  `crypto_currency`  VARCHAR(16)  NOT NULL COMMENT '虚拟货币收款币种（低成本币种，如 USDT）',
  `crypto_network`   VARCHAR(32)  NOT NULL COMMENT '虚拟货币收款网络 / 链（仅限低成本网络，如 TRC20；V1 白名单默认仅 USDT-TRC20）',
  `crypto_address`   VARCHAR(128) NOT NULL COMMENT '虚拟货币收款地址 / 账号',
  `is_default`       TINYINT      NOT NULL DEFAULT 0 COMMENT '是否默认收款账号：0 否 1 是（首个账号自动默认；删除默认账号时自动把剩余最早的账号设为默认）',
  `created_at`       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at`       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_address` (`user_id`, `crypto_currency`, `crypto_network`, `crypto_address`),
  KEY `idx_user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户虚拟货币收款账号（个人中心维护，每用户最多 5 个；提现时选择并快照到提现单）';

-- ========== 资金流水 ==========
CREATE TABLE IF NOT EXISTS `sb_wallet_transaction` (
  `id`              BIGINT       NOT NULL COMMENT '雪花ID主键',
  `user_id`         BIGINT       NOT NULL COMMENT '用户ID',
  `type`            VARCHAR(32)  NOT NULL COMMENT '流水类型：CARD_RECHARGE 卡密充值 / BET_PLACE 下注 / VOID_REFUND 流局退款 / PAYOUT 派奖 / WITHDRAW_FREEZE 提现冻结 / WITHDRAW_UNFREEZE 提现解冻 / WITHDRAW_FEE 提现手续费 / WITHDRAW_PAY 提现打款 / ADJUST 人工调账',
  `change_amount`   BIGINT       NOT NULL DEFAULT 0 COMMENT '可用余额变动（分，正增负减；提现手续费 / 提现打款时为 0）',
  `frozen_change`   BIGINT       NOT NULL DEFAULT 0 COMMENT '冻结余额变动（分，正增负减；提现手续费扣除时为负）',
  `available_after` BIGINT       NOT NULL COMMENT '变动后可用余额（分）',
  `frozen_after`    BIGINT       NOT NULL COMMENT '变动后冻结余额（分）',
  `biz_id`          BIGINT       DEFAULT NULL COMMENT '关联业务单据ID（卡密ID / 注单ID / 提现单ID / 调账记录ID）',
  `remark`          VARCHAR(255) DEFAULT NULL COMMENT '备注',
  `created_at`      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '发生时间',
  PRIMARY KEY (`id`),
  KEY `idx_user_created` (`user_id`, `created_at`),
  KEY `idx_type_created` (`type`, `created_at`),
  KEY `idx_biz_id` (`biz_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='资金流水';

-- ========== 卡密批次 ==========
CREATE TABLE IF NOT EXISTS `sb_card_batch` (
  `id`         BIGINT       NOT NULL COMMENT '雪花ID主键',
  `batch_no`   VARCHAR(40)  NOT NULL COMMENT '批次号',
  `face_value` BIGINT       NOT NULL COMMENT '面额档位（分）',
  `quantity`   INT          NOT NULL COMMENT '生成数量',
  `remark`     VARCHAR(255) DEFAULT NULL COMMENT '备注（可记录销售渠道，便于溯源）',
  `created_by` BIGINT       NOT NULL COMMENT '制作人（管理员用户ID）',
  `created_at` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '制作时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_batch_no` (`batch_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='卡密批次';

-- ========== 卡密 ==========
CREATE TABLE IF NOT EXISTS `sb_card_key` (
  `id`          BIGINT      NOT NULL COMMENT '雪花ID主键',
  `batch_id`    BIGINT      NOT NULL COMMENT '批次ID（sb_card_batch.id）',
  `card_no`     VARCHAR(32) NOT NULL COMMENT '卡密（XXXX-XXXX-XXXX-XXXX，唯一）',
  `face_value`  BIGINT      NOT NULL COMMENT '面额（分）',
  `status`      VARCHAR(16) NOT NULL DEFAULT 'UNUSED' COMMENT '状态：UNUSED 未使用 / USED 已使用 / EXPIRED 已过期 / VOID 已作废',
  `created_at`  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '制作时间',
  `expire_at`   DATETIME(3) NOT NULL COMMENT '到期时间（制作时间 + 1 年，过期不可兑换）',
  `redeemed_by` BIGINT      DEFAULT NULL COMMENT '兑换人用户ID',
  `redeemed_at` DATETIME(3) DEFAULT NULL COMMENT '兑换时间',
  `voided_by`   BIGINT      DEFAULT NULL COMMENT '作废操作人（管理员用户ID）',
  `voided_at`   DATETIME(3) DEFAULT NULL COMMENT '作废时间',
  `updated_at`  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_card_no` (`card_no`),
  KEY `idx_batch_id` (`batch_id`),
  KEY `idx_status_expire` (`status`, `expire_at`),
  KEY `idx_redeemed_by` (`redeemed_by`, `redeemed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='卡密';

-- ========== 项目配置 ==========
CREATE TABLE IF NOT EXISTS `sb_sport` (
  `id`             BIGINT       NOT NULL COMMENT '雪花ID主键',
  `name`           VARCHAR(50)  NOT NULL COMMENT '项目名称（如 英雄联盟 / 王者荣耀 / CS2 / DOTA2 / 无畏契约）',
  `category`       VARCHAR(16)  NOT NULL COMMENT '一级分类：ESPORTS 电竞 / SPORTS 体育',
  `allow_draw`     TINYINT      NOT NULL DEFAULT 0 COMMENT '胜负盘是否可能平局：0 否 1 是（决定是否生成「平」选项）',
  `score_template` JSON         DEFAULT NULL COMMENT '比分盘选项模板（JSON）：按赛制分组，如 {"BO3":[{"group":null,"options":["2:0","2:1","1:2","0:2"]}],"FULL":[{"group":"队伍一胜","options":["1:0"]}]}',
  `enabled`        TINYINT      NOT NULL DEFAULT 1 COMMENT '是否启用：0 停用（同步跳过 / 前台不展示） 1 启用',
  `sort`           INT          NOT NULL DEFAULT 0 COMMENT '排序（升序）',
  `created_at`     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at`     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_category_sort` (`category`, `sort`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='项目配置';

-- ========== 项目-数据源映射 ==========
-- 一个项目在同一数据源下可对应多个代码（如后续版本足球 → football-data.org 的 PL / PD / SA …；篮球 → BALLDONTLIE 的 NBA / CBA）。
CREATE TABLE IF NOT EXISTS `sb_sport_source` (
  `id`            BIGINT      NOT NULL COMMENT '雪花ID主键',
  `sport_id`      BIGINT      NOT NULL COMMENT '项目ID（sb_sport.id）',
  `data_source`   VARCHAR(16) NOT NULL COMMENT '数据源：PANDASCORE 电竞 / FOOTBALL_DATA 足球 / BALLDONTLIE 篮球',
  `external_code` VARCHAR(64) NOT NULL COMMENT '该数据源下的项目/联赛代码：PandaScore videogame slug（如 league-of-legends）/ football-data.org competition code（如 PL、PD）/ BALLDONTLIE 联赛（如 NBA、CBA）',
  `enabled`       TINYINT     NOT NULL DEFAULT 1 COMMENT '是否启用：0 停用（同步跳过） 1 启用',
  `created_at`    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at`    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_source_code` (`data_source`, `external_code`),
  KEY `idx_sport_id` (`sport_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='项目-数据源映射';

-- ========== 赛事 ==========
CREATE TABLE IF NOT EXISTS `sb_match` (
  `id`              BIGINT       NOT NULL COMMENT '雪花ID主键',
  `category`        VARCHAR(16)  NOT NULL COMMENT '一级分类：ESPORTS 电竞 / SPORTS 体育',
  `sport_id`        BIGINT       NOT NULL COMMENT '项目ID（sb_sport.id）',
  `name`            VARCHAR(200) NOT NULL COMMENT '赛事名称',
  `home_team`       VARCHAR(100) NOT NULL COMMENT '队伍一名称（技术字段名沿用 home_team，无主客场含义）',
  `away_team`       VARCHAR(100) NOT NULL COMMENT '队伍二名称（技术字段名沿用 away_team，无主客场含义）',
  `home_team_logo`  VARCHAR(500) DEFAULT NULL COMMENT '队伍一 Logo URL（数据源提供，可选）',
  `away_team_logo`  VARCHAR(500) DEFAULT NULL COMMENT '队伍二 Logo URL（数据源提供，可选）',
  `league_name`     VARCHAR(200) DEFAULT NULL COMMENT '联赛/锦标赛名称（数据源提供，可选）',
  `format`          VARCHAR(16)  NOT NULL DEFAULT 'FULL' COMMENT '赛制：BO1 / BO3 / BO5（电竞）或 FULL（体育全场）',
  `start_time`      DATETIME(3)  NOT NULL COMMENT '开赛时间（服务器时区 Asia/Shanghai）',
  `status`          VARCHAR(16)  NOT NULL DEFAULT 'NOT_STARTED' COMMENT '状态：NOT_STARTED 未开始 / ONGOING 进行中 / FINISHED 已结束(待结算) / SETTLED 已结算 / CANCELED 已取消',
  `home_score`      INT          DEFAULT NULL COMMENT '最终比分-队伍一（仅结束后写入；进行中不展示）',
  `away_score`      INT          DEFAULT NULL COMMENT '最终比分-队伍二（仅结束后写入；进行中不展示）',
  `winner_side`     VARCHAR(16)  DEFAULT NULL COMMENT '赛果：TEAM1 队伍一胜 / TEAM2 队伍二胜 / DRAW 平（结束后写入）',
  `data_source`     VARCHAR(16)  NOT NULL DEFAULT 'MANUAL' COMMENT '数据来源：MANUAL 人工录入 / PANDASCORE 电竞 / FOOTBALL_DATA 足球 / BALLDONTLIE 篮球',
  `external_id`     VARCHAR(64)  DEFAULT NULL COMMENT '外部赛事ID（PandaScore match id / football-data.org match id / BALLDONTLIE game id，按 source + id 去重）',
  `settle_type`     VARCHAR(16)  DEFAULT NULL COMMENT '结算方式：AUTO 自动结算 / MANUAL 人工结算',
  `settled_by`      BIGINT       DEFAULT NULL COMMENT '结算操作人（自动结算为空）',
  `settled_at`      DATETIME(3)  DEFAULT NULL COMMENT '结算时间',
  `abnormal_reason` VARCHAR(500) DEFAULT NULL COMMENT '自动结算异常原因（标记待人工处理时记录）',
  `created_at`      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at`      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_source_external` (`data_source`, `external_id`),
  KEY `idx_status_start` (`status`, `start_time`),
  KEY `idx_category_status_start` (`category`, `status`, `start_time`),
  KEY `idx_sport_id` (`sport_id`),
  KEY `idx_status_settled` (`status`, `settled_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='赛事';

-- ========== 盘口 ==========
CREATE TABLE IF NOT EXISTS `sb_market` (
  `id`                BIGINT      NOT NULL COMMENT '雪花ID主键',
  `match_id`          BIGINT      NOT NULL COMMENT '赛事ID（sb_match.id）',
  `type`              VARCHAR(16) NOT NULL COMMENT '盘口类型：WINNER 胜负盘 / SCORE 比分盘（总盘口，每场固定）；GAME_WINNER 小局胜负盘（小盘口，每一小局仅胜负盘，各局奖池独立）',
  `game_no`           TINYINT     DEFAULT NULL COMMENT '局号（第几局；总盘口为空，小盘口必填：BO1 仅 1，BO3 1-3，BO5 1-5；全场赛制不可开设小盘口；结算时局号大于实际进行局数自动流局退款）',
  `status`            VARCHAR(16) NOT NULL DEFAULT 'OPEN' COMMENT '状态：OPEN 开放 / CLOSED 已封盘 / SETTLED 已结算 / VOID 已流局',
  `total_pool`        BIGINT      NOT NULL DEFAULT 0 COMMENT '当前总池（分，净入池合计）',
  `winning_option_id` BIGINT      DEFAULT NULL COMMENT '命中选项ID（结算后写入）',
  `settled_at`        DATETIME(3) DEFAULT NULL COMMENT '结算/流局时间',
  `created_at`        DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at`        DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_match_type` (`match_id`, `type`, `game_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='赛事盘口（总盘口：胜负盘 / 比分盘每场各一个；小盘口：每一小局仅开设胜负盘，故不对 match_id+type 建唯一约束）';

-- ========== 盘口选项 ==========
CREATE TABLE IF NOT EXISTS `sb_market_option` (
  `id`           BIGINT      NOT NULL COMMENT '雪花ID主键',
  `market_id`    BIGINT      NOT NULL COMMENT '盘口ID（sb_market.id）',
  `option_value` VARCHAR(50) NOT NULL COMMENT '选项文本（如 队伍名 / 平局 / 2:0 / 队伍一胜 1-5 分 / 其他）',
  `option_code`  VARCHAR(32) DEFAULT NULL COMMENT '选项编码（可选）：胜负盘 TEAM1 队伍一 / TEAM2 队伍二 / DRAW 平（用于自动判定）；比分盘可空',
  `group_name`   VARCHAR(50) DEFAULT NULL COMMENT '分组名（如 队伍一胜 / 平局 / 队伍二胜；可空）',
  `sort`         INT         NOT NULL DEFAULT 0 COMMENT '排序（升序）',
  `status`       VARCHAR(16) NOT NULL DEFAULT 'ACTIVE' COMMENT '状态：ACTIVE 有效 / WON 中奖 / LOST 未中奖 / VOID 流局',
  `pool_amount`  BIGINT      NOT NULL DEFAULT 0 COMMENT '选项池额（分，净入池合计）',
  `created_at`   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at`   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_market_option` (`market_id`, `option_value`),
  KEY `idx_market_sort` (`market_id`, `sort`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='盘口选项';

-- ========== 用户盘口选择（同盘口互斥约束，Q4） ==========
-- 首次在某盘口下注时插入 (user_id, market_id, option_id)；
-- 追加下注时校验 option_id 一致；插入不同选项会触发 uk_user_market 冲突，数据库层兜底防押两边。
CREATE TABLE IF NOT EXISTS `sb_user_market_pick` (
  `id`         BIGINT      NOT NULL COMMENT '雪花ID主键',
  `user_id`    BIGINT      NOT NULL COMMENT '用户ID',
  `market_id`  BIGINT      NOT NULL COMMENT '盘口ID',
  `option_id`  BIGINT      NOT NULL COMMENT '该用户在此盘口唯一选择的选项ID',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '首次下注时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_market` (`user_id`, `market_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户盘口选择（同一用户同一盘口只能押一个选项）';

-- ========== 注单 ==========
CREATE TABLE IF NOT EXISTS `sb_bet_order` (
  `id`            BIGINT      NOT NULL COMMENT '雪花ID主键',
  `user_id`       BIGINT      NOT NULL COMMENT '用户ID',
  `match_id`      BIGINT      NOT NULL COMMENT '赛事ID',
  `market_id`     BIGINT      NOT NULL COMMENT '盘口ID',
  `market_type`   VARCHAR(16) NOT NULL COMMENT '盘口类型快照：WINNER 胜负盘 / SCORE 比分盘 / GAME_WINNER 小局胜负盘',
  `option_id`     BIGINT      NOT NULL COMMENT '选项ID',
  `stake_amount`  BIGINT      NOT NULL COMMENT '下注额（分）',
  `rake_rate_bp`  INT         NOT NULL COMMENT '抽水比例快照（万分比，500 = 5%，下注时固化）',
  `rake_amount`   BIGINT      NOT NULL COMMENT '抽水金额（分，= ceil(下注额 × rake_rate_bp / 10000)）',
  `net_amount`    BIGINT      NOT NULL COMMENT '净入池金额（分）= 下注额 − 抽水',
  `status`        VARCHAR(16) NOT NULL DEFAULT 'PENDING' COMMENT '状态：PENDING 待结算 / WON 已中奖 / LOST 未中奖 / REFUNDED 已退款（流局）',
  `payout_amount` BIGINT      NOT NULL DEFAULT 0 COMMENT '派奖金额（分，含本金，仅 WON 有值；REFUNDED 按 stake_amount 原路退还）',
  `created_at`    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '下注时间',
  `settled_at`    DATETIME(3) DEFAULT NULL COMMENT '结算时间',
  PRIMARY KEY (`id`),
  KEY `idx_user_created` (`user_id`, `created_at`),
  KEY `idx_user_status` (`user_id`, `status`),
  KEY `idx_market_option` (`market_id`, `option_id`),
  KEY `idx_match_id` (`match_id`),
  KEY `idx_status_created` (`status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='注单';

-- ========== 提现单 ==========
CREATE TABLE IF NOT EXISTS `sb_withdrawal` (
  `id`               BIGINT       NOT NULL COMMENT '雪花ID主键',
  `user_id`          BIGINT       NOT NULL COMMENT '用户ID',
  `amount`           BIGINT       NOT NULL COMMENT '提现金额（分，最低 10000 = 100 元）',
  `crypto_currency`  VARCHAR(16)  NOT NULL COMMENT '虚拟货币收款币种（低成本币种，如 USDT；申请时从所选收款账号快照）',
  `crypto_network`   VARCHAR(32)  NOT NULL COMMENT '虚拟货币收款网络 / 链（仅限低成本网络，如 TRC20；V1 白名单默认仅 USDT-TRC20；申请时从所选收款账号快照）',
  `crypto_address`   VARCHAR(128) NOT NULL COMMENT '虚拟货币收款地址 / 账号（申请时从所选收款账号快照，不随收款账号后续修改或删除变化）',
  `remark`           VARCHAR(500) DEFAULT NULL COMMENT '备注（选填）',
  `fee_rate_bp`      INT          NOT NULL COMMENT '提现手续费率快照（万分比，100 = 1%，提交申请时固化）',
  `fee_amount`       BIGINT       NOT NULL DEFAULT 0 COMMENT '提现手续费（分，提交申请时固化）：费率 0 时为 0；否则 = clamp(ceil(提现金额 × fee_rate_bp / 10000), withdraw_fee_min, withdraw_fee_max)，默认 1% + 最低 8 元 + 最高 50 元；最终审核通过进入待打款时从冻结金额内扣除，实际打款 = amount − fee_amount',
  `fee_charged_at`   DATETIME(3)  DEFAULT NULL COMMENT '手续费扣除时间（最终审核通过进入待打款时）',
  `status`           VARCHAR(16)  NOT NULL DEFAULT 'PENDING' COMMENT '状态：PENDING 待审核 / RECHECK 待复核（单笔 ≥ 10,000 元）/ WAITING_PAY 待打款（已扣手续费）/ PAID 已打款 / REJECTED 已拒绝（退回冻结金额、不收费）',
  `audited_by`       BIGINT       DEFAULT NULL COMMENT '审核管理员ID（admin）',
  `audited_at`       DATETIME(3)  DEFAULT NULL COMMENT '审核时间',
  `recheck_by`       BIGINT       DEFAULT NULL COMMENT '复核人ID（super）',
  `recheck_at`       DATETIME(3)  DEFAULT NULL COMMENT '复核时间',
  `paid_by`          BIGINT       DEFAULT NULL COMMENT '打款确认操作人ID',
  `paid_at`          DATETIME(3)  DEFAULT NULL COMMENT '打款确认时间',
  `reject_reason`    VARCHAR(255) DEFAULT NULL COMMENT '拒绝原因',
  `created_at`       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '申请时间',
  `updated_at`       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_user_created` (`user_id`, `created_at`),
  KEY `idx_status_created` (`status`, `created_at`),
  KEY `idx_user_status_created` (`user_id`, `status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='提现单（仅虚拟货币收款且仅开放低成本网络，默认 USDT-TRC20；收款信息申请时从所选收款账号快照；手续费申请时固化，最终审核通过时从冻结金额内扣除）';

-- ========== 人工调账记录 ==========
CREATE TABLE IF NOT EXISTS `sb_adjustment_record` (
  `id`             BIGINT       NOT NULL COMMENT '雪花ID主键',
  `user_id`        BIGINT       NOT NULL COMMENT '被调账用户ID',
  `direction`      VARCHAR(16)  NOT NULL COMMENT '方向：INCREASE 增加 / DECREASE 减少',
  `amount`         BIGINT       NOT NULL COMMENT '调账金额（分，正数）',
  `reason`         VARCHAR(500) NOT NULL COMMENT '调账原因（必填）',
  `operator_id`    BIGINT       NOT NULL COMMENT '操作人（管理员用户ID）',
  `transaction_id` BIGINT       DEFAULT NULL COMMENT '对应资金流水ID（sb_wallet_transaction.id）',
  `created_at`     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '调账时间',
  PRIMARY KEY (`id`),
  KEY `idx_user_created` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='人工调账记录';

-- ========== 系统参数 ==========
CREATE TABLE IF NOT EXISTS `sb_system_config` (
  `id`           BIGINT       NOT NULL COMMENT '雪花ID主键',
  `config_key`   VARCHAR(64)  NOT NULL COMMENT '参数键',
  `config_value` VARCHAR(255) NOT NULL COMMENT '参数值（字符串存储，按 key 约定类型解析）',
  `description`  VARCHAR(255) DEFAULT NULL COMMENT '说明',
  `updated_by`   BIGINT       DEFAULT NULL COMMENT '最后修改人（仅 super 可改）',
  `created_at`   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at`   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_config_key` (`config_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='系统参数';

-- ========== 数据源同步日志 ==========
CREATE TABLE IF NOT EXISTS `sb_sync_log` (
  `id`              BIGINT        NOT NULL COMMENT '雪花ID主键',
  `source`          VARCHAR(32)   NOT NULL DEFAULT 'PANDASCORE' COMMENT '数据源：PANDASCORE / FOOTBALL_DATA / BALLDONTLIE',
  `trigger_type`    VARCHAR(16)   NOT NULL COMMENT '触发方式：SCHEDULED 定时 / MANUAL 手动',
  `trigger_by`      BIGINT        DEFAULT NULL COMMENT '手动触发人（定时为空）',
  `started_at`      DATETIME(3)   NOT NULL COMMENT '开始时间',
  `finished_at`     DATETIME(3)   DEFAULT NULL COMMENT '结束时间',
  `result`          VARCHAR(16)   NOT NULL DEFAULT 'RUNNING' COMMENT '结果：RUNNING 进行中 / SUCCESS 成功 / FAILED 失败',
  `created_matches` INT           NOT NULL DEFAULT 0 COMMENT '新建赛事数',
  `updated_matches` INT           NOT NULL DEFAULT 0 COMMENT '更新赛事数',
  `error_message`   VARCHAR(1000) DEFAULT NULL COMMENT '错误信息',
  PRIMARY KEY (`id`),
  KEY `idx_started_at` (`started_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='数据源同步日志';

-- ========== 后台审计日志 ==========
CREATE TABLE IF NOT EXISTS `sb_audit_log` (
  `id`          BIGINT        NOT NULL COMMENT '雪花ID主键',
  `operator_id` BIGINT        NOT NULL COMMENT '操作人（管理员用户ID）',
  `action`      VARCHAR(64)   NOT NULL COMMENT '操作类型：UPDATE_SYSTEM_CONFIG / SETTLE_MATCH / VOID_MATCH / AUDIT_WITHDRAW / RECHECK_WITHDRAW / PAY_WITHDRAW / GENERATE_CARD_BATCH / VOID_CARD_KEY / ADJUST_BALANCE 等',
  `target_type` VARCHAR(32)   NOT NULL COMMENT '对象类型：MATCH / MARKET / WITHDRAWAL / CARD_BATCH / CARD_KEY / USER / SYSTEM_CONFIG',
  `target_id`   VARCHAR(64)   DEFAULT NULL COMMENT '对象ID',
  `detail`      VARCHAR(1000) DEFAULT NULL COMMENT '操作详情（如修改前后值、原因）',
  `created_at`  DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '操作时间',
  PRIMARY KEY (`id`),
  KEY `idx_operator_created` (`operator_id`, `created_at`),
  KEY `idx_target` (`target_type`, `target_id`),
  KEY `idx_action_created` (`action`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='后台审计日志';

-- ============================================================
-- 初始化数据
-- ============================================================

-- 系统参数（默认值对应需求文档 v1.6）
INSERT IGNORE INTO `sb_system_config` (`id`, `config_key`, `config_value`, `description`) VALUES
(1, 'rake_rate_bp',                    '500',     '抽水比例（万分比，500 = 5%；可配范围 0–1000，默认 5%）'),
(2, 'withdraw_daily_limit',            '5000000', '单日提现上限（分，5000000 = 50,000 元）'),
(3, 'withdraw_recheck_threshold',      '1000000', '大额提现复核阈值（分，1000000 = 10,000 元，单笔 ≥ 该值需 super 复核）'),
(4, 'pandascore_sync_interval_seconds',    '60',  'PandaScore 定时同步间隔（秒，建议 60–300）'),
(7, 'withdraw_fee_rate_bp',            '100',     '提现手续费率（万分比，100 = 1%；默认 1%，可配范围 0–1000；仅 super 可改并审计；费率为 0 时免手续费；提交申请时固化到提现单，最终审核通过进入待打款时从冻结金额内扣除）'),
(8, 'withdraw_fee_min',                 '800',     '提现单笔最低手续费（分，800 = 8 元；仅提现手续费率 > 0 时生效；用于覆盖链上转账成本；须 ≤ withdraw_fee_max；仅 super 可改并审计）'),
(9, 'withdraw_fee_max',                 '5000',    '提现单笔最高手续费（分，5000 = 50 元；仅提现手续费率 > 0 时生效；避免大额提现手续费过高；须 ≥ withdraw_fee_min；仅 super 可改并审计）'),
(10, 'withdraw_crypto_networks',        'USDT-TRC20', '虚拟货币提现网络白名单（逗号分隔，格式 币种-网络；仅限低成本网络；V1 默认仅 USDT-TRC20，不开放 BTC / ERC20 等高费网络；仅 super 可改并审计）'),
(11, 'card_purchase_url',               'https://shop.esportbet.example/card', '卡密购买地址（示例地址，请改为实际售卖渠道地址；H5 卡密充值弹窗展示「前往购买卡密」入口，供尚未购买卡密的用户跳转，留空则不展示；须为 http(s) 链接；仅 super 可改并审计）'),
(12, 'usdt_rate_min',                   '6',   'USDT 参考汇率异常警告下限（1 USDT 约合人民币，默认 6，可配范围 5–10，支持两位小数；管理端提现审核页参考汇率低于该值以红色加粗警告；须小于上限；仅 super 可改并审计）'),
(13, 'usdt_rate_max',                   '8.5', 'USDT 参考汇率异常警告上限（1 USDT 约合人民币，默认 8.5，可配范围 5–10，支持两位小数；管理端提现审核页参考汇率高于该值以红色加粗警告；须大于下限；仅 super 可改并审计）'),
(14, 'usdt_rate_fallback',              '6.8', 'USDT 参考汇率兜底值（1 USDT 约合人民币，默认 6.8，可配范围 5–10，支持最多四位小数；实时行情获取失败且无上次成功汇率时作为兜底参考值，行情正常时不使用；仅 super 可改并审计）');

-- 项目配置（本期仅提供英雄联盟 / 王者荣耀 / CS2 / DOTA2 / 无畏契约五种电竞项目盘口；外部数据源映射见下方 sb_sport_source；其余项目可在后台添加）
-- score_template 结构：{ "赛制": [ { "group": 分组名或null, "options": [选项文本...] } ] }
INSERT IGNORE INTO `sb_sport` (`id`, `name`, `category`, `allow_draw`, `score_template`, `enabled`, `sort`) VALUES
(1, '英雄联盟', 'ESPORTS', 0,
 '{"BO1":[{"group":null,"options":["1:0","0:1"]}],"BO3":[{"group":null,"options":["2:0","2:1","1:2","0:2"]}],"BO5":[{"group":null,"options":["3:0","3:1","3:2","2:3","1:3","0:3"]}]}',
 1, 1),
(2, 'CS2', 'ESPORTS', 0,
 '{"BO1":[{"group":null,"options":["1:0","0:1"]}],"BO3":[{"group":null,"options":["2:0","2:1","1:2","0:2"]}],"BO5":[{"group":null,"options":["3:0","3:1","3:2","2:3","1:3","0:3"]}]}',
 1, 3),
(3, 'DOTA2', 'ESPORTS', 0,
 '{"BO1":[{"group":null,"options":["1:0","0:1"]}],"BO3":[{"group":null,"options":["2:0","2:1","1:2","0:2"]}],"BO5":[{"group":null,"options":["3:0","3:1","3:2","2:3","1:3","0:3"]}]}',
 1, 4),
(4, '无畏契约', 'ESPORTS', 0,
 '{"BO1":[{"group":null,"options":["1:0","0:1"]}],"BO3":[{"group":null,"options":["2:0","2:1","1:2","0:2"]}],"BO5":[{"group":null,"options":["3:0","3:1","3:2","2:3","1:3","0:3"]}]}',
 1, 5),
(5, '王者荣耀', 'ESPORTS', 0,
 '{"BO1":[{"group":null,"options":["1:0","0:1"]}],"BO3":[{"group":null,"options":["2:0","2:1","1:2","0:2"]}],"BO5":[{"group":null,"options":["3:0","3:1","3:2","2:3","1:3","0:3"]}]}',
 1, 2);

-- 项目-数据源映射（本期仅接入 PandaScore 电竞五种项目；足球 football-data.org / 篮球 BALLDONTLIE 映射为后续版本预留）
INSERT IGNORE INTO `sb_sport_source` (`id`, `sport_id`, `data_source`, `external_code`, `enabled`) VALUES
(1, 1, 'PANDASCORE', 'league-of-legends', 1),
(2, 2, 'PANDASCORE', 'cs-go', 1),
(3, 3, 'PANDASCORE', 'dota-2', 1),
(4, 4, 'PANDASCORE', 'valorant', 1),
(5, 5, 'PANDASCORE', 'king-of-glory', 1);
