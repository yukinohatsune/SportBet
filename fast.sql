-- ============================================================
-- Lycoris 权限系统 - 精简版 schema
-- 只保留: 用户 / 角色 / 用户角色关联
-- 放弃: 权限表 / 逻辑删除 / 乐观锁 / 头像 / 会员 / 角色 level
-- 用户/角色删除时依赖 Service 层 @Transactional 做级联
-- ============================================================

-- 强制客户端使用 utf8mb4, 避免 Windows PowerShell + mysql.exe 默认 GBK 导致中文变乱码后膨胀
SET NAMES utf8mb4;

DROP TABLE IF EXISTS `sys_user_role`;
DROP TABLE IF EXISTS `sys_user`;
DROP TABLE IF EXISTS `sys_role`;

-- ========== 用户表 ==========
CREATE TABLE `sys_user` (
  `id`         BIGINT       NOT NULL                             COMMENT '雪花ID主键',
  `username`   VARCHAR(50)  NOT NULL                             COMMENT '用户名',
  `password`   VARCHAR(255) NOT NULL                             COMMENT '加密密码',
  `email`      VARCHAR(100) NOT NULL                             COMMENT '邮箱',
  `status`     TINYINT      NOT NULL DEFAULT 1                   COMMENT '0禁用 1正常',
  `created_at` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `updated_at` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_username` (`username`),
  UNIQUE KEY `uk_email`    (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- ========== 角色表 ==========
CREATE TABLE `sys_role` (
  `id`          BIGINT       NOT NULL                             COMMENT '雪花ID主键',
  `role_name`   VARCHAR(50)  NOT NULL                             COMMENT '角色名称',
  `role_code`   VARCHAR(50)  NOT NULL                             COMMENT '角色标识, 唯一',
  `description` VARCHAR(200) DEFAULT NULL                         COMMENT '角色描述',
  `created_at`  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at`  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_role_code` (`role_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='角色表';

-- ========== 用户角色关联表 ==========
CREATE TABLE `sys_user_role` (
  `user_id`    BIGINT      NOT NULL COMMENT '用户ID',
  `role_id`    BIGINT      NOT NULL COMMENT '角色ID',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`user_id`, `role_id`),
  KEY `idx_role_id` (`role_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户角色关联表';

-- ============================================================
-- 初始化角色数据 (注册时会给新用户分配 role_code='normal')
-- 生产环境请通过接口添加, 别用 root 直连改表
-- ============================================================
INSERT INTO `sys_role` (`id`, `role_name`, `role_code`, `description`) VALUES
    (1, '超级管理员', 'super',  '系统最高权限, 拥有全部功能'),
    (2, '管理员',     'admin',  '后台管理权限'),
    (3, '普通用户',   'normal', '前台注册默认角色');

-- ============================================================
-- 初始化用户数据 (以本地 novel 库 sys_user 表内真实数据为准)
-- 密码为 BCrypt 密文(60位, 不可逆), 原文由账号所有者保管
-- 邮箱保留注册时的原始大小写: 登录/查重走 utf8mb4_0900_ai_ci 且应用层查询前统一小写, 均不区分大小写
-- ============================================================
INSERT INTO `sys_user` (`id`, `username`, `password`, `email`, `status`) VALUES
    (2126379180632846338, 'Ganyu',   '$2a$10$vbnV/iyRllpCWVSL7/MSeuOPSAcLbIw7TeP.9pEi7JpGVX4zxvRPS', 'Ganyu_Official@proton.me', 1),
    (2126379770213576706, 'Furina',  '$2a$10$9US5sTFLZ50pHjP0su.IaegYs24xpLlcDrXUQ86ZIn4x4M8LWLdzO', 'Furina312@proton.me',      1),
    (2126380037164249089, 'RuanMei', '$2a$10$JqyQXwQaEfyuR7XO2fhCX.uivhbAZ14Q0oQWIFROVuO5R0FFsQEea', 'RuanMei7@proton.me',       1),
    (2126380223357792258, 'HuTao',   '$2a$10$oJ2CSLfJ4ZMYwPXpm/HqCOFQ8.v.kLyu0dh5a64jQYgIwAwJzzPWW', 'HuTao25@proton.me',        1);

-- 用户角色绑定: Ganyu=super, 其余均为 normal
INSERT INTO `sys_user_role` (`user_id`, `role_id`) VALUES
    (2126379180632846338, 1),
    (2126379770213576706, 3),
    (2126380037164249089, 3),
    (2126380223357792258, 3);