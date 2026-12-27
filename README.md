# SportBet — 电竞体育博彩网站

> 项目代号 SportBet。本期（V1）实现电竞部分：PandaScore 自动同步 + 电竞胜负盘 / 比分盘 + 完整资金与后台流程；仅提供英雄联盟、王者荣耀、CS2、DOTA2、无畏契约五种电竞项目盘口。

## 技术栈

| 模块 | 技术 |
|---|---|
| 后端 | Spring Boot 3 · MyBatis-Plus · MySQL · Redis · Druid · JWT |
| 前端 | Vue 3 · Vite · TypeScript（art-design-pro 脚手架，位于 `Scaffold/`） |

## 目录结构

```
SportBet/
├── src/                    # 后端源码
│   └── main/resources/
│       ├── application.yml.example   # 配置模板（复制为 application.yml 后填写）
│       └── mapper/                   # MyBatis XML
├── Scaffold/               # 前端项目（Vue3 脚手架）
├── sportbet.sql            # 数据库脚本（主）
├── fast.sql                # 快速建表脚本
├── 需求文档.md              # 需求文档 v1.6（定稿）
├── 数据源文档.md            # PandaScore / football-data.org / BALLDONTLIE 接入记录
└── 接口验证报告.md          # 接口验证记录
```

## 快速开始（后端）

1. **环境要求**：JDK 17+、Maven、MySQL 8、Redis
2. **初始化数据库**：执行 `sportbet.sql`（或 `fast.sql`）
3. **配置**：复制 `src/main/resources/application.yml.example` 为 `application.yml`，填入数据库 / Redis / 邮箱 / JWT 密钥等真实配置（该文件已被 .gitignore 排除，不会提交）
4. **启动**：
   ```bash
   ./mvnw spring-boot:run
   ```
   或使用 IDEA 直接运行。

## 前端（Scaffold）

```bash
cd Scaffold
pnpm install
pnpm dev
```

## 文档

- [需求文档](需求文档.md)
- [数据源文档](数据源文档.md)
- [接口验证报告](接口验证报告.md)
