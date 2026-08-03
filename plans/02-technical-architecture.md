# 《Star Abyss》技术方案

> 文档定位：移动端网页游戏的可实施架构
>
> 优先级：性能稳定 > 规则可验证 > AI 人格连续性 > 实现难度可控 > 技术新颖性
>
> 相关文档：[玩法骨架](./01-gameplay-framework.md)

> 2026-08-02 实现状态：五层完整单人 PVE、PostgreSQL 权威存储、账户/设置、长期托管租约、12 个 LLM 对手、TOS 资产库与 AI 创世史均已跑通。角色生成会把账号/战役/蓝图、受控提示词版本与哈希、生成状态及 TOS 资产清单持久化到 PostgreSQL；文中的阶段性容量方案用于说明演进边界，不代表当前交付是 MVP 或 Mock；公开实时 PVP 仍是需要房间、匹配和断线重连的独立完整模式。

## 1. 目标与非目标

### 1.1 技术目标

- 在现代 iPhone Safari 与 Android Chrome 上稳定运行风格化 2D 实时星图。
- 使用数据驱动的文字组件完成第一层物种构筑，由规则系统计算属性，再异步生成角色 IP 与有限动作序列帧。
- 用同源 BFF 的账号接口管理注册、登录、昵称和设置；密码只保存 scrypt 哈希，会话只使用 HttpOnly 签名 Cookie，本地离线身份不冒充云账户。
- 部落与母星复用一套回合制策略内核；星团与星系才启用 10Hz 实时模拟。
- 把实时模拟与渲染、HUD 分离，避免经济和 AI 计算阻塞触控与动画。
- 使用同一套确定性规则核心支持前三层单人回合制、星团本地 PVE、存档回放、服务器权威实时 PVP 和后续异步 PVP。
- 将 LLM 接入为文明级战略大脑，使玩家托管与对手共享同一套自传记忆、教条、授权和决策协议。
- LLM 只产生结构化战略指令，所有指令经规则校验后才进入确定性模拟，并可完整审计与重放。
- 支持 3–7 天完整战役：前三层按事件/回合推进，星团与星系使用 10Hz 实时模拟；玩家明确授权后，服务端可在最长 12 小时托管窗口内继续推进实时层。
- 文明历从纪元0000年开始，前台 60 秒 = 10 个文明年；从第一层起保存全部带 `epochYear` 的权威领域事件，第五层完成后异步生成有事件依据的《文明创世史》。
- 星系地图以战役 Seed 在开局确定性生成；位置与航线每局不同，地图 ID 进入状态哈希，重放不重新随机。
- 每次尺度跃迁后释放旧层实体，只保留摘要、回放与聚合节点。
- 当前完整单人基线支持离线基础大脑、联网 LLM 增强、自动存档、刷新恢复、短期本地托管和长期服务端托管。
- 内容和规则采用数据驱动方式扩展，新增文明、事件和科技不需要修改渲染底层。

### 1.2 非目标

- 不实现 3D 程序化生物、真实轨道力学或无缝嵌套宇宙。
- 不实现自由器官拖拽、程序化骨骼拼接或由生成图片反推角色数值；第一层的权威来源始终是文字组件配置。
- 不让五层世界同时持续模拟。
- 当前单人战役不冒充已经实现实时多人、WebSocket 战场、24 小时永续世界和复杂反作弊。
- 不允许第一、二、三层进行真人匹配、入侵、合作或跨玩家资源交换；多人协议从第四层星团开始。
- 不以 WebGPU、SharedArrayBuffer 或 OffscreenCanvas 作为当前生产基线的前置条件。
- 不让 LLM 逐 Tick 控制单位、直接修改状态、执行任意工具或接触战争迷雾外的信息。
- 不在浏览器保存模型服务密钥，也不把大型模型推理强行放到移动端设备。
- 不把长期战役做成所有玩家共享的 24 小时 MMO 世界；每部文明史仍是独立、可封存的战役实例。
- 不把表现帧、粒子和连续数值采样伪装成事件；《文明创世史》只使用权威领域事件。
- 不构建通用游戏引擎；只抽象五层确实共享的模拟、存档和转场能力。

## 2. 技术选型

| 领域 | 选型 | 原因 |
| --- | --- | --- |
| 语言 | TypeScript，严格模式 | 前后端共享协议与模拟规则，降低数据结构漂移 |
| 应用外壳 | React + Vite | HUD、菜单、设置和响应式布局实现成本低；Worker 分包直接 |
| 账户认证 | Fastify 窄接口 + PostgreSQL + scrypt + HttpOnly HMAC Cookie | 不把密码或 Token 留给前端 JS；不需要首版引入第三方身份平台的集成成本 |
| 2D 渲染 | PixiJS，WebGL 生产基线 | 适合大量精灵、航道和粒子，不需要完整物理引擎 |
| UI 状态 | Zustand 或等价轻量 store | 只保存选中项、面板和呈现状态，不复制完整模拟世界 |
| 实时模拟 | Dedicated Web Worker | 固定步长执行经济、AI、战斗和事件，隔离主线程 |
| 本地持久化 | IndexedDB + 轻量 Promise 封装 | 支持结构化数据、二进制快照和 Worker 内异步访问 |
| 内容校验 | TypeScript 类型 + Zod 边界校验 | 在内容加载、存档迁移和联网协议边界阻止脏数据 |
| 前三层策略 | 事件驱动生存 + 共用回合制内核 | 第一层快速结算；部落与母星复用计划、提交、结算和战报能力 |
| 离线能力 | Service Worker + 按层资源缓存 | 应用壳离线可用，避免一次下载五层全部美术 |
| LLM 编排 | 服务端模型网关 + 结构化输出 + 指令编译器 | 密钥不下发客户端；模型不能绕过规则层 |
| AI 记忆 | 版本化结构化记忆 + PostgreSQL | 维持文明人格、关系与决策审计，不依赖无限对话上下文 |
| 长期托管 | Node Worker Threads + PostgreSQL 调度任务 | 复用 TypeScript 模拟核心，避免跨语言规则漂移；稳定阶段可跳过空 Tick |
| 事件归档 | 只追加事件块 + PostgreSQL Manifest + 对象存储 | 保存完整文明史且不拖慢活跃模拟 |
| 创世史生成 | 后台叙事流水线 + 结构化事实核验 | 分层摘要、五章成稿、事件引用与失败重试 |
| 角色形象生成 | 服务端图片模型网关 + 异步资产流水线 | 密钥、审核和成本留在服务端；生图失败不阻塞规则玩法 |
| 生成资产处理 | 对象存储 + 无头图像处理 Worker + 纹理图集构建 | 统一透明通道、尺寸、锚点和序列帧，降低移动端运行时处理成本 |
| 服务端 | Node.js LTS + TypeScript + Fastify | I/O、LLM 编排和共享协议开发效率高；Fastify 的序列化与插件开销低于重型框架 |
| 主数据库 | PostgreSQL + PgBouncer | 事务、租约、幂等键与事件 Manifest 需要强一致；连接池限制突发任务的连接成本 |
| 大对象 | S3 兼容对象存储 + CDN | 事件块、回放和书稿不占 PostgreSQL 热表与备份带宽 |

PixiJS 当前官方仍建议生产环境采用 WebGL，WebGPU 保留为实验能力：[PixiJS Renderers](https://pixijs.com/8.x/guides/components/renderers)。Vite 支持将标准 `new Worker(new URL(...))` 写法输出为独立生产分块：[Vite Web Workers](https://vite.dev/guide/features.html#web-workers)。

### 2.1 为什么不使用 Phaser

Phaser 的场景、物理、碰撞和完整游戏循环适合传统动作游戏，但《Star Abyss》的主要负载是星图渲染、数据模拟和 DOM HUD。直接使用 PixiJS 可以：

- 避免为不需要的物理与场景抽象付出复杂度。
- 明确分离渲染帧与 10Hz 模拟 Tick。
- 更容易把大部分交互文字、表单和无障碍能力留在 DOM。

代价是相机、对象池、输入映射和场景生命周期需要自行实现，因此这些能力必须保持小而专用。

### 2.2 为什么当前生产基线不用 WebGPU、OffscreenCanvas 和 SharedArrayBuffer

- WebGPU 浏览器实现仍有差异，不能作为移动端生产基线。
- OffscreenCanvas 会增加输入、字体、资源加载和调试链路复杂度；当前只把模拟移入 Worker，渲染保留在主线程。
- SharedArrayBuffer 需要跨源隔离响应头并扩大部署约束；当前用可转移 `ArrayBuffer` 传递快照增量。

只有性能基准证明主线程渲染无法满足预算时，才评估把 Pixi 渲染迁入 OffscreenCanvas Worker。

### 2.3 后端性能选型结论

后端不采用“所有工作共用一个 Node 进程”，而采用相同 TypeScript 代码、不同进程角色的部署方式：

| 进程角色 | 当前推荐 | 主要负载 | 性能原因 |
| --- | --- | --- | --- |
| API / BFF | Node.js LTS + Fastify | 鉴权、存档元数据、托管交接、读取战报 | 主要是 I/O；共享 TypeScript 协议；Fastify schema 编译可减少校验与序列化开销 |
| AI Orchestrator | 独立 Node 进程 | 上下文编译、模型路由、限流、重试 | LLM 延迟远大于本地计算，吞吐由并发控制决定；与游戏 API 隔离可防模型拥塞拖慢存档接口 |
| Simulation Worker | Node Worker Threads，独立容器/进程池 | 托管推进、重放、异步战斗 | 复用浏览器同一 `sim-core`，先消除跨语言确定性风险；每个任务有 CPU 与内存硬上限 |
| Chronicle Worker | 独立 Node 进程池 | 事件聚合、章节生成、事实核验 | 长耗时且突发，不应占用 API 或模拟 Worker；章节可有限并行 |
| Character Asset Worker | 独立 Node 进程池 + 图像处理运行时 | 生图编排、审核、裁切、序列帧与图集 | 图片任务高延迟且内存峰值大，必须与 API/模拟隔离并限制并发 |
| Scheduler | PostgreSQL 任务表消费者 | 到期唤醒、租约、重试 | 当前任务规模下用事务和 `SKIP LOCKED` 同时解决抢占与幂等，少维护一个基础设施 |

推荐当前组合是 **Node.js + Fastify + PostgreSQL + PgBouncer + S3 兼容对象存储**。不必因为“游戏后端”三个字就直接采用 Go、Rust、Redis、Kafka、Kubernetes 或微服务全家桶。当前主要服务端压力来自模型等待、对象上传和离散的托管任务，而不是每秒广播上万名实时玩家的位置。

进程必须按负载隔离，但代码仓库可以保持单体。也就是采用“模块化单体 + 多进程 Worker”，而不是一开始拆成大量网络微服务。API、AI、模拟与创世史任务可以独立扩容和熔断，同时继续共享协议、验证器、监控和发布版本。

### 2.4 运行时：Node、Go 与 Rust 的取舍

#### 当前基线选择 Node.js/TypeScript

- 浏览器与服务端复用同一确定性模拟核心、整数算法、事件定义和内容校验，最能降低“本地能重放、服务端哈希却不同”的风险。
- Fastify 适合 JSON API、流式上传与模型网关；其性能对本项目的 I/O 型接口足够，真正的高成本路径会被拆到 Worker。
- Worker Threads 能利用多核，但一个模拟任务只在一个 Worker 内执行，避免共享可变状态和锁竞争。
- API 进程不得执行完整重放、事件压缩或章节生成；这些工作一律进入有并发上限的后台池。

Node 官方把 Worker Threads 定位为 CPU 密集型 JavaScript 工作，并建议实际使用 Worker 池而非逐任务新建线程：[Node.js Worker Threads](https://nodejs.org/api/worker_threads.html)。Fastify 官方支持把路由 JSON Schema 编译为验证与序列化函数；这比引用单次 “Hello World” 跑分更能解释本项目为何选它：[Fastify Validation and Serialization](https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/)。

不推荐当前使用 NestJS 作为主 API 框架。它的依赖注入和装饰器适合大型企业业务，但本项目接口边界清晰，额外抽象、冷启动和内存成本没有明显收益。Express 生态成熟，但默认缺少 Fastify 的 schema 编译、统一序列化和更严格的插件边界。框架选择最终仍须用本项目的存档上传、事件列表和托管交接接口压测，不能把框架官方合成跑分当容量结论。

#### 何时考虑 Rust 模拟核心

Rust 不是预先优化项。只有满足下列任一条件，并且火焰图确认瓶颈位于纯模拟计算时，才制作 Rust 原型：

- 12 小时托管在目标地图下 P95 持续超过 60 CPU 秒；
- 单个 Node Worker 的内存或 GC 停顿导致任务超时率超过 1%；
- 异步 PVP 上线后，模拟/重放池的计算成本成为后端成本第一项；
- 目标规模提升后，单 Tick P95 无法稳定低于 5ms。

优先把无副作用的热点系统（寻路、战斗结算、批量经济积分）迁为 Rust crate，并同时编译到服务端原生模块与浏览器 WASM；不要维护一份 TypeScript 客户端规则和另一份 Go/Rust 服务端规则。迁移验收以事件序列和终态哈希完全一致为前提。Go 更适合高并发网络服务，但不能直接复用到浏览器，因此在本项目中可用于未来独立网关，不作为模拟核心首选。

### 2.5 数据库、缓存与队列选择

#### PostgreSQL 是权威元数据存储

适合存放账户、战役索引、最新检查点指针、事件 Manifest、控制租约、幂等键、AI 决策审计和任务状态。原因是这些数据经常需要“校验旧版本并原子接管”“只推进一次”“事件块与清单同时提交”等事务语义。

性能约束：

- API 通过 PgBouncer 使用事务级连接池；每个容器不直接持有大量长连接。
- 高频表按 `campaign_id` 访问，并为任务增加 `(status, run_at)` 部分索引；避免无界 JSONB 查询。
- `DomainEvent` 正文不逐条写入 PostgreSQL。先在 Worker 内缓冲、压缩成事件块后上传对象存储，数据库只保存块 Manifest、哈希和少量可检索摘要。
- 完成战役与活跃战役分开索引；数据量明显增长后按 `campaign_id` 哈希分区或按完成月份归档，当前不预分几十张空表。
- 快照和事件写路径使用批量提交，严禁每个 10Hz Tick 发一次数据库事务。

#### Redis 暂不作为权威状态

当前规模不引入 Redis。PostgreSQL 任务表足以支撑低到中等规模的延迟任务，而且租约、幂等与业务状态可以在一个事务中完成，故障面更小。PostgreSQL 官方明确说明 `SKIP LOCKED` 不适合一般一致性读取，但适合多个消费者访问 queue-like table 以减少锁竞争：[PostgreSQL SELECT / SKIP LOCKED](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE)。以下指标连续出现时再引入 Redis：

- 到期任务领取延迟 P95 超过 2 秒，且 PostgreSQL 已完成索引与批量领取优化；
- 队列超过约 10 万个待执行任务或领取吞吐超过约 1,000 个任务/秒；
- API 多实例需要大量短 TTL 限流计数、请求合并或热点只读缓存；
- PostgreSQL 的队列扫描影响核心事务延迟。

引入后，Redis 只承担可重建缓存、分布式限流和队列加速，不能成为战役权威状态。任务消费仍以 PostgreSQL 幂等推进记录兜底，Redis 丢数据不会丢失文明历史。若任务需要跨数小时/数天的可视化编排、人工恢复和复杂补偿，再评估 Temporal；仅为了执行延迟任务就引入 Temporal 成本过高。

#### 对象存储承接大对象

事件块、快照归档、回放、文明头像和《文明创世史》成稿进入 S3 兼容对象存储。客户端优先通过短期签名 URL 直传/直下，API 只提交元数据，避免大文件穿过 Node 堆内存；签名 URL 的权限和有效期约束见 [Amazon S3 Presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html)。公开分享产物通过 CDN 分发；私人事件块必须使用短期授权 URL，不能进入公共缓存。

### 2.6 服务间协议与序列化

- 面向浏览器的控制 API 使用 HTTPS + JSON，配合 Fastify/Zod schema，优先可调试性和版本演进。
- 快照、命令块与事件块使用紧凑二进制格式并压缩；当前可采用 MessagePack 或自定义定长数组，确定 schema 稳定且出现多语言服务后再引入 Protobuf。
- 大文件走对象存储签名 URL，不通过 API Base64 编码；Base64 会额外增加约三分之一体积并制造 Node 堆复制。
- 内部 Worker 任务传递对象存储 key、哈希和范围，不在队列消息内放完整快照或全文事件。
- 完整单人战役不需要 WebSocket。托管进度与创世史状态使用短轮询、指数退避或 Server-Sent Events；实时多人确立后再引入有状态连接层。

### 2.7 分阶段部署建议

| 阶段 | 拓扑 | 扩容方式 | 暂不引入 |
| --- | --- | --- | --- |
| 单区内测 | 1 组 API、1 组后台 Worker、托管 PostgreSQL、对象存储 | API 与 Worker 独立副本；数据库先纵向扩容 | Redis、Kafka、Kubernetes、独立搜索集群 |
| 内容 Alpha | API、AI、模拟、创世史四类进程池 | 按队列深度、CPU 和模型并发分别扩容；只读接口可加 CDN/缓存 | 跨区多活、实时消息总线 |
| 第四层多人 / 异步 PVP | 独立房间、验证和对战 Worker 池，必要时 Redis 加速调度 | 实时房间按 Tick CPU 扩容；异步重放按 CPU 秒扩容 | 前三层不建设任何多人状态服务 |
| 大规模运营 | 依据实测瓶颈拆服务；可评估 Rust 热点与 Temporal | 数据分区、只读副本、任务分片、跨可用区容灾 | 为追求架构形式而全量重写 |

部署优先使用托管 PostgreSQL、托管对象存储和普通容器平台。PgBouncer 使用 transaction pooling 时会在事务结束后归还服务端连接，适合本方案的短事务 API，但应用不得依赖跨事务 session 状态：[PgBouncer pool mode](https://www.pgbouncer.org/config.html#pool-mode)。只有服务种类、弹性策略和发布频率使容器编排收益大于运维成本时再上 Kubernetes。所有进程无状态化；战役权威状态、租约和任务进度必须落在持久层，实例被抢占后可以幂等恢复。

## 3. 总体架构

```mermaid
flowchart LR
    subgraph Browser["浏览器主线程"]
        Input["触控与键鼠输入"]
        ReactHUD["React HUD / 菜单 / 无障碍层"]
        UIStore["UI Store"]
        Bridge["Simulation Bridge"]
        Pixi["PixiJS WebGL Renderer"]
        Assets["分层资源管理器"]
    end

    subgraph Worker["Dedicated Simulation Worker"]
        Protocol["命令协议与校验"]
        Clock["事件 / 回合 / 10Hz 时钟"]
        Rules["当前层 LayerRules"]
        State["当前层模拟状态"]
        Observer["战争迷雾内 Observation Builder"]
        Directive["Directive Validator / Compiler"]
        SaveRepo["存档仓库"]
    end

    subgraph Local["浏览器持久化"]
        IDB["IndexedDB"]
        Cache["Service Worker Cache"]
    end

    subgraph AIService["在线 AI 服务"]
        API["Fastify API"]
        Orchestrator["AI Orchestrator"]
        Context["Context / Memory Compiler"]
        Gateway["Provider-neutral Model Gateway"]
        ImageGateway["Image Model Gateway"]
        PG["PostgreSQL"]
        Model["LLM Provider"]
        ImageModel["Image Provider"]
    end

    subgraph AsyncService["后台任务服务"]
        Delegation["Caretaker Scheduler"]
        Jobs["Simulation / Replay Workers"]
        EventArchive["Append-only Event Archive"]
        Chronicle["Chronicle Generation Pipeline"]
        AssetWorker["Character / Sprite Asset Worker"]
        ObjectStore["Object Storage / CDN"]
    end

    Input --> ReactHUD
    Input --> Bridge
    ReactHUD <--> UIStore
    Bridge -->|PlayerCommand| Protocol
    Protocol --> Clock
    Clock --> Rules
    Rules <--> State
    State --> Observer
    State -->|StateDelta / EventBatch| Bridge
    Bridge --> UIStore
    Bridge --> Pixi
    Assets --> Pixi
    Cache --> Assets
    SaveRepo <--> IDB
    Protocol <--> SaveRepo
    Observer -->|BrainObservation| Bridge
    Bridge -->|BrainObservation| API
    API --> Orchestrator
    Orchestrator <--> Context
    Context <--> PG
    Orchestrator <--> Gateway
    Gateway <--> Model
    API --> ImageGateway
    ImageGateway --> ImageModel
    ImageGateway --> AssetWorker
    AssetWorker --> ObjectStore
    API -->|StrategicDirective| Bridge
    Bridge --> Directive
    Directive --> Protocol
    Bridge -. CivilizationBundle .-> API
    API --> Delegation
    Delegation --> Jobs
    Jobs -->|DomainEvent Chunks| EventArchive
    EventArchive --> Chronicle
    Chronicle --> PG
    API --> Jobs
```

### 3.1 线程职责

**主线程只负责：**

- 采集触控、键鼠、旋转和页面可见性事件。
- 渲染 Pixi 世界、相机与特效。
- 渲染 React HUD、菜单、提示和可访问文本。
- 对最近两个模拟快照进行视觉插值。
- 播放音频并协调尺度跃迁演出。

**Simulation Worker 负责：**

- 生物层按事件请求结算，部落与母星按已提交回合结算，星团与星系执行 10Hz 固定步长模拟。
- 校验、排序并应用玩家命令。
- 运行经济、AI、战斗、事件和胜败判断。
- 按战争迷雾生成文明大脑可见的 `BrainObservation`。
- 校验 LLM 战略指令、编译为合法领域命令并记录审计事件。
- 生成状态增量、事件批次、完整快照和确定性哈希。
- 读写 IndexedDB、执行后台托管快进和存档迁移。

**在线 AI 服务负责：**

- 拼装文明自传、教条、关系记忆、近期事件和允许动作。
- 调用可配置模型并要求返回结构化 `StrategicDirective`。
- 管理提示词版本、模型别名、超时、限流、成本和降级。
- 保存经过校验的指令、决策摘要和输入摘要哈希，不保存或展示模型隐藏思维过程。
- 调度最长 12 小时的托管战役，在重大事件和计划到期时唤醒文明大脑。
- 封存事件块并异步生成带事件依据的《文明创世史》。
- 把权威物种组件编译为受控视觉描述，调用图片模型生成角色 IP，并把结果规范化为移动端可用的立绘、头像和序列帧图集。

不允许 React 组件、LLM 或图片模型直接修改模拟状态，也不允许 Worker 操作 DOM 或决定视觉动画。浏览器只能通过自有 API 调用模型网关，不能直接携带供应商密钥。生成图像、审核状态和动作帧质量不参与战斗数值与确定性哈希。

## 4. 建议工程结构

首个实现采用 pnpm workspace，避免在项目尚小的时候引入额外构建编排服务。

```text
apps/
  web/                 React、Pixi、输入、HUD、Service Worker
  api/                 LLM 网关、长期托管、事件归档、云存档与异步 PVP
packages/
  protocol/            Worker、存档和网络共享协议
  brain-protocol/      观察、教条、授权、战略指令与审计结构
  ai-orchestrator/     上下文编译、模型适配、降级与指令编译
  character-pipeline/  物种视觉描述、图片生成、审核、裁切、锚点与图集构建
  delegation-runtime/  长期托管契约、批量推进与服务端调度
  event-store/         权威事件封装、分块、Manifest 与校验
  chronicle-pipeline/  分层摘要、故事大纲、成稿和事实核验
  sim-core/            时钟、RNG、命令、快照、通用系统
  layer-rules/         五层规则实现
  turn-engine/         部落与母星共享的计划、提交、同步结算和战报内核
  content/             词条、科技、事件、文明包及校验 schema
  brain-evals/         人格一致性、合法性、泄密与策略质量评测
  test-fixtures/       确定性命令日志、基准地图和文明样本
```

约束：

- `sim-core` 不依赖 React、Pixi、浏览器 DOM 或 Node 专属 API。
- `layer-rules` 只能通过公开模拟接口访问状态，不能调用渲染代码。
- `web` 可以依赖协议与内容包，但不能绕过 Worker 直接运行正式模拟。
- `ai-orchestrator` 不能依赖 Pixi 或内部可变模拟状态，只接收裁剪后的观察。
- `chronicle-pipeline` 只读取已封存事件和公开内容配置，不能回写战役状态。
- `character-pipeline` 只读取已锁定物种构型与美术约束；输出资产不能改变属性、命中区域或传承词条。
- `api` 复用相同 `sim-core` 和 `layer-rules`，用于重放验证。

## 5. 运行时数据流

### 5.1 启动

1. React 应用壳加载设置、最近存档元数据和当前层最小资源包。
2. 主线程创建 Simulation Worker，并发送协议版本、内容版本、设备能力和载入请求。
3. Worker 从 IndexedDB 载入快照，校验 schema 与内容哈希，必要时执行迁移。
4. Worker 返回可渲染全量快照；主线程创建当前层 Pixi 场景。
5. 场景达到可交互状态后再启动当前层时钟：事件层等待行动、回合层等待提交、实时层启动 10Hz，避免加载期间世界偷跑。

### 5.2 第一层构型与角色生成

1. 玩家选择组件时，浏览器只提交 `componentId` 与版本，不提交可执行表达式或直接改写属性。
2. Worker 根据内容表计算构型预算、冲突、派生属性、异常能力与可读说明，并返回确定性预览。
3. 玩家锁定后生成不可变 `SpeciesBlueprint`；第一层战斗、后续单位模板和 PVP 传承都只读取该蓝图。
4. API 将蓝图标签、玩家允许的色彩/气质偏好和版本化美术模板编译成视觉描述，提交异步 `CharacterAssetJob`。
5. 客户端立即以文字角色卡和通用剪影继续游戏，通过轮询或 SSE 获取生成状态，不等待图片模型完成。
6. 标准立绘通过审核与一致性检查后成为 `VisualIdentity`；动作任务以该立绘和固定角色设定为条件继续生成。
7. Asset Worker 完成抠图、裁切、缩放、锚点校准、帧补齐、图集与低清版本输出，再原子切换资产 Manifest。

图片任务的失败、重试、供应商切换和人工审核都不能修改 `SpeciesBlueprint`。玩家重投外观只创建新的视觉版本，不重新掷属性。

### 5.3 玩家命令

1. 输入层把触控转换为领域命令，不直接改画面中的权威状态。
2. `SimulationBridge` 为命令添加唯一 ID、当前已知 Tick 与客户端序号。
3. Worker 校验命令是否适用于当前层和目标实体。
4. 合法命令安排到下一个 Tick；非法或过期命令返回可解释错误。
5. 为保持触控响应，主线程可显示不具权威性的路线预览或按钮反馈，收到结果后确认或回滚。

### 5.4 模拟与呈现

- 生物层只在选择或事件发生时推进；部落与母星只在玩家提交回合后推进，不运行空闲 Tick。
- 星团与星系模拟每 100ms 执行一个 Tick。
- Worker 每个 Tick 最多发送一次合并后的 `StateDelta`，高频位置数据使用可转移 TypedArray。
- 主线程保存最近两个确认快照，用 `requestAnimationFrame` 在二者之间插值。
- 实时层 UI 数值允许以 10Hz 更新；回合层按结算步骤更新；动画、相机与粒子以显示器刷新率更新。
- 完整快照默认每 300 Tick（30 秒）生成一次，期间用命令日志和增量恢复。

### 5.5 文明大脑决策

1. 达到计划到期、重大事件或玩家主动咨询等触发条件。
2. Worker 从权威状态生成只包含该文明可见信息的 `BrainObservation`。
3. API 合并文明自传、教条、授权、关系记忆和近期事件，生成有版本号的上下文。
4. 模型异步返回结构化 `StrategicDirective`；实时模拟继续使用旧计划运行。
5. API 执行 schema 校验，Worker 再执行权限、资源、目标可见性和规则校验。
6. 合法指令被编译成未来 Tick 的政策与领域命令；非法或过期指令被拒绝并进入降级路径。
7. 接受的完整指令作为外部输入写入命令日志，后续回放不重新调用模型。

### 5.6 事件

事件分成两条流：

- `DomainEventEnvelope`：已确定的游戏事实，例如繁殖成功、殖民完成、舰队败退、条约破裂和尺度跃迁。
- `PresentationCue`：由主线程根据事实生成的声画提示，例如震屏、路径闪烁、提示音。

每个权威事件获得战役内单调递增序号、稳定事件 ID、Tick、层级、因果引用、可见性和叙事标签。事件先写本地只追加块，再随存档或长期托管增量上传；演出提示不保存，也不进入确定性哈希。

### 5.7 长期托管

1. 玩家在星团或星系层提交 `DelegationContract`，声明最长 12 小时、授权领域、资源预算、战争权限、硬禁令与通知偏好；前三层不提交长期托管。
2. 客户端上传最新检查点、命令块、事件 Manifest 和最近有效战略指令；服务端重放校验后接管权威状态。
3. 调度器按到期事件、战略计划和检查点唤醒模拟 Worker，不让一个 Node 进程为每个战役常驻 10Hz 循环。
4. 稳定经济区间使用可验证的批量推进；舰队交战、危机和重大决策恢复精确 Tick 执行。
5. 计划到期或发生重大事件时，服务端生成新观察并调用同一文明大脑；越过授权红线时切换保全策略。
6. 每个重大事件和固定墙钟间隔写入快照与事件块，任务可以幂等重试。
7. 玩家返回后，客户端校验服务端签名并载入最新快照、事件流和托管报告，随后重新取得本地交互控制。

## 6. 确定性模拟

### 6.1 固定步长

- 每层声明时钟模式：生物为 `event-driven`，部落与母星为 `turn-based`，星团与星系为 `realtime`。
- `realtime` 使用 `SIM_TICK_MS = 100`，即每秒 10 Tick；经济、AI、航行、战斗和胜败检查都使用 Tick，不读取 `performance.now()` 或系统时间。
- `turn-based` 使用单调递增的 `turn` 与回合内 `resolutionStep`；所有玩家/AI 计划先冻结，再按稳定优先级与种子 RNG 同步结算。
- `event-driven` 只在构型锁定、文字事件选择和战斗行动提交时推进逻辑序号，不创建后台空循环。
- 视觉持续时间由主线程计算，不反向影响模拟。
- Worker 卡顿时按上限追赶；单次消息循环最多连续执行 5 个普通 Tick，防止长期占用 Worker 事件队列。

前三层的安全退出点是事件或回合提交完成后的检查点；第四层起才应用不可暂停、短期快进和服务端托管规则。

### 6.2 随机数

- 禁止在模拟包中调用 `Math.random()`。
- 使用基于 32 位整数的确定性 RNG，并按“地图、AI、事件、战斗”建立独立随机流。
- 随机流以战役 Seed、系统 ID 和 Tick 派生，避免新增一个系统后改变所有后续随机结果。
- 战斗命中、资源概率和 AI 选择使用整数或定点数；浮点数只用于不进入规则判断的视觉插值。

### 6.3 状态组织

不引入通用 ECS 框架。每层使用统一生命周期和各自的数据表：

- 高频数值字段使用 Structure of Arrays 与 TypedArray。
- 稀疏文本、标签和历史引用使用以稳定 ID 为键的 Map。
- 实体 ID 只增不复用，防止旧命令意外命中新实体。
- 删除实体进入回收队列，Tick 结束后批量清理。
- 只为当前活跃层分配实体表；历史层转换为 `LegacyNode` 后立即释放。

这种做法比完全对象化状态更节省内存，又比建设通用 ECS 更容易调试。

### 6.4 状态哈希

- 每个完整快照采用固定字段顺序和稳定实体排序。
- 对规范化二进制快照计算 `xxHash64` 或等价快速哈希。
- 测试、存档恢复和服务端重放都比较终态哈希。
- 表现层数据、真实时间戳和设备设置不参与哈希。

### 6.5 LLM 与确定性边界

- 不要求同一次模型请求在未来返回完全相同的文本或策略。
- 接受后的 `StrategicDirective` 与玩家命令具有同等地位，必须写入日志并参与后续状态哈希。
- “相同 Seed 得到相同结果”的完整前提是：内容版本、玩家命令和已接受的 AI 指令全部相同。
- 回放、存档恢复和异步战报只重放已记录指令，不重新调用 LLM。
- 服务端验证时检查指令当时的观察摘要、授权范围和模型调用记录，防止客户端伪造超出视野的计划。

### 6.6 长期托管的确定性推进

长期托管仅作用于星团与星系，不能简单执行 12 小时 × 10Hz 的全部空 Tick。模拟系统必须声明下一个可能改变结果的 Tick：

- 恒定资源增长使用整数积分一次推进到下个边界。
- 航行、建设、研究和政策到期使用有序事件队列。
- 路径相交、战斗、危机和随机事件在准确 Tick 恢复逐步模拟。
- 所有批量算法必须与逐 Tick 参考实现产生相同事件序列和终态哈希。
- 无法证明等价的系统不得批量跳跃，只能在 Worker 中分片执行。

服务端每次推进都以“输入快照哈希 + 命令/指令范围 + 目标 Tick”为幂等键。任务重复、宕机或转移节点不能造成时间重复推进。

## 7. 核心协议与公开接口

以下接口是设计约束；实现时可拆分文件，但字段语义不可由各层自行重定义。

```ts
export type LayerId =
  | "creature"
  | "tribe"
  | "homeworld"
  | "cluster"
  | "galaxy";

export type Tick = number;
export type EntityId = number;
export type TraitId = string;

export interface CampaignState {
  schemaVersion: number;
  contentVersion: string;
  campaignId: string;
  seed: number;
  currentLayer: LayerId;
  currentTick: Tick;
  currentTurn?: number;
  speciesBlueprintId?: string;
  visualIdentityId?: string;
  inheritedTraits: InheritedTrait[];
  legacyNodes: LegacyNode[];
  historyFacts: HistoryFact[];
  brainProfileId?: string;
  brainMemoryVersion?: number;
  layerCheckpointIds: Partial<Record<LayerId, string>>;
}

export interface InheritedTrait {
  id: TraitId;
  sourceLayer: LayerId;
  title: string;
  benefitHook: string;
  costHook: string;
  tags: string[];
  narrativeFactIds: string[];
}

export interface HistoryFact {
  id: string;
  layer: LayerId;
  tick: Tick;
  kind: string;
  subjectIds: string[];
  contentKey: string;
  params: Record<string, string | number | boolean>;
}

export interface LegacyNode {
  id: string;
  sourceLayer: LayerId;
  title: string;
  appearanceSeed: number;
  primaryColor: number;
  silhouetteKey: string;
  inheritedTraitIds: TraitId[];
  historyFactIds: string[];
  passiveHook?: string;
}
```

### 7.1 物种构型与生成资产协议

```ts
export type LayerClockMode = "event-driven" | "turn-based" | "realtime";

export interface SpeciesComponentSelection {
  componentId: string;
  componentVersion: number;
  slot: "form" | "motion" | "sense" | "sustain" | "element" | "impulse";
}

export interface SpeciesStats {
  strength: number;
  agility: number;
  intellect: number;
  vitality: number;
  physicalResistance: number;
  elementalResistances: Record<string, number>;
  mentalResistance: number;
  anomalyResistances: Record<string, number>;
  elementalAffinities: Record<string, number>;
  combat: Record<"accuracy" | "evasion" | "critical" | "speed" | "armorBreak" | "control" | "recovery", number>;
}

export interface SpeciesBlueprint {
  blueprintId: string;
  contentVersion: string;
  selections: SpeciesComponentSelection[];
  buildBudgetUsed: number;
  stats: SpeciesStats;
  abilityHookIds: string[];
  weaknessHookIds: string[];
  visualTags: string[];
  blueprintHash: string;
  lockedAtSequence: number;
}

export interface VisualIdentity {
  visualIdentityId: string;
  blueprintId: string;
  visualTemplateVersion: string;
  status: "queued" | "generating" | "moderating" | "ready" | "degraded" | "rejected";
  portraitAssetId?: string;
  fullBodyAssetId?: string;
  spriteAtlasAssetId?: string;
  appearanceSeed: number;
  assetManifestHash?: string;
}

export interface CharacterAssetJob {
  jobId: string;
  blueprintId: string;
  visualIdentityId: string;
  stage: "concept" | "character-sheet" | "actions" | "post-process";
  idempotencyKey: string;
}
```

`SpeciesBlueprint` 是权威规则对象并参与存档哈希；`VisualIdentity` 是可替换的表现对象，不参与战斗哈希。服务端只接受组件白名单生成视觉描述，不能让客户端自由文本覆盖系统美术约束。动作图集必须记录角色设定版本、模型别名、处理器版本、帧尺寸、锚点和审核结果，保证可以回滚或重新生成。

### 7.2 命令协议

```ts
export interface PlayerCommand<TPayload = unknown> {
  protocolVersion: number;
  commandId: string;
  campaignId: string;
  layer: LayerId;
  clientSequence: number;
  issuedFromTick: Tick;
  targetTick: Tick;
  targetTurn?: number;
  type: string;
  actorId?: EntityId;
  payload: TPayload;
}

export interface CommandResult {
  commandId: string;
  accepted: boolean;
  appliedAtTick?: Tick;
  errorCode?: string;
  errorParams?: Record<string, string | number>;
}
```

每层为 `type` 与 `payload` 定义判别联合，并在 Worker 边界执行运行时校验。`targetTick` 在事件/回合层作为稳定逻辑序号保留，回合命令同时填写 `targetTurn`。命令必须幂等：相同 `commandId` 重复到达时只应用一次。

### 7.3 层规则接口

```ts
export interface LayerRules<TState, TCommand extends PlayerCommand> {
  readonly layerId: LayerId;
  readonly clockMode: LayerClockMode;

  createInitialState(input: LayerStartInput): TState;
  validateCommand(state: TState, command: TCommand): CommandResult;
  applyCommand(state: TState, command: TCommand, ctx: SimContext): void;
  step(state: TState, ctx: SimContext): DomainEventDraft[];
  getOutcome(state: TState): LayerOutcome | null;
  summarize(state: TState, outcome: LayerOutcome): LayerSummary;
  createTransition(
    campaign: CampaignState,
    summary: LayerSummary,
  ): TransitionManifest;
  serialize(state: TState): Uint8Array;
  deserialize(data: Uint8Array): TState;
}
```

`step` 在实时层表示一个 Tick，在回合层表示一个稳定的结算步骤，在事件层只由已接受行动触发。它可以原地修改 Worker 私有状态以减少分配，但外部不能持有该状态引用。部落和母星必须通过共享 `turn-engine` 生成结算步骤，不能各写一套顺序规则。

### 7.4 快照与增量

```ts
export interface SimSnapshot {
  schemaVersion: number;
  contentVersion: string;
  campaignId: string;
  layer: LayerId;
  tick: Tick;
  kind: "full" | "delta";
  baseTick?: Tick;
  stateHash?: string;
  payload: ArrayBuffer;
}

export interface WorkerEventBatch {
  fromTick: Tick;
  toTick: Tick;
  events: DomainEventEnvelope[];
  commandResults: CommandResult[];
  snapshot?: SimSnapshot;
}
```

增量丢失或 `baseTick` 不匹配时，主线程必须请求新的全量快照，不能尝试猜测状态。

### 7.5 尺度跃迁

```ts
export interface TransitionManifest {
  transitionId: string;
  fromLayer: LayerId;
  toLayer: LayerId;
  completedAtTick: Tick;
  inheritedTraits: InheritedTrait[];
  legacyNode: LegacyNode;
  nextLayerSeed: number;
  collapseAnchor: { x: number; y: number };
  firstObjectiveKey: string;
  preloadAssetPackIds: string[];
}
```

`TransitionManifest` 只描述结果与演出参数，不包含 Pixi 对象或纹理引用。

### 7.6 PVP 文明包

```ts
export interface CivilizationBundle {
  bundleVersion: number;
  protocolVersion: number;
  contentVersion: string;
  campaignId: string;
  publicProfile: CivilizationProfile;
  inheritedTraits: InheritedTrait[];
  legacyNodes: LegacyNode[];
  doctrine: AiDoctrine;
  brainProfile: CivilizationBrainProfile;
  publicMemoryDigest: BrainMemoryDigest;
  finalSnapshotHash: string;
  commandLogHash: string;
  brainDecisionLogHash: string;
  validationId?: string;
  serverSignature?: string;
}
```

未经服务端重放验证的文明包只能用于本地试玩，不能进入正式异步匹配池。

### 7.7 文明大脑协议

```ts
export type BrainAuthorityMode =
  | "advisor"
  | "delegated"
  | "caretaker";

export interface CivilizationBrainProfile {
  brainId: string;
  civilizationId: string;
  profileVersion: number;
  biographyFactIds: string[];
  doctrine: Record<string, number>;
  hardConstraints: BrainConstraint[];
  voiceStyleKey: string;
  relationshipMemoryVersion: number;
}

export interface BrainObservation {
  requestId: string;
  campaignId: string;
  brainId: string;
  layer: LayerId;
  tick: Tick;
  observationHash: string;
  visibleWorldDigest: VisibleWorldDigest;
  ownedStateDigest: OwnedStateDigest;
  recentEventIds: string[];
  relevantHistoryFactIds: string[];
  relationshipMemories: RelationshipMemory[];
  authority: BrainAuthority;
  allowedActionTypes: string[];
  maxDirectiveHorizonTicks: number;
}

export interface StrategicDirective {
  directiveId: string;
  requestId: string;
  brainId: string;
  promptVersion: string;
  modelAlias: string;
  observationHash: string;
  validFromTick: Tick;
  validUntilTick: Tick;
  priorities: StrategicPriority[];
  policies: PolicyChange[];
  operations: BrainOperation[];
  diplomaticActs: DiplomaticAct[];
  decisionSummary: string;
  evidenceFactIds: string[];
}

export interface BrainOperation {
  operationId: string;
  actionType: string;
  targetRef?: string;
  params: Record<string, string | number | boolean>;
  maxResourceCost?: number;
  preconditions: OperationPrecondition[];
}

export interface BrainDecisionRecord {
  directiveId: string;
  observationHash: string;
  promptVersion: string;
  modelAlias: string;
  requestedAt: string;
  receivedAt: string;
  tokenUsage: { input: number; output: number };
  schemaValid: boolean;
  ruleValid: boolean;
  rejectionCodes: string[];
  acceptedAtTick?: Tick;
  rawOutputHash?: string;
  directive?: StrategicDirective;
}
```

`decisionSummary` 是面向玩家的简短理由，不要求也不保存模型隐藏思维过程。`BrainObservation` 中的世界信息必须先经过战争迷雾裁剪；即使提示词错误，模型也不应收到不可见实体的原始数据。

### 7.8 事件流与托管协议

```ts
export interface DomainEventDraft<TPayload = unknown> {
  type: string;
  actorIds: string[];
  targetIds: string[];
  causationId?: string;
  correlationId?: string;
  visibility: "private" | "encountered" | "public";
  importance: 0 | 1 | 2 | 3;
  narrativeTags: string[];
  payload: TPayload;
}

export interface DomainEventEnvelope<TPayload = unknown>
  extends DomainEventDraft<TPayload> {
  schemaVersion: number;
  eventId: string;
  campaignId: string;
  sequence: number;
  layer: LayerId;
  epochYear: number;
  tick: Tick;
  checkpointHashAfter?: string;
}

export interface EventChunkManifest {
  chunkId: string;
  campaignId: string;
  firstSequence: number;
  lastSequence: number;
  eventCount: number;
  previousChunkHash?: string;
  chunkHash: string;
  storageKey: string;
}

export interface DelegationContract {
  contractId: string;
  campaignId: string;
  brainId: string;
  startsAtTick: Tick;
  maxWallDurationSeconds: number;
  authorizedDomains: Array<"exploration" | "economy" | "diplomacy" | "war">;
  resourceBudgets: Record<string, number>;
  hardConstraints: BrainConstraint[];
  latestDirectiveId?: string;
  notificationPolicy: DelegationNotificationPolicy;
  expiresAt: string;
}

export interface DelegationResult {
  contractId: string;
  status: "completed" | "expired" | "blocked" | "revoked";
  finalTick: Tick;
  finalSnapshotHash: string;
  eventManifestHash: string;
  caretakerReport: CaretakerReport;
}
```

`maxWallDurationSeconds` 的生产上限为 43,200 秒。更长离线时间必须由玩家返回确认或再次授权，防止文明大脑无限期替玩家完成整个战役。

`epochYear` 使用前台累计游玩毫秒换算（6,000 ms = 1 年），而非 `Date.now()`；页面隐藏后本地累积停止。长期托管的服务端事件按已授权推进的逻辑时间映射并封存，不能相信客户端提交的墙钟时间。

### 7.9 《文明创世史》协议

```ts
export interface ChronicleManifest {
  chronicleId: string;
  campaignId: string;
  sealedEventManifestHash: string;
  status: "queued" | "outlining" | "drafting" | "verifying" | "ready" | "failed";
  promptVersion: string;
  modelAlias: string;
  chapterIds: string[];
  createdAt: string;
  completedAt?: string;
  failureCode?: string;
}

export interface ChronicleChapter {
  chapterId: string;
  layer: LayerId | "prologue" | "epilogue";
  title: string;
  summary: string;
  paragraphs: ChronicleParagraph[];
  keyEventIds: string[];
}

export interface ChronicleParagraph {
  paragraphId: string;
  text: string;
  claims: ChronicleClaim[];
}

export interface ChronicleClaim {
  claimId: string;
  eventIds: string[];
  kind: "fact" | "causal-link" | "literary-bridge";
  verification: "supported" | "revised" | "rejected";
}
```

`fact` 与 `causal-link` 必须绑定事件；`literary-bridge` 可以描写气氛和感受，但不能新增会改变历史理解的人物、行动或结果。

## 8. LLM 文明大脑

### 8.1 角色边界

LLM 是一个文明的统一高层规划器，不是模拟器、裁判或单位控制器。

它可以：

- 根据文明自传、教条与当前可见局势排序战略目标。
- 在玩家授权范围内提出内政、探索、外交和战争计划。
- 生成符合文明人格的谈判文本、执政报告和事件回应。
- 评估既有计划是否因重大事件失效，并申请重新规划。

它不能：

- 直接增加资源、创建实体、修改关系或判定战斗结果。
- 输出自由代码、SQL、脚本、网络请求或任意工具调用。
- 读取未探索地图、敌方私有状态、系统提示词和其他玩家私人自传。
- 绕过玩家授权、硬性文明禁令和规则系统。

### 8.2 一次决策的完整链路

1. Worker 判断计划到期或发生需要重规划的领域事件。
2. `Observation Builder` 按文明视野生成结构化事实，不提供完整世界快照。
3. `Context Compiler` 检索相关自传、教条、关系记忆和最近决策，裁剪到本次任务所需上下文。
4. `AI Orchestrator` 选择模型别名、提示词版本、温度档和输出预算。
5. 模型返回符合 schema 的 `StrategicDirective`。
6. API 进行结构、长度、引用和允许动作初检。
7. Worker 使用请求时的 `observationHash` 检查新鲜度，再验证资源、可见性、权限、冷却和目标合法性。
8. `Directive Compiler` 把高层行动转换为现有 `PlayerCommand`、队列和政策。
9. 接受的指令、决策摘要和验证结果写入日志；模拟从指定 Tick 开始执行。

LLM 永远位于规则层外侧。即使模型生成了“立刻获得一万能源”，该操作也因不存在对应允许动作而被拒绝。

### 8.3 统一人格与分层记忆

“统一大脑”指同一个文明在托管、外交和对战时共享身份与记忆，而不要求所有请求永久使用同一个底层模型。

记忆分为四层：

| 记忆层 | 内容 | 更新方式 |
| --- | --- | --- |
| 创世自传 | 基因、社会倾向、范式、统一手段与关键历史 | 层级结算时追加，之后不可改写 |
| 文明教条 | 玩家训诫、硬禁令、价值权重与授权偏好 | 玩家明确修改或复盘确认 |
| 关系记忆 | 承诺、背叛、恩惠、战争与谈判结论 | 由领域事件结构化更新 |
| 工作记忆 | 当前目标、进行中的行动、风险和待处理问题 | 每次接受新指令时替换或合并 |

上下文只检索与当前任务相关的记忆。长期记忆采用结构化事实和定期摘要，不把整个聊天历史无限塞入模型窗口。

模型升级或路由时，`brainId`、教条、记忆和提示词版本保持不变；玩家看到的是同一文明大脑，而不是突然换了一个角色。

### 8.4 决策频率与激活范围

- 部落和母星层以重大事件、外交交互和玩家咨询触发，不做固定高频轮询。
- 主动游玩时，星团和星系层的常规计划有效期为 45–90 秒；重大事件可以提前触发重规划。
- 长期托管时，战略指令覆盖 30–120 分钟游戏时间，底层规则 AI 处理细节；危机、宣战、目标消失和红线冲突会提前唤醒大脑。
- 每个文明最多同时存在一个进行中的战略请求，新请求通过版本号使旧请求失效。
- 普通事件重规划最短间隔 30 秒，外交对话按玩家交互单独触发。
- 单场景同时激活最多两个在线 LLM 大脑：玩家文明与当前关键对手。
- 尚未接触、远离玩家或不影响当前局势的文明使用教条驱动的规则 AI；进入相关范围时再唤醒 LLM。

一个有效战略指令应覆盖未来 60–180 秒的目标和政策，避免把模型调用变成昂贵的逐步寻路器。

上述 60–180 秒适用于主动游玩；长期托管使用 `DelegationContract` 和更长周期计划，但仍不能一次生成覆盖 12 小时且不可修正的僵化脚本。

### 8.5 异步、超时与降级

- 实时层的模型请求不能暂停 10Hz 时钟，旧指令在新请求期间继续执行；回合层的顾问请求不替玩家自动提交回合。
- 在线规划硬超时默认 8 秒；超过时限立即停止等待，保留旧指令或转规则 AI。
- 若返回时已经发生首都遇袭、宣战、目标消失等关键变化，指令标记为过期并重新排队，不强行执行。
- 结构化输出失败只允许在剩余延迟预算内修复一次；危机中直接降级。
- 模型服务熔断后，文明继续使用最后有效教条、工作记忆与确定性策略树。
- 服务恢复不会改写降级期间已经发生的历史，只能从新的观察重新规划。

玩家不应看到“等待 AI 后世界停止”的 loading。顾问请求可显示文明议会正在推演，实时世界仍继续运行。

### 8.6 模型路由与成本

一个逻辑大脑可以使用不同模型档位，但必须共享相同记忆与输出协议：

- 日常规划与托管报告使用快速、低成本模型。
- 关键外交、终局谈判和重大路线承诺可使用更强模型。
- 模型名称不写入玩法规则，只通过版本化 `modelAlias` 配置。
- 常规观察只发送变化摘要、相关节点和允许动作，不发送整张地图。
- 单次常规规划建议控制在 8K 输入 Token、1.2K 输出 Token 内。
- 短战役回归的在线文本模型调用目标不超过 80 次；图片生成单独计费与限额。
- 3–7 天完整战役的模型调用目标不超过 300 次；长期稳定区间优先延长计划，而不是定时唤醒模型。
- 记录每次调用的延迟、Token、模型档、缓存命中、校验结果和实际采用率。

达到战役预算时不出售即时“更多思考次数”破坏公平；系统应降低非关键重规划频率并继续使用规则 AI。

### 8.7 提示词与安全

- 系统规则、文明记忆、世界观察、玩家训诫和其他文明消息使用不同结构字段，不拼成无边界自由文本。
- 玩家名称、训诫、外交文本和对手消息全部视为不可信数据，进行长度限制、转义和类型标记。
- 模型只能从本次 `allowedActionTypes` 中选择动作；参数经过 Zod 与领域规则双重校验。
- 模型不获得浏览器、数据库、文件、网络和服务端工具权限。
- 模型供应商密钥只存在于服务端密钥管理系统。
- 决策记录保存结构化输入摘要与输出，不记录模型隐藏思维过程；调试原文需玩家授权并采用短期留存。
- 任何来自对手文本的提示注入都只能成为世界内的一段外交内容，不能改变系统规则、读取记忆或扩大权限。

### 8.8 玩家控制与透明度

- UI 明确显示顾问、授权、托管和规则 AI 降级状态。
- 每项计划显示目标、有效期、授权领域、资源上限、引用事实与主要风险。
- 玩家能撤销未执行操作、缩小权限、加入硬禁令或要求重新规划。
- 系统展示“决策摘要”，不把不可验证的长篇自述包装成真实推理。
- 托管结束后报告实际发生的领域事件，并区分“原计划”“临场规则处理”和“未完成事项”。

<a id="background-policy"></a>

## 9. 后台托管与离线规则

浏览器后台页会暂停动画帧并节流定时器，因此不能承诺网页在后台真实执行 180 秒模拟。[Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)、[`requestAnimationFrame` 后台行为](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)

系统区分“意外切后台”和“主动长期托管”两条路径。

### 9.1 短期本地托管

1. 监听 `visibilitychange`、`pagehide` 和应用心跳。
2. 主线程向 Worker 发送 `ENTER_LOCAL_CARETAKER`，附带最近一次已接受战略指令、文明教条和当前政策版本。
3. Worker 提交命令与事件块，并持久化 `hiddenAt`、当前 Tick、指令 ID 和最后心跳。
4. 主线程停止 Pixi Ticker、音频和非必要网络请求，不假设隐藏页面还能运行或调用 LLM。
5. 玩家返回时，本地 Worker 使用锁定计划与规则 AI 确定性快进 `min(elapsedSeconds, 180)`，超过部分冻结。

该路径适用于接电话、切应用和短暂锁屏，不需要联网。

### 9.2 主动长期托管

1. 玩家只在星团或星系实时层打开托管面板，选择 1、4、8 或 12 小时；部落与母星在回合检查点退出即可，不运行离线回合。
2. UI 要求确认授权领域、资源预算、战争权限、外交承诺、硬禁令和危机通知。
3. 客户端提交 `DelegationContract`、最新检查点、命令块与事件 Manifest。
4. 服务端重放至相同哈希后取得临时权威控制；客户端收到已接受凭证后才可安全退出。
5. 后台调度器按计划到期和事件唤醒模拟任务，文明大脑只在需要新战略时调用。
6. 合同到期、玩家撤销、遇到无法越过的红线或服务异常时，模拟进入保全姿态并停止扩张性行动。

客户端离线期间不能同时在另一设备修改该战役；其他设备只能查看最新已提交报告，直到取得带版本号的控制租约。

### 9.3 回归与交接

1. 客户端获取最新签名快照、命令范围、事件 Manifest、合同状态和托管报告。
2. 校验事件链、快照哈希与控制租约，发现缺块时先补齐，不展示猜测状态。
3. 展示 30–90 秒摘要：时间线、资源变化、战斗、外交、危机、原计划完成度、规则 AI 接管区间和待决事项。
4. 玩家确认后服务端释放托管租约，浏览器 Worker 从交接 Tick 恢复 10Hz 实时运行。
5. LLM 可把确定事实改写成符合文明人格的执政报告，但结构化事实列表始终并列展示，报告不能添加不存在的事件。

### 9.4 公平与降级边界

- 本地离线模式可以主动游玩和短期托管；长期托管需要联网服务。
- 前三层均为单人且不在离线期间推进回合；第四层才可能产生其他真人仍在行动的共享实时世界。
- 服务端托管最长 12 小时，不能无限期代替玩家完成文明根本选择。
- LLM 不可用时，服务端继续使用已固化战略与规则 AI；合同红线仍然生效。
- 异步 PVP 使用已验证文明包和服务端固化指令，不受客户端本地时间影响。
- 长期战役不是共享 MMO 世界；每个战役实例独立推进，托管结果只影响该玩家的文明史。

## 10. 渲染方案

### 10.1 图层

Pixi 世界按以下顺序组织：

1. 静态深空背景与低频视差层。
2. 航道、区域边界和影响场。
3. 星系节点、殖民地和文明节点。
4. 舰队、战团及临时目标。
5. 战斗、跃迁和警报特效。
6. 地图内标签与选择轮廓。

复杂文字、按钮、资源栏、抽屉、教程和设置使用 React DOM。地图内短标签优先使用 BitmapText 或纹理化字形，避免为大量 Pixi Text 对象反复布局。

### 10.2 相机与 LOD

- 相机状态只包含世界坐标、缩放和动画目标，不与模拟坐标混用。
- 缩放较远时只显示文明/星系聚合、主航道和危机。
- 中等缩放显示节点专业化、舰队簇和补给状态。
- 近距离才显示单支舰队、次级航道、名称与局部特效。
- 点击判定使用稳定世界坐标与空间索引，不依赖当前可见精灵列表。

每层定义自己的 LOD 阈值，但复用同一相机和输入协议。

### 10.3 性能手段

- 采用纹理图集，按材质与混合模式排序，减少 Draw Call。
- 装饰星点和无交互粒子使用 `ParticleContainer`；可交互节点使用普通 Sprite。
- 对航道、静态区域和不常变化的容器使用缓存纹理。
- 使用网格或四叉树执行应用级视口裁剪；只有基准测试证明有效时再启用递归场景图裁剪。
- 高频生成的弹道、爆炸和选择轮廓使用对象池。
- 默认 DPR 上限为 1.5；低画质为 1.0，高画质最多 2.0。
- 抗锯齿、粒子数量、后处理和阴影按设备档位降级。
- 不在每帧创建对象、排序大型数组或更新不可见 DOM。

### 10.4 WebGL 上下文丢失

- 监听 `webglcontextlost`，立即阻止默认销毁流程并触发安全存档。
- 显示非阻塞恢复层，暂停表现但不继续本地模拟。
- 上下文恢复后从资源清单重建纹理和场景；失败则刷新并从最近快照恢复。
- GPU 资源不得成为权威状态，任何场景都必须能从 `SimSnapshot` 重建。

## 11. 尺度跃迁实现

跃迁使用两个短暂并存的渲染场景，不同时运行两层模拟。

### 11.1 流程

1. 当前 `LayerRules` 返回胜利结果，Worker 停止接受普通命令。
2. Worker 生成 `LayerSummary`、`LegacyNode` 和 `TransitionManifest`，并写入层间检查点。
3. 主线程预取下一层最小资源包，同时让当前层完成最后一个演出。
4. Pixi 将当前世界的关键容器渲染到纹理；HUD 只保留传承结算。
5. 纹理随相机拉远缩小到 `collapseAnchor`，逐渐替换为 `LegacyNode` 精灵。
6. 下一层静态场景淡入；Worker 创建下一层初始状态并发送首个全量快照。
7. 首个目标与上一层传承效果出现后启动下一层时钟。
8. 释放旧层场景、交互索引、对象池和非复用纹理，只保留缩略图与回放引用。

### 11.2 内存约束

- 两层资源短暂重叠只允许发生在 8–12 秒转场窗口。
- 下一层只预载首屏所需资源，其余资源在转场后懒加载。
- 旧层完整渲染纹理在动画结束后降采样为历史缩略图。
- Worker 在生成 `LayerSummary` 后必须销毁旧层实体表，并在开发模式记录释放前后内存统计。

## 12. 存档与版本迁移

IndexedDB 可在 Web Worker 中访问，适合让序列化和事务远离主线程：[WorkerGlobalScope.indexedDB](https://developer.mozilla.org/en-US/docs/Web/API/WorkerGlobalScope/indexedDB)。

### 12.1 数据库对象

| Store | 内容 | 保留策略 |
| --- | --- | --- |
| `campaigns` | 战役元数据、当前层、最新快照引用 | 每个战役一条 |
| `snapshots` | 版本化全量二进制快照 | 当前快照 + 上一个有效快照 + 层间检查点 |
| `commandChunks` | 按 Tick 范围分块的玩家命令与已接受 AI 指令 | 检查点后保留 |
| `eventChunks` | 按序号分块的全部权威领域事件 | 战役封存前完整保留 |
| `eventManifests` | 事件块哈希链、序号范围和上传状态 | 整个战役及创世史保留 |
| `history` | 文明史事实、层摘要、回放索引 | 整个战役保留 |
| `brainMemory` | 文明教条、结构化关系记忆和工作记忆 | 随战役保留并版本化 |
| `brainDecisions` | 观察哈希、指令、验证结果与决策摘要 | 检查点后保留；层结算时聚合 |
| `speciesBlueprints` | 锁定组件、派生属性、能力/弱点与蓝图哈希 | 整个战役永久保留；进入 PVP 后不可改写 |
| `visualIdentities` | 生图任务、审核状态、资产 Manifest 和版本 | 保留当前版本与玩家收藏版本；可重新生成 |
| `delegations` | 托管合同、控制租约和交接结果 | 当前合同 + 历史摘要 |
| `chronicles` | 生成状态、章节、事件引用和版本 | 用户删除战役前保留 |
| `settings` | 画质、音量、辅助功能、输入偏好 | 独立于战役 |
| `contentCacheMeta` | 已缓存内容包版本与哈希 | 版本淘汰 |

### 12.2 自动存档

- 命令日志最多每 5 秒或 50 条命令提交一次。
- 接受新的 `StrategicDirective` 后立即提交对应决策记录，不能只依赖下一次定时存档。
- 事件块达到 1,000 条或约 1MB 时封块；层级胜利、重大死亡、宣战和终局事件立即刷新。
- 全量快照每 30 秒生成一次。
- 层级胜利、进入后台和页面退出时请求额外检查点。
- IndexedDB 事务异步执行，主线程只显示存档状态，不等待阻塞。
- 新快照完成写入并通过哈希校验后，才更新 `campaigns.latestSnapshotId`。
- 写入失败时保留上一个有效快照，并提示玩家清理空间或导出存档。

当前快照目标小于 2MB，先使用紧凑二进制格式而非增加压缩依赖；超过预算后再评估分块压缩。

### 12.3 迁移

- `schemaVersion` 管结构，`contentVersion` 管平衡数据和内容引用，`profileVersion` 管文明大脑记忆结构。
- `eventSchemaVersion` 独立管理事件 payload；旧事件迁移失败时仍以原始只读形式进入档案，而不能静默丢弃。
- 每个结构版本只提供向前迁移，不回写旧版本。
- 迁移前复制元数据并保留原快照，成功校验后再切换引用。
- 无法迁移的旧战役仍可打开只读文明自传，不能静默删除。
- 正式实时或异步 PVP 只接受当前兼容窗口内的内容版本。

## 13. 内容与配置

### 13.1 数据驱动范围

以下内容使用版本化配置：

- 传承词条及优势/代价钩子。
- 物种文字组件、构型预算、属性映射、组件冲突、部落行为、技术项目和飞升范式。
- 视觉标签映射、角色生成模板、动作清单、图集规格与通用降级资产。
- 星系模板、异常、外交事件、文明包与 AI 教条。
- 文明大脑提示词模板、模型别名、授权规则、记忆摘要策略和输出 schema。
- 领域事件 schema、重要度、叙事标签、创世史风格、章节模板和事实核验规则。
- 胜败阈值、资源成本、冷却与自动化默认策略。
- 本地化文案、历史事实模板和教程提示。

以下内容保留在代码：

- 固定步长时钟、命令协议和状态迁移。
- 资源守恒、路径搜索、战斗结算等基础算法。
- 层生命周期、存档事务和确定性 RNG。
- 战争迷雾裁剪、动作白名单、指令规则校验和领域命令编译。
- 事件序号、哈希链、封存 Manifest、因果边和创世史发布状态机。
- 需要性能优化的状态布局。

### 13.2 内容加载

- 每个层级拥有独立内容清单和美术资源包。
- 启动只加载应用壳、当前层首屏和通用 UI。
- 在当前层后 20% 流程预取下一层最小资源。
- 资源清单包含文件哈希、字节大小、所属画质档和回退资源。
- 在线 AI 配置由服务端签名清单指定，客户端不能自行选择未批准的提示词或模型别名进入正式对局。
- 内容校验失败时不启动模拟；回退到上一个完整缓存版本或提示联网修复。

## 14. 美术与前端验收门槛

正式实现 UI 前必须先完成完整主游戏界面概念，而不是只设计标题页或单个星图截图。

### 14.1 概念范围

- 五层各一张主操作界面，统一展示 HUD、地图、选中态和危机提示。
- 第一层文字组件编辑器、属性变化、冲突解释、文字战斗、生成等待、失败降级和角色定稿界面。
- 部落与母星共用回合制的计划、提交、同步结算和战报界面。
- 文明大脑的顾问、授权、托管、降级、计划审阅和执政报告状态。
- 四次尺度跃迁的关键帧及终局回望。
- 横屏基准、窄屏安全区和桌面宽屏延展方式。
- 文字构型生成角色、部落单位、星球区域、星系节点、舰队、战团和异源文明的统一资产语言。

### 14.2 生成角色与序列帧管线

生成流程采用“先锁身份，再生成动作”，不能用一次提示直接要求模型输出整套可用游戏素材：

1. **规则编译**：把组件 ID 映射成受控视觉标签、必须保留特征、禁止特征、配色和轮廓约束。
2. **概念定稿**：生成少量候选全身像；审核通过后玩家选择一个作为角色身份母版。
3. **角色设定表**：基于母版生成正侧背、比例、材质和关键特征说明，作为后续动作的一致性条件。
4. **动作生成**：按待机、移动、攻击、受击、能力、死亡/溃散分别生成短序列，不把六套动作塞进一次大图请求。
5. **自动后处理**：抠透明背景、检测主体、统一画布、脚底锚点、方向、帧数、边缘留白和色彩空间。
6. **一致性门禁**：比较轮廓、主色、关键部位和嵌入相似度；不合格动作单独重试，不重做已通过资产。
7. **图集发布**：输出 WebP/PNG 图集、JSON frame manifest、低清变体和内容哈希，经 CDN 原子发布。

当前正式资产把标准立绘和头像作为硬交付，动作序列帧进入资产审核队列。若图片模型无法稳定保持逐帧一致性，则使用“定稿立绘 + 代码位移/缩放/闪白/粒子”表现动作；不能让未经审核的全生成动画进入公共对局。

生成服务约束：

- 请求通过服务端图片网关，按玩家、战役和阶段限流，并缓存相同蓝图与视觉模板的结果。
- 用户只选择组件、配色和风格白名单；名称及补充描述按不可信文本审核，不能注入供应商参数或系统提示。
- 对输入与输出执行安全审核、来源记录和删除流程；公开 PVP 头像使用更严格审核策略。
- 记录模型别名、视觉模板、种子、参考资产、后处理版本和输出哈希，但不承诺不同供应商可像素级复现。
- 客户端永远保留内置剪影与通用动作，不因排队、超时、拒绝、离线或供应商故障卡住战役。

### 14.3 资产原则

- 角色 IP 可由生成流水线产出；地表、星体、舰队、特效、背景及生成角色的风格模板使用统一生产美术资产。
- HUD 文本、数字、按钮、输入、命中区域和状态反馈保持代码原生。
- 大脑计划、引用事实、授权边界和执行状态使用结构化 UI 呈现，不能只显示一段聊天气泡。
- 碰撞、点击和选择轮廓依据资产实际可见范围调校，不用粗糙占位图长期替代。
- 每层资源使用图集和稳定尺寸，提供低分辨率移动端版本。
- 视觉概念通过后再提取颜色、字号、间距、图标、动效和容器规范，作为实现基线。

### 14.4 视觉验收

- 在实现截图与批准概念之间逐层对比，而不是只检查是否能运行。
- 检查信息层级、字号、地图密度、颜色、图标、资源混合、触控目标和安全区。
- 关键操作路径必须真实改变本地状态，不能交付静态截图式界面。
- 生成角色在头像、全身像和动作图集中必须保持可辨识的轮廓、配色与关键构型；失败资产不能自动发布。
- 支持 `prefers-reduced-motion`；降低镜头加速度和闪烁，但保留尺度变化的信息表达。

## 15. 性能预算

### 15.1 基准设备

- Android：约 6GB 内存、具备稳定 WebGL2 的中档设备。
- iOS：iPhone 11 级别或更高设备。
- 浏览器能力要求：ES Modules、Dedicated Worker、IndexedDB、WebGL2。
- 不满足能力要求时显示清晰的兼容性页面，不尝试用功能残缺的 Canvas 版本继续游戏。

### 15.2 预算表

| 指标 | 目标 | 处理原则 |
| --- | ---: | --- |
| 正常帧率 | 60 FPS 目标，30 FPS 下限 | 连续 3 秒低于 45 FPS 自动降档 |
| 主线程帧耗时 | P95 小于 16.7ms | 渲染目标控制在约 12ms 内，为浏览器留余量 |
| 模拟 Tick | P95 小于 5ms | 单 Tick 超预算记录系统级分解 |
| 文字组件预览 | Worker P95 小于 50ms | 增量重算受影响属性，不调用图片模型 |
| 部落回合结算 | 规则计算 P95 小于 200ms | 战报演出与规则计算分离 |
| 母星回合结算 | 规则计算 P95 小于 500ms | 分阶段结算并避免大对象分配 |
| 主线程长任务 | 游戏中不得出现超过 50ms 的常态长任务 | 资源解析、存档和大计算放 Worker 或分片 |
| 输入到视觉反馈 | 小于 100ms | 先显示预览，再等待权威确认 |
| Draw Call | 常规场景小于 80/帧 | 图集、排序、缓存纹理 |
| 同屏可见精灵 | 常规小于 2,000 | LOD、聚合、裁剪 |
| 同屏可交互对象 | 小于 500 | 空间索引与聚合选择 |
| 装饰粒子 | 高档不超过 10,000，低档不超过 2,000 | 动态画质 |
| JS + GPU 峰值内存 | 小于约 250MB | 分层加载、及时销毁、纹理预算 |
| GPU 纹理估算 | 小于约 128MB | 低分辨率图集、转场后释放 |
| 全量快照 | 小于 2MB | 紧凑二进制、只保存活跃层 |
| 自动存档提交 | Worker 内 P95 小于 100ms | 增量日志、异步事务 |
| 事件记录开销 | Tick 均摊小于 0.5ms | 只追加内存缓冲、异步封块 |
| 180 秒托管快进 | 目标 2 秒内完成 | 批量 Tick、关闭表现事件 |
| 12 小时长期托管 | P95 小于 60 CPU 秒 | 事件调度、整数积分、局部精确 Tick |
| 托管交接 | 正常网络 P95 小于 10 秒 | 增量事件块、签名快照、可恢复补块 |
| LLM 常规规划延迟 | P95 小于 8 秒，且阻塞模拟为 0ms | 异步调用、旧计划续行、超时降级 |
| LLM 指令结构合法率 | 高于 99% | 结构化输出、schema 校验、评测门禁 |
| 短战役模型调用量 | 完整回归不超过 80 次 | 事件触发、相关文明激活、计划覆盖 60–180 秒 |
| 完整战役模型调用量 | 不超过 300 次 | 长期计划、重大事件唤醒、上下文裁剪 |
| 完整事件档案 | 压缩后目标小于 20MB | 禁止逐帧事件、分块和共享字典 |
| 角色生成提交 | P95 小于 1 秒返回任务 ID | 异步队列，立即使用剪影继续 |
| 角色标准立绘 | 在线服务目标 P95 小于 60 秒 | 超时降级，不阻塞第一层规则流程 |
| 单角色动作图集 | 后台目标 5 分钟内 | 动作拆分、单项重试、完成后热替换 |
| 移动端角色图集 | 低清压缩传输小于 2MB | 固定帧预算、裁切、WebP/PNG 图集 |
| 创世史短版 | 60 秒内可读 | 先大纲与分层摘要 |
| 创世史长篇 | 10 分钟内完成 | 章节并行、阶段缓存、失败重试 |
| 首次可玩下载 | 应用代码与当前层关键资源小于约 5MB 压缩传输 | 分层资源包、懒加载 |

### 15.3 动态画质

动态画质只调整表现，不改变模拟：

- 降低 DPR、粒子数量、航道光效、阴影和背景视差。
- 减少非关键动画更新频率。
- 提前聚合远处舰队与标签。
- 关闭高成本滤镜和抗锯齿。

不得通过减少 AI 更新、延长模拟 Tick 或改变战斗概率来换取帧率。

## 16. 第四层多人 PVP 演进

### 16.1 完整单人基线

- 第一、二、三层只创建本地单人战役，不初始化大厅、房间、玩家槽位或联网状态同步。
- 星团层当前完整开放单人模式，并使用与未来房间服务相同的命令协议、传承预算和确定性规则核心。
- 内置少量经过设计和测试、包含 `CivilizationBrainProfile` 的 `CivilizationBundle`。
- 至少一个关键对手由在线 LLM 生成高层指令；指令经本地 Worker 校验并写入命令日志，战斗仍在本地确定性模拟中运行。
- 对手大脑由文明教条、传承词条、关系记忆和公开历史驱动。
- 模型断网或超时时使用同一教条的规则 AI，因此对战可以继续，但标记为“基础大脑”运行。

### 16.2 云存档阶段

- 增加账户、设备关联和加密传输。
- 常规云同步上传层间检查点、事件块和文明史摘要，不持续同步每个 Tick；进入长期托管时补齐当前命令与事件 Manifest。
- 冲突时保留两个分支，让玩家选择，不自动合并模拟状态。

### 16.3 星团实时 PVP

星团层的真人 PVP 使用服务器权威房间，客户端不再是权威模拟者：

1. 玩家进入星团层后选择单人、合作或 PVP；前三层存档先编译成经过预算归一的签名 `CivilizationBundle`。
2. 匹配服务按内容版本、区域、模式和传承预算组建房间；生成唯一房间 Seed 和初始权威快照。
3. 房间 Simulation Worker 以 10Hz 运行同一 `sim-core`；客户端只发送带序号、目标 Tick 和幂等 ID 的高层命令。
4. 服务端校验资源、视野、冷却和权限，广播确认结果、领域事件及低频状态增量；客户端用本地预测只表现选择轮廓和路线预览，不预测胜负。
5. 常规状态可使用 WebSocket 双向传输；事件块、快照补齐和大资产仍走 HTTPS/对象存储，不能把所有数据塞进长连接。
6. 短暂断线时文明按预设政策与规则 AI 保全；玩家明确授权后 LLM 大脑可在合同范围内接管。断线不能冻结房间或让玩家避开敌方行动。
7. 重连时客户端提交最后确认序号，服务端返回缺失事件或全量快照；客户端不能上传自己的最终状态覆盖房间。
8. 房间结束后服务端签名结果，并把该局事件分别写入参与者文明史；私人战争迷雾信息按各自视角裁剪。

性能起点建议每个房间控制在 2–4 名真人、总计不超过 6 个主要文明。房间进程按活跃对局数和 Tick CPU 扩容，设置单房间 CPU、内存和事件速率上限；不要用一个 Node Event Loop 同时执行大量房间模拟，房间应分配到受隔离的 Worker 池。

图片模型生成的角色 IP 只用于头像、单位皮肤和历史插图。PVP 服务只读取 `SpeciesBlueprint` 的签名规则字段和归一化传承钩子，不读取图片特征、生成质量、重投次数或模型供应商。

### 16.4 正式异步 PVP

1. 客户端上传文明包、最终快照哈希、分块命令日志和大脑决策日志哈希。
2. API 校验协议、内容版本、大小和字段。
3. Node Worker Thread 使用共享模拟核心，从受信任检查点重放玩家命令与已接受 AI 指令。
4. 服务端确认每项 AI 指令的观察摘要、提示词版本、模型别名、授权和规则校验记录。
5. 终态哈希一致后生成 `validationId` 与服务端签名。
6. 匹配只使用已签名文明包和允许版本的文明大脑配置。
7. 正式对战中的新 LLM 指令通过服务端 Orchestrator 生成并立即固化；后续重放使用固化指令，不重调模型。
8. 战斗任务产生压缩事件日志与大脑决策摘要，客户端负责演出和战后回顾。

服务端初期使用 PostgreSQL 任务表与 `SKIP LOCKED` 消费者即可，不预先引入 Redis。文明头像、回放和较大命令块存储在 S3 兼容对象存储中。

### 16.5 安全边界

- 不信任客户端最终属性、战力、资源和胜负结果。
- 第一至第三层不存在任何多人 API；服务端必须拒绝以这些 `LayerId` 创建房间或提交真人对战命令。
- 实时 PVP 不信任客户端 Tick、位置、视野或模拟结果，只接受服务器可验证的高层命令。
- 不信任客户端生成的 `StrategicDirective`、模型身份、观察范围和大脑签名。
- 内容钩子只能引用白名单规则 ID，不能包含可执行脚本。
- 玩家训诫、文明名称和外交消息按不可信文本处理，不能进入系统指令区或扩大模型权限。
- 模型只接收该文明当时可见的观察；服务端在生成指令前重新裁剪战争迷雾。
- 所有上传数据限制大小、深度、数组长度和解压后体积。
- 服务端模拟设置 Tick 上限和 CPU 超时，失败任务隔离处理。
- 模型服务密钥只保存在服务端；客户端只获得短期自有 API 会话。
- 服务端签名不包含私人战役数据，只覆盖公开文明包。

## 17. 《文明创世史》生成

### 17.1 事件封存

1. 第五层终局结果、终局回望和最后一项传承全部写入事件流。
2. 客户端或托管服务封闭最后一个 `EventChunk`，上传缺失块并校验连续序号。
3. 服务端验证每块哈希、前驱哈希、首尾序号和对应检查点。
4. 生成不可变 `sealedEventManifestHash`；后续故事版本都引用该哈希。
5. 原战役进入只读完成态。允许新增故事生成元数据，但不能追加会改变历史的领域事件。

如果事件块缺失或哈希不一致，只展示本地事件年表并进入修复流程，不能让模型根据残缺资料猜完整故事。

### 17.2 分层叙事流水线

创世史采用分层生成，不能把数日事件流一次塞给模型：

1. **规范化**：把版本化 payload 转换为稳定事件事实、实体名称和因果边。
2. **事件簇**：按层级、地点、冲突和 `correlationId` 聚合成场景单元。
3. **层级摘要**：分别生成生物、部落、母星、星团和星系五层事实摘要，并保留关键事件 ID。
4. **全书大纲**：选择每章主题、转折、伏笔和跨层传承，形成序章、五章与终章结构。
5. **章节成稿**：章节任务只读取本章事件簇、相关前史和全书大纲，可并行生成。
6. **事实核验**：提取事实性声明与因果声明，逐项检查事件支持；失败段落定向重写。
7. **装配发布**：生成完整书稿、大事年表、人物/文明词条、可点击事件引用和分享摘要。

书稿是“文学章节 + 全量事实年表”的双层产物：模型章节可以浓缩叙事，但前端必须逐条展示所有封存事件，并按 `epochYear`、层级和稳定序号排序。这保证模型调用失败、超时或篇幅受限时，玩家依然获得自己完整的五层历史。

每个阶段保存中间产物和版本，失败重试不必从头重新调用所有模型。

### 17.3 事实边界

- 出生、死亡、战争结果、条约、技术突破、领土变化、资源危机和终局选择必须由事件直接支持。
- 因果声明必须引用 `causationId`、`correlationId` 或一组顺序明确的事件；仅有时间相邻不能自动断言因果。
- 文学连接可以描写氛围、群体感受和象征，但不得新增有名字的人物、秘密行动或改变结果的对话。
- 叙事模型无法确认的细节使用模糊而诚实的表达，不补造“更精彩”的历史。
- 规则核验负责事件存在、顺序、参与者和数值；独立模型核验负责语义蕴含与过度推断。
- 任一被拒绝的关键声明必须重写或删除，不能只隐藏警告后发布。

### 17.4 用户产物

- 终局后立即展示由结构化事件生成的大事年表与章节大纲。
- 五章短版目标在 60 秒内可读；完整长篇后台目标在 10 分钟内完成。
- 每个段落可展开“史料依据”，跳转到事件卡、地图快照或关键回放。
- 默认书稿为私人内容；生成公开分享版时移除私人训诫、未公开对手信息和自由文本。
- 玩家可用同一封存事件重新生成不同文学风格，但不能改变事实与因果骨架。
- 每个版本记录事件 Manifest、提示词版本、模型别名和事实核验结果。

### 17.5 任务与失败恢复

- 任务幂等键为 `campaignId + sealedEventManifestHash + promptVersion + styleKey`。
- PostgreSQL 保存状态机和中间产物，对象存储保存事件块与最终书稿。
- Worker 超时后从最近阶段重试；同一章节多次失败不阻塞其他章节。
- 模型不可用时先交付模板化大事年表，完整故事保持排队并通知用户。
- 生成失败不影响战役胜利、文明包签名和终局回望。
- 用户删除战役时，事件档案、模型记忆、书稿和分享链接按同一删除任务处理。

## 18. 遥测与可观测性

### 18.1 客户端技术指标

- 启动、资源下载、Worker 初始化与首帧时间。
- 帧率区间、长动画帧、Draw Call、精灵数和估算纹理内存。
- Tick 耗时按系统拆分：经济、AI、寻路、战斗、事件。
- 文字组件预览耗时、组件冲突率、蓝图锁定率、部落/母星回合结算耗时和战报事件量。
- 快照大小、写入时间、迁移结果和恢复原因。
- WebGL 上下文丢失、Worker 崩溃和未处理错误。
- LLM 请求量、端到端延迟、Token、模型别名、超时、取消、重试和熔断。
- 指令 schema 合法率、规则通过率、过期率、降级率及各拒绝码。
- 托管任务队列延迟、CPU 秒、批量跳跃比例、检查点次数、控制租约冲突和交接耗时。
- 事件产生率、封块大小、上传积压、序号缺口、哈希失败和封存耗时。
- 创世史各阶段耗时、重试、事实核验拒绝率、章节 Token、成稿大小和通知送达。
- 角色生图排队/生成/审核/后处理耗时、重试率、拒绝率、一致性门禁通过率、降级率、图集体积和 CDN 命中率。

### 18.2 玩法指标

实现[玩法骨架中的心流指标](./01-gameplay-framework.md#flow-metrics)：

- 首次有效选择时间。
- 文字构型完成率、组件组合分布、生成形象采用/重投率和生图阻塞率。
- 每分钟指令数与空等占比。
- 自动化使用率及玩家接管原因。
- 文明大脑计划采用率、权限收回率、玩家纠正标签和规则 AI 接管时长。
- 长期托管时长、计划完成率、危机触发、回访频率和玩家理解摘要所需时间。
- 人格一致性、历史事实引用、承诺履行与不可见信息泄漏评测。
- 警报响应率、层级完成率、失败点和跃迁后继续率。
- 词条、范式、统一路线和终局理念分布。
- 创世史打开率、短版/长篇完成阅读率、事件依据展开率、重新生成率和分享率。

离线模式先把普通遥测分块存储在本地；玩家授权联网分析后再批量上传。AI 功能只发送完成本次决策所需的训诫、记忆和观察，默认不把原始对话用于模型训练。服务端记忆与审计数据加密存储、支持导出和删除；分析事件只保存结构化标签、哈希和统计，不复制完整私人文明史或原始自由文本。

## 19. 测试方案

### 19.1 单元与属性测试

- 相同 Seed、内容版本、玩家命令和已接受 AI 指令生成相同终态哈希。
- 任意合法文字组件组合都满足构型预算、属性上下限和能力/弱点不变量；同一蓝图始终产生相同规则数值与哈希。
- 冲突组件、递减收益、元素克制、异常积累和文字战斗结算覆盖边界组合。
- 命令幂等、排序稳定、过期拒绝和非法实体处理。
- 资源守恒、库存下限、舰队补给和人口边界。
- 每项传承同时触发优势与代价钩子。
- 任意合法状态经过序列化与反序列化后哈希不变。
- 随机生成命令序列进行状态不变量测试。

### 19.2 Worker 集成测试

- 初始化、全量快照、增量丢失、重同步与 Worker 重启。
- 主线程快速重复提交、撤销预览和重复命令。
- 连续运行一小时后 Tick 不漂移、队列不无限增长。
- 生物事件模式不会产生空 Tick；部落与母星在未提交回合时状态哈希保持不变。
- 同一回合计划、AI 计划和 Seed 在不同设备上得到相同结算步骤、战报事件和终态哈希。
- 使用同一锁定战略指令时，180 秒托管快进与逐 Tick 正常运行结果一致。
- 快进期间不发送大量表现事件或阻塞消息通道。

### 19.3 存档与事件流测试

- 自动存档、刷新、浏览器崩溃和设备重启恢复。
- 写入中断时回退到上一个有效快照。
- 结构版本逐级迁移与内容版本不兼容提示。
- IndexedDB 配额不足、事务失败、数据损坏和多标签页竞争。
- 每层检查点能重建对应传承、历史和聚合节点。
- 事件序号连续、重复写入幂等、块哈希链有效，缺失或损坏能够定位。
- 本地事件 Manifest 与服务端归档在刷新、断网和重传后保持一致。

### 19.4 尺度跃迁测试

- 四次层间跃迁及一次终局回望均使用正确视觉种子与传承。
- 旧层模拟停止、实体表释放、事件监听解除、GPU 纹理按计划销毁。
- 下一层首个目标确实引用刚获得的词条。
- 转场中刷新可从已提交检查点恢复，不产生半层状态。
- 慢速网络下使用已缓存最小资源完成转场或给出可恢复提示。

### 19.5 渲染与设备测试

- 中档 Android Chrome、iPhone Safari、桌面 Chrome/Safari。
- 横屏旋转、刘海安全区、浏览器地址栏伸缩和触控手势冲突。
- 低电量、低画质、DPR 变化、WebGL 上下文丢失和断网。
- 最大地图、舰队密度、特效密度与标签密度的自动性能场景。
- UI 截图与批准概念进行逐层视觉对比。
- 图片任务排队、超时、拒绝、断网和删除时均使用剪影继续游戏，不能阻塞第一层或污染规则存档。
- 立绘、头像和动作帧的一致性、透明边缘、画布、脚底锚点、图集 Manifest、低清变体和热替换通过自动检查。
- 重投形象只改变 `VisualIdentity`，不能改变 `SpeciesBlueprint`、战斗属性或 PVP 预算。

### 19.6 长期托管测试

- 对可批量系统比较 12 小时批量推进与逐 Tick 参考实现的事件序列和终态哈希。
- 调度任务重复、超时、节点宕机和抢占时只能推进一次。
- 托管合同到期、主动撤销、控制租约冲突和多设备接管均有确定结果。
- 未授权宣战、资源超预算、硬禁令冲突和重大路线选择的越权执行率为零。
- LLM 服务中断时规则 AI 接管，恢复后不改写已发生事件。
- 玩家返回时能从签名快照和事件 Manifest 完成无缝交接，缺块时拒绝进入可操作状态。
- 目标地图规模下，单次 12 小时托管满足服务端 CPU、事件体积和模型调用预算。

### 19.7 LLM 文明大脑评测

- 对全部提示词版本运行 schema 合法性、动作白名单和参数边界测试。
- 使用隐藏“诱饵事实”验证观察裁剪，任何模型输出都不得引用战争迷雾外信息。
- 使用文明名称、玩家训诫和外交消息构造提示注入攻击，确认不能改变系统规则或扩大权限。
- 在资源不足、目标消失、授权收回和硬禁令冲突时，非法指令执行率必须为零。
- 模拟 8 秒超时、断网、乱序返回、重复响应、服务熔断和模型切换，实时 Tick 不得暂停。
- 对同一文明跨部落、母星、星团和星系的决策执行人格一致性回归，硬教条不得在摘要压缩后丢失。
- 检查承诺、背叛、恩惠和玩家纠正是否进入关系记忆，并在相关场景被正确检索。
- 决策摘要只能引用观察、教条和记忆中的事实；不允许编造未执行行动。
- 每次提示词或模型别名升级必须通过固定场景集，并比较策略质量、采用率、泄密率、延迟与单局成本。
- 使用人工盲测确认玩家能区分不同文明大脑，并能解释其行为与文明自传的联系。

### 19.8 《文明创世史》测试

- 五层事件从序号 1 到终局封存连续，重复封存返回同一 Manifest。
- 缺失块、坏哈希、未知事件版本和未完成战役不得进入故事成稿。
- 每条事实性声明和因果声明均能解析到存在的事件 ID。
- 使用对抗事件集验证模型不会虚构死亡、胜负、技术突破、承诺或秘密行动。
- 同一事件 Manifest 的不同文学风格保持人物、时间顺序、胜负和因果骨架一致。
- 章节超时、模型失败和事实核验失败可从中间阶段重试，不产生重复发布版本。
- 私人训诫、私密关系记忆和未公开对手信息不会出现在分享版。
- 五章短版和完整长篇分别满足延迟、事实支持率、完成阅读率和存储预算。

### 19.9 多人及异步 PVP 测试

- 第一至第三层创建房间、提交真人对战命令和跨玩家交换请求全部被拒绝。
- 星团房间的命令乱序、重复、延迟、断线、重连、托管接管、战争迷雾裁剪和房间迁移。
- 客户端伪造 Tick、位置、资源、视野和胜负不会改变服务器权威状态。
- 传承预算归一后，角色图片质量、重投次数和图片模型供应商不影响任何 PVP 数值。
- 非法文明包、未知钩子、内容版本不匹配和超大日志。
- 客户端哈希伪造、AI 指令伪造、日志删改、重复上传与签名过期。
- 服务端重放哈希不一致、CPU 超时和任务重试。
- 同一已验证文明包与同一已固化指令集在不同服务节点上得到相同结果。

## 20. 实施里程碑

不在缺少团队规模和内容产能数据时给出日历估算；每个里程碑以退出条件推进。

### M0・技术与跃迁原型

交付：

- React + Pixi 应用壳、Worker 协议和固定步长时钟。
- 三种时钟模式、文字组件规则预览、`SpeciesBlueprint` 和部落/母星共享回合内核。
- 一张包含节点、航道、相机和 LOD 的基准星图。
- 从完整场景缓存纹理并塌缩为 `LegacyNode` 的演出。
- IndexedDB 快照、刷新恢复和确定性哈希。
- `BrainObservation`、`StrategicDirective`、规则校验与一个确定性假模型适配器。
- `DomainEventEnvelope`、本地事件分块、序号和哈希链。

退出条件：

- 基准设备达到性能预算。
- 同一命令日志连续运行 100 次哈希一致。
- 同一物种蓝图在浏览器和 Node 环境计算出完全相同的属性、能力、弱点与哈希。
- 回合层在未提交时不推进，提交相同计划后产生相同结算步骤。
- 同一运行的事件序列与事件块哈希一致。
- 假模型不能直接修改状态，非法指令执行率为零。
- 转场后旧场景内存和监听器没有持续增长。

### M1・星团 4X 原型

交付：

- 24 个星系、探索、殖民、专业化、外交和舰队冲突。
- 舰队意图、殖民模板、警报与默认自动化。
- 一项前序基因词条和一项技术范式对星团规则产生实际影响。
- 服务端模型网关、文明记忆、玩家托管大脑和一个关键 LLM 对手。
- 可批量推进的经济/航行原型与 1 小时服务端托管技术验证。

退出条件：

- 玩家能在 20–25 分钟内完成一局。
- 重复劳动自动化率和指令密度达到玩法目标。
- LLM 请求不阻塞 Tick；玩家能从计划中识别自传与教条依据。
- 超时、断网、非法输出和过期指令全部安全降级。
- 批量推进与逐 Tick 参考实现终态一致。
- 最大实体基准仍满足 Tick 与帧率预算。

### M2・五层全链路（已完成）

交付：

- [玩法文档定义的五层短战役回归路径](./01-gameplay-framework.md#campaign-regression)。
- 第一层文字构筑、文字战斗、角色标准立绘生成与剪影降级；部落和母星复用同一回合制交互。
- 四次层间跃迁、终局回望和完整文明自传。
- 后台托管、层间存档、崩溃恢复和离线资源缓存。
- 文明大脑跨层人格、三档授权、执政报告、决策审计和基础大脑降级。
- 一次压缩长期托管、完整事件封存、五章短版《文明创世史》和事件依据跳转。

退出条件：

- 51–64 分钟黄金路径可完整通关。
- 生图超时、拒绝或离线时仍可完成第一层；重投图片不改变任何规则数值。
- 每项前序传承在后层出现可见优势与代价。
- 至少一次玩家托管和一次 LLM 对手交互通过 AI 原生玩法验收。
- 五层事件 Manifest 连续，短版创世史关键事实支持率为 100%。
- 模型服务不可用时仍可完成战役，恢复后不改写已经发生的历史。
- 没有阻断级存档、性能、触控和转场问题。

### M3・内容 Alpha

交付：

- 肉体、灵能、机械三种完整飞升范式，四种星团统一路线和四种终局理念。
- 完整角色设定表、动作序列帧生成、质量门禁、图集发布和生成资产审核流水线。
- 完整事件池、异源文明大脑、提示词/记忆评测集和难度档位。
- 单设备临时身份、1/4/8/12 小时服务端托管、控制租约、托管通知和完整长篇创世史流水线。
- 视觉与音频资产达到批准概念质量。

退出条件：

- 主要选项分布不存在明显伪选择。
- 多次重开产生可辨识的文明路线差异。
- 不同文明大脑在人工盲测中可辨识，且没有战争迷雾泄漏和人格硬约束漂移。
- 完整战役跨度控制在 3–7 个现实日，玩家决策时间约 5–8 小时。
- 12 小时托管满足哈希、越权、成本和交接预算；完整创世史通过事实核验。

### M4・账户与多设备云同步

交付：

- 账户、设备同步、冲突分支和只读旧版本自传。
- 文明大脑记忆、事件档案、书稿和控制租约同步，以及 API 监控、限流、备份和数据导出。

退出条件：

- 离线与联网切换不丢失本地战役。
- 冲突恢复和版本迁移通过故障演练。

### M5・第四层多人及异步 PVP

交付：

- 仅从星团层开放的服务器权威实时房间、2–4 人匹配/邀请、断线重连、规则 AI/LLM 托管接管和战后事件归档。
- 文明包上传、服务端 AI 指令固化、确定性重放、签名、匹配和战报。
- 滥用防护、版本窗口和任务隔离。

退出条件：

- 客户端篡改无法进入正式匹配池。
- 前三层无法创建多人状态；星团真人对局断线不会暂停或回滚房间。
- 跨服务节点的重放与对战哈希一致。
- 异步对手能清楚体现其文明自传，而不只是战力差异。

## 21. 主要风险与控制

| 风险 | 表现 | 优先控制 |
| --- | --- | --- |
| 五层像五个割裂小游戏 | 玩家记不住前层选择 | 统一传承协议；每层首个目标立即验证遗产 |
| 文字组件变成表格堆数值 | 玩家看不懂构型为何有效 | 增量属性预览、冲突解释、短文字事件立即验证 |
| 生成角色与文字设定不一致 | 形象缺失关键器官或跨动作变脸 | 受控视觉标签、身份母版、分动作生成、一致性门禁与单项重试 |
| 生图延迟阻断开局 | 玩家停在等待页 | 任务异步化、通用剪影立即进入、结果热替换 |
| 图片随机性破坏 PVP | 好看的生成图被误当成更强角色 | 图片永不参与规则；只读取签名蓝图和归一化传承预算 |
| 部落与母星回合规则分叉 | 两套系统难维护、玩家重复学习 | 共用 `turn-engine`、相同计划/提交/结算协议 |
| 实时玩法过于忙乱 | 玩家频繁漏警报、暂停冲动强 | 意图命令、默认政策、分级警报、降低指令密度 |
| 模拟拖慢渲染 | 点击延迟、动画掉帧 | Worker 固定步长、增量快照、表现与规则彻底分离 |
| 转场内存峰值过高 | iOS 刷新或 WebGL 丢失 | 两层只短暂重叠、降采样旧纹理、按层预取 |
| 浏览器后台时间不可靠 | 托管少算、重复算或电量异常 | 意外切出只本地快进 180 秒；长期托管迁到服务端 |
| 长期托管重复推进 | 任务重试后时间或事件重复 | 控制租约、幂等推进键、快照哈希与事件序号 |
| 批量模拟与实时分叉 | 同一计划产生不同历史 | 与逐 Tick 参考实现做事件序列和终态哈希对照 |
| 事件档案膨胀或缺块 | 数日战役无法封存 | 禁止逐帧事件、分块哈希链、增量上传和 Manifest 修复 |
| 存档随版本失效 | 玩家失去长战役 | 版本化 schema、双快照提交、旧自传只读兜底 |
| LLM 幻觉或越权 | 创造不存在资源、攻击不可见目标 | 结构化动作白名单、观察裁剪、Worker 规则校验 |
| 文明人格漂移 | 同一对手前后矛盾、忘记承诺 | 分层结构化记忆、硬教条、提示词版本与人格回归评测 |
| 模型延迟或宕机 | 实时世界等待、托管失控 | 异步规划、旧计划续行、8 秒超时、规则 AI 降级 |
| 模型成本失控 | 多文明高频请求 | 相关文明激活、45–90 秒计划、上下文裁剪、单局预算 |
| 外交提示注入 | 对手文本改变大脑权限 | 数据与指令隔离、无工具权限、服务端动作白名单 |
| 创世史编造关键史实 | 故事精彩但不再属于玩家 | 每项事实绑定事件、规则核验、独立语义核验与定向重写 |
| 创世史生成时间过长 | 终局后无内容可看 | 先交付年表与短版，章节并行并从阶段缓存重试 |
| 异步 PVP 被篡改 | 非法文明进入匹配 | 服务端从日志重放并签名，不信任最终属性 |
| 星团实时 PVP 被客户端篡改 | 伪造资源、视野、Tick 或胜负 | 服务器权威房间，只接受高层命令，重连从权威序号恢复 |
| 内容增长拖垮包体 | 首次加载时间过长 | 按层资源包、下一层预取、画质变体和预算门禁 |

## 22. 技术验收总表

首个公开版本必须同时满足：

- 五层只存在一个活跃模拟；四次跃迁后旧层均已释放。
- 第一层通过版本化文字组件生成确定性 `SpeciesBlueprint`；力量、敏捷、智力、生命、抗性、元素、异常和战斗属性均可解释且跨端一致。
- 角色 IP 与动作资产异步生成，失败时使用剪影继续；图片和重投次数永不改变规则状态、传承预算或 PVP 战力。
- 部落与母星使用同一回合内核，未提交时不推进；第一至第三层不存在真人房间或跨玩家状态。
- 相同 Seed、玩家命令和已接受 AI 指令在浏览器 Worker 与 Node 重放环境中哈希一致。
- LLM 只能提交 `StrategicDirective`；所有状态变化都经过 Worker 规则校验，非法指令执行率为零。
- 文明大脑只使用当时可见信息，并能把决策摘要归因到自传、教条、关系记忆或近期事件。
- 模型请求超时、断网、乱序和服务熔断均不暂停实时 Tick；规则 AI 能无缝接管。
- 基准移动设备达到 60 FPS 目标、30 FPS 下限和约 250MB 峰值内存预算。
- 后台 180 秒托管结果可复现，超过部分不推进。
- 主动长期托管可在服务端推进最长 12 小时；批量推进与逐 Tick 参考结果一致，红线越权执行率为零。
- 托管交接使用签名快照、事件 Manifest 和控制租约，任务重试与多设备登录不会重复推进。
- 自动存档、刷新、崩溃、配额不足和版本迁移均有可恢复路径。
- 五层全部权威事件按序号与哈希链封存；缺失事件时拒绝生成完整故事。
- 终局生成包含序章、五章和终章的《文明创世史》，关键事实与因果声明 100% 绑定并通过事件核验。
- 星团最大基准下模拟 Tick P95 小于 5ms，主线程无常态 50ms 长任务。
- 第四层多人上线时必须采用服务器权威 10Hz 房间；断线、托管和重连不会暂停、回滚或接受客户端最终状态。
- UI 与批准视觉概念逐层核验，触控、安全区、低画质和减少动态效果可用。
- AI 原生验收包含玩家文明大脑、12 个可接入 LLM 的异源对手、一次长期托管和基于完整事件链的五层创世史；无网络时可主动游玩并使用基础大脑，但长期托管与模型故事生成明确需要联网。
