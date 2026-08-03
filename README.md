# Star Abyss

《Star Abyss》是一个横屏优先的移动端网页策略游戏。玩家从文字构筑的生物开始，经历部落、母星、星团与星系五层尺度；失败、复原、托管、存档和终局都会沉淀为一部由权威事件驱动的《文明创世史》。

## 本地运行

先启动持久化权威数据库（首次启动会自动执行 `database/migrations/`）：

```bash
docker compose up -d postgres
```

本地 BFF 使用：

```bash
DATABASE_URL=postgresql://star_abyss:star_abyss_local@127.0.0.1:5433/star_abyss DATABASE_SSL=false npm run server
```

再启动游戏客户端：

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
```

规则回归：

```bash
npm test
```

## 完整战役内容

- 账户与设置：邮箱/密码注册登录使用 HttpOnly 签名会话与服务端 scrypt 哈希；玩家昵称默认由“形容词 + 名词”随机表生成、可修改，背景音乐音量与昵称在设置中持久化。未启动 BFF 时可明确选用只保存在本机的离线身份。
- 第一层文字组件构筑：九个槽位、36 个组件、19 点构型预算；除形态、运动、感官、摄取、元素、冲动外，新增外壳与表征、神经与意志、繁衍与传承，组件会改变基础、防御、元素、异常与战斗共 24 项属性，并显式结算协同与代价。
- 版本化物种蓝图：相同组件组合稳定生成同一校验码、身份种子与受控形象描述；五场文字生存使用蓝图属性完成可解释检定，包含生命、适应、伤痕、代际中断与复原。
- 角色 IP 生成契约：蓝图锁定后异步请求形象模型生成 5×5 的 `idle / attack / hurt / death / victory` 共 25 帧动作图集；图像只影响表现，失败时立即使用本地动作图集且可重试，不阻塞文字生存。
- 第二、三层共用确定性回合内核：12 期 × 2 AP 计划、合并资源前置校验、稳定度、统一提交、规则 AI 同步结算、十二段危机战报、社会倾向与带证据门槛的三条飞升路线。
- 五次尺度跃迁：旧层缩为传承词条和事件事实，不继续维持微观世界。
- 第四层实时星团：24 个数据驱动节点、航道迷雾、动态所有权、前哨殖民、五类专业化、三支同源文明与四条统一路线；胜利要求至少探索 12、控制 7、开发 4 个节点并完成同源归一与心锚工程，能源、材料、知识、影响力和战团力量全部由 10Hz Dedicated Worker 权威推进并实时显示。
- 第五层实时星系终局：21 个战略节点、12 份带公开自传和校验码的异源文明镜像、2 枚可直接点选调度的战团棋子、4 条不可逆理念路线，以及由独立 10Hz Worker 裁决并实时展示的外交、理念投射、战团行动与文明连续性修复。
- 随机星系图：每局由战役 Seed 确定性生成文明位置、航标与战略航线；新战役必换图，同一存档/回放保持同一地图 ID。
- AI 对手姿态：对手统一大脑在事件决策点选择“翻译、争辩、升级”，姿态写回权威状态并影响下一次交锋；模型超时会退回基于文明亲和与风险偏好的确定性策略。
- 无暂停实时体验：玩家点选目标后只会看到规则允许的 4X 指令，AI 托管默认只执行低风险探索、扩张与开发，战争和政治承诺保留给玩家。
- 服务端长期托管权威服务：第 4 层检查点可连同 1–12 小时 `DelegationContract` 交给 BFF；服务端先校验状态哈希，再按 10Hz 时间语义批量推进经济与高层命令，服从资源底线、禁区、不可逆授权和指令预算，并在交接时签发回执。
- 第 4 层异步 PVP 准入服务：上传的文明包会从固定种子重放完整命令日志；只有命令清单哈希和终态哈希同时一致，才签发可进入匹配池的 `validationId`。前三层不会接受 PVP 包。
- IndexedDB 版本化本地存档：刷新后恢复文明构型、回合计划、事件、星团节点状态、命令序列与权威状态哈希。
- 账户隔离存档：同一设备上每个账户/离线身份使用独立 IndexedDB 战役槽位，避免不同玩家的文明史互相覆盖。
- 文明历与只追加权威事件日志：开局为纪元0000年，前台 1 分钟 = 10 年；每个事件封存稳定序号、`epochYear`、内容派生 ID，统一大脑与终局创世史共享同一事实锚点。
- 第五层理念结算与《文明创世史》回望：终局自动追加结局与档案封存事件，计算终态/事件清单双哈希，并在后台生成五章史书；无论模型是否可用，书末都会逐条展示第一层至第五层所有事件的文明历年表。
- 云端事件档案契约：BFF 会重新计算事件 Manifest，按战役执行不可变、幂等封存，并为终态与档案组合签发 HMAC 回执。

## 当前 AI 边界

完整离线战役中的“统一大脑”由模拟 Worker 运行确定性托管策略，保证任何网络状态下都可完成战役且可复现。联网时，服务端 LLM 编排器只接收战争迷雾内的结构化观察，只输出经规则校验的战略指令，并将每次决策与事件引用写入审计链。浏览器端不保存任何模型服务密钥。

已提供 Fastify BFF 与四个受约束的协议：`POST /api/brain/decide` 为玩家文明大脑生成战略意图，`POST /api/brain/opponent` 为异源文明选择下一轮姿态，`POST /api/brain/chronicle` 用已封存事件编织终局故事，`POST /api/image/character` 用物种蓝图生成角色 IP 与动作序列。启动它：

```bash
npm run server
```

默认会返回确定性回退结果。账户接口为 `POST /api/account/register`、`POST /api/account/login`、`POST /api/account/logout`、`GET/PATCH /api/account/me`；会话使用同源 HttpOnly Cookie，密码只存服务器 scrypt 哈希。前端开发环境可用 `VITE_ACCOUNT_API_ENABLED=true` 启用账号接口；离线回归可设为 `false` 并使用明确的离线身份。要接入已部署的模型网关，在服务端设置 `LLM_GATEWAY_URL`，需要鉴权时再设置 `LLM_GATEWAY_TOKEN`；网关必须接受 `star-abyss-strategic-directive` / `StrategicDirectiveCandidate/v1`、`star-abyss-opponent-brain` / `GalaxyOpponentDirectiveCandidate/v1` 以及 `star-abyss-chronicle` / `ChronicleCandidate/v1` 信封。终局叙事的每段必须引用本次请求中存在的事件 ID，且档案哈希必须与完整事件清单相符，否则服务端拒绝请求或退回本地事实稿。前端开发环境可用 `VITE_BRAIN_API_ENABLED=true npm run dev` 启用同源 `/api` 代理。即使网关不可用，游戏也会保持旧计划或退回本地策略，不会把模型密钥下放到浏览器。

形象生成由 `POST /api/image/character` 与 `GET /api/image/character?blueprintId=…` 提供。浏览器只提交由文字组件得出的组件 ID、蓝图校验和与提示词模板版本；BFF 会重新编译蓝图并拒绝不匹配的自由文本，再把规范化提示词交给 Seedream 或兼容图片网关。生成的 5×5 原图与 25 张 WebP 动作帧进入 TOS/CDN，`star_abyss_character_generations` 保存账号、战役、蓝图、提示词版本/哈希、生成状态和资产清单，因此同一账号在另一台设备可取回同一构型的已完成资产。未登录、网络不可用或服务未配置时，游戏继续使用 Glassborne 默认图集，不把大体积 Base64 图片写入存档或模型响应。

长期托管、事件封存和异步 PVP 使用以下权威接口：

- `POST /api/authority/caretaker-sessions`：验证第 4 层检查点，锁定托管合同，并让 LLM 或本地规则大脑生成受约束的高层计划。
- `GET /api/authority/caretaker-sessions/:sessionId`：按服务端经过时间推进并读取托管报告。
- `POST /api/authority/caretaker-sessions/:sessionId/handoff`：停止托管，返回终态、命令日志、事件摘要和签名回执。
- `POST /api/authority/archives`、`GET /api/authority/archives/:archiveId`：不可变封存并读取文明事件档案。
- `POST /api/authority/pvp/bundles/validate`：确定性重放第 4 层命令并签发 PVP 文明包验证凭证。

本地未配置数据库时，权威存储会使用单进程内存模式；`/healthz` 会明确返回 `authorityStore: memory-prototype` 与 `productionSigningConfigured`。配置 `DATABASE_URL` 后，适配器会自动使用 PostgreSQL，并通过行级锁持久化权威快照、托管租约、事件档案、PVP 校验结果和资产目录。可在 BFF 运行时执行 `npm run test:authority-api` 验证全部 HTTP 契约。

## 生产接入与资产管线

生产样例见 [`.env.production.example`](./.env.production.example)。实际密钥只应由部署平台的 Secret Manager 注入，绝不提交进仓库或下发给浏览器。服务要求 Node.js 22+；在 `NODE_ENV=production` 下，服务会在启动时拒绝缺少以下任一项的配置：

- `DATABASE_URL`：权威状态、资产目录、托管租约和档案的 PostgreSQL 连接。
- `AUTHORITY_SIGNING_SECRET`：至少 32 个字符，用于存档、托管和 PVP 回执签名。
- Ark 凭据以及完整的 TOS 对象存储配置。

当前实现直接调用 Ark 的 OpenAI 兼容接口：策略、异源对手和史书均使用 JSON Schema 结构化输出；策略请求关闭长思维模式，以避免移动端顾问响应拖慢操作节奏。LLM 仅能提出中文高层意图，规则核心仍会验证目标、权限、资源与状态哈希。图片生成走 Seedream 的 5×5 动作图集：原图上传到 TOS、用 `sharp` 切分为 `idle / attack / hurt / death / victory` 的 25 张 WebP 帧；前端按状态裁切图集播放，不加载 Spine Runtime。星图恒星播放大小、亮度、光晕呼吸与缓慢旋转；行星图标播放错开相位的缓慢旋转，均为纯表现层效果。

对象存储使用 TOS4 HMAC 签名直传，避免在服务端持久化生成图 URL；CDN 只暴露内容寻址的最终资产。资产记录通过 `GET /api/assets` 查询。生产上应把该目录接到审核后台：角色图集、序列帧、环境和 UI 概念稿都带来源、父子关系、蓝图和标签。

推荐部署拆分为：Web 静态站点（Vite）→ 同源 Fastify BFF → PostgreSQL；将长期托管、PVP 重放和批量史书任务放入受限并发的 Worker 进程。完整单人战役不依赖实时 WebSocket；异步 PVP 只提交经服务器重放验证的文明包。具体结果与未完成的生产前置条件见 [生产验证记录](./plans/03-production-validation.md)。

数值全量回归：

```bash
npm run test:balance
```

跨层完整战役回放（L1 构型与生存 → 24 个议事回合 → L4 完整 4X → L5 终局 → 事件档案封存）：

```bash
npm run test:full-campaign
```

发布级真实 UI 通关与移动触控（首次运行需安装 Playwright 的 Chromium / WebKit 运行时）：

```bash
npx playwright install chromium webkit
npm run test:ui:campaign
npm run test:ui:touch
```

`test:ui:campaign` 使用固定种子从 L1 真实点击到 L5，验证刷新恢复、实时 Tick/资源/哈希、12 个 AI 对手、终局档案与《文明创世史》；`test:ui:touch` 在 `844×390` 上验证 Chromium 多点触控与 WebKit 横屏轻触，并检查星图 HUD 不重叠、不误发命令。

## 主要目录

- `src/components/`：五层界面、HUD、Pixi 星图与尺度跃迁演出。
- `src/game/clusterData.ts`、`src/game/clusterEngine.ts`：24 节点星团数据、命令合法性、经济、统一路线、进度与确定性哈希。
- `src/workers/clusterSim.worker.ts`：星团层 10Hz 权威时钟、玩家命令与文明大脑指令编译。
- `src/game/galaxyData.ts`、`src/game/galaxyEngine.ts`：文明镜像、星系节点、理念场、战团、对手姿态、终局和确定性哈希。
- `src/workers/galaxySim.worker.ts`：星系层 10Hz 时钟、玩家终局命令与异源统一大脑姿态编译。
- `src/brain/`：浏览器与服务器共享的观察、战略指令与审计协议。
- `src/image/`：物种蓝图到角色 IP / 动作序列的受控请求、迁移与离线回退协议。
- `server/index.ts`：模型网关 BFF、Zod 边界校验与规则回退。
- `server/authority.ts`：长期 AI 托管、不可变事件档案、PVP 命令重放与服务端签名规则。
- `server/config.ts`、`server/ark.ts`：生产环境校验与 Ark 结构化/图片客户端。
- `server/assets.ts`、`server/authorityStore.ts`：TOS 资产写入、角色动作图集与 PostgreSQL/内存权威存储适配器。
- `database/migrations/001_authority_state.sql`：PostgreSQL 权威快照与资产目录表定义。
- `src/game/species.ts`、`src/game/turnEngine.ts`、`src/game/eventLog.ts`：确定性物种、回合和权威事件规则。
- `src/game/persistence.ts`：版本化 IndexedDB 存档。
- `public/assets/`：已压缩的 WebP 美术资源。
- `plans/`：玩法与技术蓝图。
