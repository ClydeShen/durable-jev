# 交付计划：T9.6 到 M5

本文件是 T9.6、T9.3 工作包 5、T9.8、T9.4（M4）和 T9.5（M5）的 issue 跟踪表，只负责拆分、依赖和状态。
任务验收见 [roadmap](roadmap.md#p9-durable-agent-rule-core-and-domains)，范围见 [spec 第 18 节](spec.md#18-direction-durable-agent-rule-core-and-domains-owner-accepted-2026-12-07)，
里程碑检查见 [verification-plan](../docs/verification-plan.md)。M6（T9.7a、T9.7b）和 T7.5 不在本计划内。

## 约定

- **硬依赖：** B 要用 A 产出的模块、接口、数据结构或决定。只有硬依赖会阻塞开工，写作 “Blocked by”。
- **建议顺序：** 减少返工或冲突，不阻塞开工。
- **合并条件：** 可以先开发，但满足条件后才能合入工作分支。它不是硬依赖。
- **就绪标记：** 🔵 ready。一个 issue 写完整，没有未关闭的硬依赖，也没有待用户回答的决定。
- **执行方式（用户决定，2026-12-14）：** 允许并行。Sonnet 执行，小任务用 Haiku；编排者规划并验收。并行的每一路使用独立 worktree，合并后立即清理。
- **共同验收：** 每个 issue 都要通过 `pnpm build`、`pnpm check`、`pnpm replay`（8 个案例、0 个失败步骤）和 `pnpm faults`（F01–F22）。下文只写额外条件。
- **共同限制：** 不改受保护文件，不发真实模型请求；推送和里程碑验收由用户决定。

前置工作不编号：故障注入不再绑定角色（`1e8c257`，已完成）；UI 依赖安装和 `domains/logistics/ui` 最小外壳（下称“外壳”，已完成）。

## Epic 顺序

1. **分离**（DP-01 至 DP-10），完成 M3。
2. **契约**（DP-11 至 DP-15），完成 M4。对其他 epic 没有硬依赖。
3. **映射**（DP-16 至 DP-19），完成 M5。对其他 epic 没有硬依赖。
4. **维护**（DP-20），独立修复，可随时插入。

## Epic: 分离：控制台只负责透明展示，业务操作归物流 UI

**主题：** 分离。控制台 UI 观察系统并注入故障，物流 UI 让人以业务角色办事，两者都只使用已发布的 API（intent-layered-decoupling）。

**退出条件：** M3 由用户验收并归档为 `milestone/03-llm-judgement`。

### 所有 issue

| Issue | 标题 | 类型 | 状态 |
|---|---|---|---|
| DP-01 | 共享客户端包 | 结构 | 🟢 done |
| DP-02 | 物流 UI 并行契约 | 契约 | 🔵 ready |
| DP-03 | 域 UI 的服务地址和启动器 | 功能 | 🟢 done |
| DP-04 | 物流 UI：录入订单 | 功能 | ⚫ blocked by DP-02 |
| DP-05 | 物流 UI：角色工作台和人工任务 | 功能 | ⚫ blocked by DP-02 |
| DP-06 | 物流 UI：方案、完成订单和业务事件 | 功能 | ⚫ blocked by DP-02 |
| DP-07 | 控制台移除业务操作 | 重构 | 🔵 ready（最后合并） |
| DP-08 | 两个 UI 的浏览器验收和文档 | 验收 | ⚫ blocked by DP-03、DP-04、DP-05、DP-06、DP-07 |
| DP-09 | 控制台显示判断理由和引用 | 功能 | 🔵 ready |
| DP-10 | M3 验收材料 | 验收 | ⚫ blocked by DP-08、DP-09 |

### 建议顺序（2026-12-14）

| 位置 | Issue | 简称 | 理由 |
|---|---|---|---|
| 1 | DP-01 | 共享客户端 | 共享模块先于使用者，是分离的基础。规则：新主题 |
| 2 | DP-03 | 地址和启动器 | 独立，与 DP-01 并行。分离后两个 UI 各有地址。规则：主题 |
| 3 | DP-02 | 并行契约 | 定下插槽后三路才能分离开发。规则：硬依赖 |
| 4 | DP-04 | 录入订单 | 代码最多，三路中先开工。规则：硬依赖 |
| 5 | DP-05 | 人工任务 | 与 DP-04、DP-06 并行。规则：硬依赖 |
| 6 | DP-06 | 方案和完成 | 与 DP-04、DP-05 并行。规则：硬依赖 |
| 7 | DP-09 | 理由和引用 | 只改规则详情，可与三路并行。M3 退出条件需要它。规则：主题 |
| 8 | DP-07 | 控制台移除 | 可提前开发；物流 UI 可用后合并，否则中途没有界面能操作。规则：硬依赖 |
| 9 | DP-08 | 浏览器验收 | 在重构之后检查，避免重复验收。规则：硬依赖 |
| 10 | DP-10 | M3 验收 | 收集全部证据后交给用户。规则：硬依赖 |

### 进度

<!-- separation-progress:start -->
```mermaid
flowchart TD
    subgraph S1["基础"]
        DP01["DP-01 共享客户端"]
        DP02["DP-02 并行契约"]
        DP03["DP-03 地址和启动器"]
    end
    subgraph S2["并行开发"]
        DP04["DP-04 录入订单"]
        DP05["DP-05 人工任务"]
        DP06["DP-06 方案和完成"]
        DP09["DP-09 理由和引用"]
        DP07["DP-07 控制台移除"]
    end
    subgraph S3["验收"]
        DP08["DP-08 浏览器验收"]
        DP10["DP-10 M3 验收"]
    end
    DP01 ==> DP02
    DP02 ==> DP04
    DP02 ==> DP05
    DP02 ==> DP06
    DP03 ==> DP08
    DP04 ==> DP08
    DP05 ==> DP08
    DP06 ==> DP08
    DP07 ==> DP08
    DP08 ==> DP10
    DP09 ==> DP10
    DP01 -.-> DP03
    DP03 -.-> DP02
    DP02 -.-> DP04
    DP04 -.-> DP05
    DP05 -.-> DP06
    DP06 -.-> DP09
    DP09 -.-> DP07
    DP07 -.-> DP08
    DP08 -.-> DP10
    classDef done fill:#2f9e44,stroke:#2f9e44,color:#fff
    classDef ready fill:#1971c2,stroke:#1971c2,color:#fff
    classDef blocked fill:#495057,stroke:#495057,color:#fff
    class DP01,DP03 done
    class DP02,DP07,DP09 ready
    class DP04,DP05,DP06,DP08,DP10 blocked
```
<!-- separation-progress:end -->

**图例：** 绿 = 已关闭，蓝 = 就绪，灰 = 阻塞；虚线 = 建议顺序，粗线 = 硬依赖。

**当前状态（2026-12-14）：** 已关闭 2 个（DP-01、DP-03），未关闭 8 个。下一个是 DP-02。

## Epic: 契约：第二个领域只靠领域契约就能写成

**主题：** 契约。一个没有上下文的 agent 只读领域契约就能写出保险领域。

**退出条件：** M4 由用户验收并归档为 `milestone/04-insurance-domain`。

### 所有 issue

| Issue | 标题 | 类型 | 状态 |
|---|---|---|---|
| DP-11 | 领域契约收口 | 重构 | 🔵 ready |
| DP-12 | 规则核心测试不再读取物流材料 | 测试 | 🔵 ready |
| DP-13 | 保险领域验收的准备和权限 | 准备 | ⚫ blocked by 用户决定 |
| DP-14 | 干净上下文 agent 编写保险领域 | 验收 | ⚫ blocked by DP-11、DP-13 |
| DP-15 | 契约缺陷处理和 M4 验收 | 验收 | ⚫ blocked by DP-14 |

### 建议顺序（2026-12-14）

| 位置 | Issue | 简称 | 理由 |
|---|---|---|---|
| 1 | DP-11 | 契约收口 | 结构先于使用者。与 DP-01 都改 `labels.ts`，建议在它之后。规则：新主题 |
| 2 | DP-12 | 测试夹具 | 独立小改动，证明核心不依赖某个领域的契约内容。规则：主题 |
| 3 | DP-13 | 准备和权限 | 先解除受保护路径的限制，契约验收才不会中途停下。规则：硬依赖 |
| 4 | DP-14 | 编写保险领域 | 直接检验契约。建议在 DP-10 之后，使 M3 归档不含保险代码。规则：硬依赖 |
| 5 | DP-15 | 缺陷和验收 | 处理检验发现的契约缺陷。规则：硬依赖 |

### 进度

<!-- contract-progress:start -->
```mermaid
flowchart TD
    subgraph C1["收口"]
        DP11["DP-11 契约收口"]
        DP12["DP-12 测试夹具"]
    end
    subgraph C2["保险领域"]
        DP13["DP-13 准备和权限"]
        DP14["DP-14 编写保险领域"]
        DP15["DP-15 缺陷和验收"]
    end
    DP11 ==> DP14
    DP13 ==> DP14
    DP14 ==> DP15
    DP11 -.-> DP12
    DP12 -.-> DP13
    DP13 -.-> DP14
    DP14 -.-> DP15
    classDef ready fill:#1971c2,stroke:#1971c2,color:#fff
    classDef blocked fill:#495057,stroke:#495057,color:#fff
    class DP11,DP12 ready
    class DP13,DP14,DP15 blocked
```
<!-- contract-progress:end -->

**图例：** 与第一个 epic 相同。

**当前状态（2026-12-14）：** 已关闭 0 个，未关闭 5 个。下一个是 DP-11；DP-13 等用户决定。

## Epic: 映射：每个组件都能对应到 AWS 和 Azure

**主题：** 映射。观众能看到每个组件在两个云上的托管服务和迁移代价（intent-core-maps-to-cloud-services）。

**退出条件：** M5 由用户验收并归档为 `milestone/05-cloud-mapping`。

### 所有 issue

| Issue | 标题 | 类型 | 状态 |
|---|---|---|---|
| DP-16 | 组件清单和映射格式 | 契约 | 🔵 ready |
| DP-17 | AWS 映射和 Terraform 模块 | 文档与代码 | ⚫ blocked by DP-16、用户决定 |
| DP-18 | Azure 映射和 Terraform 模块 | 文档与代码 | ⚫ blocked by DP-16、用户决定 |
| DP-19 | 映射汇总和 M5 验收 | 验收 | ⚫ blocked by DP-17、DP-18 |

### 建议顺序（2026-12-14）

| 位置 | Issue | 简称 | 理由 |
|---|---|---|---|
| 1 | DP-16 | 组件清单 | 两个云共用同一份映射格式。建议在 DP-08 之后，组件已经实测。规则：新主题 |
| 2 | DP-17 | AWS | 与 DP-18 并行，映射文件互不重叠。规则：硬依赖 |
| 3 | DP-18 | Azure | 与 DP-17 并行。规则：硬依赖 |
| 4 | DP-19 | 汇总和验收 | 检查映射没有遗漏。规则：硬依赖 |

### 进度

<!-- mapping-progress:start -->
```mermaid
flowchart TD
    subgraph M1["映射"]
        DP16["DP-16 组件清单"]
        DP17["DP-17 AWS"]
        DP18["DP-18 Azure"]
        DP19["DP-19 汇总和验收"]
    end
    DP16 ==> DP17
    DP16 ==> DP18
    DP17 ==> DP19
    DP18 ==> DP19
    DP16 -.-> DP17
    DP17 -.-> DP18
    DP18 -.-> DP19
    classDef ready fill:#1971c2,stroke:#1971c2,color:#fff
    classDef blocked fill:#495057,stroke:#495057,color:#fff
    class DP16 ready
    class DP17,DP18,DP19 blocked
```
<!-- mapping-progress:end -->

**图例：** 与第一个 epic 相同。

**当前状态（2026-12-14）：** 已关闭 0 个，未关闭 4 个。下一个是 DP-16。

## Epic: 维护：使用中发现的独立修复

**主题：** 维护。每个修复都独立完成。

**退出条件：** 没有未关闭的 issue。

### 所有 issue

| Issue | 标题 | 类型 | 状态 |
|---|---|---|---|
| DP-20 | 修复 `ws` 高危告警 | 安全 | ⚫ blocked by 用户决定 |

### 建议顺序（2026-12-14）

| 位置 | Issue | 简称 | 理由 |
|---|---|---|---|
| 1 | DP-20 | `ws` 告警 | 安全问题，并会使 CI 失败；建议在推送前完成。规则：维护 |

### 进度

<!-- maintenance-progress:start -->
```mermaid
flowchart TD
    subgraph W1["维护"]
        DP20["DP-20 ws 告警"]
    end
    classDef blocked fill:#495057,stroke:#495057,color:#fff
    class DP20 blocked
```
<!-- maintenance-progress:end -->

**图例：** 与第一个 epic 相同。

**当前状态（2026-12-14）：** 已关闭 0 个，未关闭 1 个，等用户决定。

## Issue 正文

### DP-01 共享客户端包

Part of “分离”。

- **背景：** 控制台的请求、操作者请求头和拒绝提示都在 `apps/web/src/api.ts`，领域文案和通用标签在 `apps/web/src/labels.ts`；几乎所有组件都引用它们。T9.6 要求共享代码只放在一个包里。人工任务的拒绝信息仍显示角色 id（`packages/human-tasks/src/decide-human-task.ts:94`）。
- **范围：**
  - 新建 `packages/agent-client`，只依赖 `@durable-jev/agent-api`。
  - 移入请求函数、操作者身份、错误类型、轮询、路径取值、录入表单逻辑（`entry-form.ts`、`entry-paths.ts`）和两个 UI 都用的文案函数。控制台改为引用它。
  - 错误保留 `reason` 和服务端 `message`。显示顺序：领域 `refusalTexts`，然后是服务端 `message`。
  - 人工任务的拒绝信息改用角色标签，写法与调查方案一致：`You need the … role to work on this task.`
  - 边界规则允许两个 UI 引用这个包，并禁止它引用规则核心包和领域包。
- **验收：** `apps/web` 内没有被移走代码的副本，`jscpd` 为 0；加入一条禁止的引用时 `pnpm boundaries` 失败；控制台行为不变，移走的测试仍全部通过。
- **不包含：** 移除控制台的业务操作（DP-07）。
- **代为决定：** 包名 `agent-client`。理由：它是 `agent-api` 的客户端。
- **抽象的理由：** 隔离 API 变化；没有它，两个 UI 会各改一遍。

### DP-02 物流 UI 并行契约

Part of “分离”。Blocked by DP-01。

- **背景：** DP-04、DP-05、DP-06 要并行，必须先固定接口和文件归属。录单、任务、方案与完成在现有控制台中是互不引用的组件组，共同依赖只有 `api.ts`、`labels.ts` 和通用组件。
- **范围：** 在外壳上实现以下契约，业务区域先放占位组件。
  - **会话：** 登录为一个已声明角色、退出、当前操作者。
  - **操作结果：** 统一的执行函数，覆盖执行中、成功提示、原样显示拒绝信息和刷新数据。UI 不判断规则。
  - **数据：** 案例列表、当前案例、当前角色任务的 hook。
  - **插槽和文件归属：**

    | 插槽 | 归属目录 | 负责 |
    |---|---|---|
    | 录入订单 | `src/entry/` | DP-04 |
    | 角色工作台、任务表单 | `src/roles/<role-id>/workspace.tsx`、`src/tasks/` | DP-05 |
    | 方案、完成订单、业务事件 | `src/case-actions/` | DP-06 |

  - 共享控件放在 `src/components/ui/`。DP-04 至 DP-06 期间，共享目录、`package.json`、锁文件和检查配置冻结；要改先报给编排者。
  - `ui/AGENTS.md` 写明要读什么、步骤和产出；`domains/AGENTS.md` 链接到它，并保持在 20 行以内。
  - 测试：角色文件夹或任务文件没有对应的声明时失败，声明的角色缺少文件夹时也失败。
- **验收：** 三个插槽的参数类型已定，占位页面能构建并能以每个角色登录；加入一个未声明的角色文件夹或任务文件时，测试失败。
- **不包含：** 各业务区域的实现。
- **设计规则：** [spec 18.8](spec.md#188-console-ui-and-domain-ui-owner-decision-2026-12-11)：交互行为只用 UI SDK，Tailwind 加 shadcn 风格变量；文件夹名、文件名和代码名一致。界面文案用英文，与现有标签一致。

### DP-03 域 UI 的服务地址和启动器

Part of “分离”。

- **背景：** 启动器只认识一个控制台地址（`tools/launcher/src/services.ts`），coordinator 只托管 `apps/web` 的产物（`apps/coordinator/src/main.ts`）。T9.6 要求 `pnpm start` 打印控制台地址和每个域 UI 的地址。
- **范围：**
  - coordinator 在第二个端口托管域 UI 的静态产物，并提供同一套 `/api`。产物目录和端口由启动器通过环境变量传入，coordinator 不引用任何领域 UI。
  - 启动器按领域查找 `domains/<id>/ui/dist`；领域没有 UI 时照常启动。
  - 启动信息按领域列出地址。
- **验收：** 用临时静态目录的测试覆盖“有 UI”和“没有 UI”；`pnpm start` 和 `pnpm start:a2a` 都打印两个地址，且两个地址都返回页面和 `/api/cases`。
- **不包含：** 页面内容；同时运行多个领域。
- **代为决定：** 端口 4180，由 coordinator 托管。理由：避开 agent 的 4101 起和控制服务的 4199；不增加进程，停止任一 agent 时域 UI 仍可用。

### DP-04 物流 UI：录入订单

Part of “分离”。Blocked by DP-02。

- **背景：** 现有录单由 `NewCase.tsx`、`EntryFields.tsx`、`EntrySummary.tsx`、`SamplePicker.tsx` 组成，表单由领域声明生成（`GET /api/entry-form`）。
- **范围：** 在 `src/entry/` 实现：选样例、编辑声明的字段、查看与样例的差异、恢复、提交。表单逻辑使用 DP-01 的包。
- **验收：** 每个样例都能提交并打开新案例；修改一个字段后提交，案例数据包含该修改；服务端拒绝时显示原信息且不丢失输入。
- **不包含：** 修改表单声明。
- **设计规则：** 同 DP-02。

### DP-05 物流 UI：角色工作台和人工任务

Part of “分离”。Blocked by DP-02。

- **背景：** 物流声明 6 个角色（`domains/logistics/src/vocabulary.ts`）。规则包有 8 条人工规则：R13、R20、R21、R22、R34、R35、R39、CUST-MEDI-5；其中 4 条要填写证据。
- **范围：**
  - 每个角色一个工作台，显示该角色在所有案例中的待办、审批步骤和截止时间。
  - `src/tasks/default.tsx` 处理审批和通用证据表单；只有确实需要专用表单的规则才建 `src/tasks/<rule-id>.tsx`。
- **验收：** 8 条规则的任务都能办理；错误角色、缺少证据和重复提交三种拒绝都显示服务端信息，且案例状态不变。
- **不包含：** 方案确认和完成订单（DP-06）。
- **设计规则：** 同 DP-02。

### DP-06 物流 UI：方案、完成订单和业务事件

Part of “分离”。Blocked by DP-02。

- **背景：** 现有操作在 `InvestigationPanel.tsx`（确认或拒绝方案）、`CaseHeader.tsx`（完成订单）和 `DemoActions.tsx`（修改订单、上报事件）。
- **范围：** 在 `src/case-actions/` 实现这四种操作。方案显示领域声明的字段；业务事件先说明情况和后果，确认后才执行。
- **验收：** LOG-004 能上报承运人取消、看到方案并由 transport planner 确认；过期方案被拒绝并显示服务端信息；dispatcher 能完成就绪的 LOG-001。
- **不包含：** 重置演示和故障注入，它们留在控制台。
- **设计规则：** 同 DP-02。

### DP-07 控制台移除业务操作

Part of “分离”。合并条件：DP-03、DP-04、DP-05、DP-06 已合并，且 LOG-001 能在物流 UI 中完成。

- **背景：** spec 18.8 规定控制台不执行业务操作，也不提供业务角色。现在 `App.tsx` 保存当前角色，`RoleBar.tsx` 提供角色菜单，`TaskPanel.tsx`、`NewCase.tsx`、`DemoActions.tsx` 等提供业务操作。
- **范围：**
  - 移除录单、任务办理、方案确认、完成订单、业务事件和角色菜单，以及随之失效的样式、文案和 API 调用。
  - 任务、方案和等待的角色改为只读显示。保留重置、回放和故障注入。
  - 测试：控制台源码不调用任何业务端点。
- **验收：** 上述测试通过，加入一个业务调用时它会失败；控制台的图布局和导航与 [design](design.md) 的约定一致；停止和重启 agent 可在浏览器中展示（关闭 T5.5）。
- **不包含：** 删除服务端的业务端点，物流 UI 要用。
- **设计规则：** 控制台保持现有技术栈和样式。

### DP-08 两个 UI 的浏览器验收和文档

Part of “分离”。Blocked by DP-03、DP-04、DP-05、DP-06、DP-07。

- **背景：** T9.6 的验收需要真实运行证据；`docs/demo-guide.md` 的步骤仍以控制台操作业务。
- **范围：** 用脚本模型在浏览器中走完整流程；更新 `design.md`、`getting-started.md`、`demo-guide.md` 和证据索引。
- **验收：**
  - 在 native 和 A2A 两种模式下，LOG-001 都能在物流 UI 中完成。
  - 每个业务操作都出现在控制台的事件中。
  - 错误角色、缺少证据和重复决定都显示服务端拒绝。
  - 演示脚本每一步都实际执行过，且没有浏览器或服务端错误。
- **不包含：** 新功能。发现的问题另写 issue。

### DP-09 控制台显示判断理由和引用

Part of “分离”。对应 T9.3 工作包 5。

- **背景：** 开放式回答已保存状态、理由、引用和置信度（`packages/agent-core/src/services/open-judgement.ts`）。控制台规则详情只做通用显示（`RuleDetail.tsx:78`），文案仍写 “decided by Jev”（`labels.ts`）。
- **范围：** 规则详情显示理由、引用、置信度和由谁判断；等待人工时说明原因。判断类文案不再固定写 Jev。
- **验收：** 用 `eval/runner/src/judgement` 的三个案例产生的结果做渲染测试，覆盖通过、不确定和低置信度；没有开放式判断的物流规则显示不变。
- **不包含：** 在物流中增加 LLM 判断。
- **限制：** 物流没有开放式判断，所以 M3 没有真实运行画面，只有渲染测试；M4 的保险案例会补上。
- **设计规则：** 控制台保持现有技术栈和样式。

### DP-10 M3 验收材料

Part of “分离”。Blocked by DP-08、DP-09。

- **背景：** M3 归档需要同步的证据、交接和演示脚本，并由用户确认（[branch-strategy](../docs/branch-strategy.md)）。
- **范围：** 与 `milestone/02-logistics-domain` 对比 native 和 A2A 行为；更新 `workflow-progress.md`、`HANDOFF.md` 和 roadmap；列出未验证的内容。
- **验收：** 证据索引写明提交号、命令和结果；F01–F18 与 M2 一致；用户确认后才创建归档分支。
- **不包含：** 推送。

### DP-11 领域契约收口

Part of “契约”。对应 T9.8 前半部分。

- **背景：** 规则引擎和 guide 仍用 `mixing` / `mixingMatrix`（`packages/domain-contract/guide.md:300`、`packages/agent-api/src/wire.ts:190`），契约的用词是 lookup table。`operators.initialRole` 表示控制台的起始角色（`packages/domain-contract/src/define-domain.ts:209`），控制台不再有角色后它没有意义。
- **范围：**
  - 契约、引擎、API 和 guide 统一用 lookup table 的用词。受保护材料保留原字段名，由 `fromMaterialRule` 转换（spec 18.4）。
  - 从契约移除 `initialRole`；控制台在 DP-07 之前以第一个有操作者的角色开始。
  - 重新生成契约快照和 OpenAPI。
- **验收：** 除材料和转换函数外，源码和 guide 中没有 `mixing` 或 `initialRole`；材料锁检查通过且材料没有改动。
- **不包含：** 修改材料。
- **代为决定：** 现在移除 `initialRole`。理由：避免 DP-14 的 agent 学到即将删除的字段，也避免 DP-14 等待 DP-07。

### DP-12 规则核心测试不再读取物流材料

Part of “契约”。对应 T9.8 后半部分。

- **背景：** `packages/agent-core/src/services/agent-summary.test.ts:9` 和 `rule-pack.test.ts:6` 按路径读取 `domains/logistics/materials`。
- **范围：** 改用合成领域夹具；只属于物流材料的断言移到物流领域或 `eval/runner`。
- **验收：** `packages/` 下没有测试引用 `domains/` 的材料；原有每条断言都有对应的新位置，并在报告中列出。
- **不包含：** 修改被测代码。

### DP-13 保险领域验收的准备和权限

Part of “契约”。Blocked by 用户决定。

- **背景：** `.claude/settings.json` 禁止编辑 `domains/*/materials` 下的政策、参数和子目录，所以 agent 无法写保险材料。`scripts/materials-lock.mjs` 会检查每个领域的材料，新增材料后 `pnpm check` 会失败，直到用户运行 `pnpm materials:lock`。
- **范围：**
  - 用户调整权限，使保险材料在编写期间可写，物流材料仍受保护。
  - 在运行前固定验收规程：模型、起始提交、给 agent 的原文、允许读取的文件、记录方式、停止条件和通过标准。
  - 确认保险领域至少有一条由 `llm` 判断的开放式规则，它是第一个使用 LLM judge 的领域（spec 18.7）。
- **验收：** 在 `domains/insurance/materials` 写入测试文件成功，在物流材料写入仍被拒绝，测试文件已删除；规程在 DP-14 开始前提交。
- **不包含：** 编写保险内容。

### DP-14 干净上下文 agent 编写保险领域

Part of “契约”。Blocked by DP-11、DP-13。

- **背景：** AI 原生验收测试见 [verification-plan](../docs/verification-plan.md#ai-nativeness-acceptance-test)：agent 只得到 `domains/AGENTS.md` 和任务 “write the insurance domain”。
- **范围：** 按规程运行一次；记录运行标识、读取的文件和遇到的契约缺陷。编排者在运行中不提供提示。
- **验收：** `pnpm domain:check insurance` 退出码为 0，或者失败已如实记录；记录能证明 agent 只得到规定的输入；重跑不覆盖旧记录。
- **不包含：** 修改规则核心。需要修改时记为契约缺陷（DP-15）。

### DP-15 契约缺陷处理和 M4 验收

Part of “契约”。Blocked by DP-14。

- **背景：** 规则核心的改动必须记为领域契约缺陷，不能藏在领域里（spec 18.2）。保险领域不需要域 UI，控制台显示它的案例（spec 18.8）。
- **范围：** 逐条核实并修复缺陷，每条加回归测试；如果修复改变了 agent 会读到的契约，重新运行 DP-14；用 `DOMAINS=insurance` 在控制台查看案例和判断理由；用户审阅内容后锁定材料。
- **验收：** 两个领域都通过 `pnpm domain:check --all`；每条缺陷有结论；控制台显示保险案例且没有物流用词；用户确认后归档。
- **不包含：** 保险领域 UI；T8.7 的跨领域协作。
- **限制：** 控制台只读且保险没有 UI，所以人工任务只能通过 API 或测试办理，不能在页面上演示。

### DP-16 组件清单和映射格式

Part of “映射”。

- **背景：** T9.5 要求映射每个组件，包括控制台、域 UI 和故障注入。组件目录见 [design 第 2 节](design.md#2-folders)。
- **范围：** 新建并登记 `docs/cloud-mapping.md`：组件清单、每行必填字段（服务、状态、来源、核实日期、是否自研、迁移要改什么）和 Terraform 模块的能力划分。加入检查：缺少组件或必填字段时失败。
- **验收：** 清单覆盖 `apps/`、`packages/` 和域 UI 的每个运行组件；删除一行时检查失败。
- **不包含：** 填写云服务。
- **检查的理由：** 防止新增组件后映射遗漏而无人发现。

### DP-17 AWS 映射和 Terraform 模块

Part of “映射”。Blocked by DP-16、用户决定（安装 Terraform）。

- **背景：** [AWS 调研](../docs/research/aws-durable-agent.md) 核实于 2026-12-07，仍列有未核实项，例如 AgentCore 配额和多数 Terraform 参数。本机没有安装 Terraform。
- **范围：** 填写 AWS 列，优先托管服务；重新核实要用到的未核实项；编写 `infra/terraform/aws` 模块并固定 provider 版本。
- **验收：** 每行有来源和日期，未核实的明确标记；每个模块 `terraform validate` 通过；没有执行 `plan` 或 `apply`，也没有使用云凭据。
- **不包含：** 部署、成本比较。

### DP-18 Azure 映射和 Terraform 模块

Part of “映射”。Blocked by DP-16、用户决定（安装 Terraform）。

- **背景：** [Azure 调研](../docs/research/azure-durable-agent.md) 核实于 2026-12-07。Durable Task Scheduler 没有找到 azurerm 资源，要用 azapi。
- **范围：** 与 DP-17 相同，对象为 Azure 和 `infra/terraform/azure`。
- **验收：** 与 DP-17 相同；使用 azapi 的地方写明原因。
- **不包含：** 部署、成本比较。

### DP-19 映射汇总和 M5 验收

Part of “映射”。Blocked by DP-17、DP-18。

- **背景：** 观众要能看到多对多关系和迁移会强制的设计改动（spec 18.3）。
- **范围：** 汇总两个云的差异、自研部分和设计改动；抽查来源；准备演示说明和证据。
- **验收：** 映射检查通过；抽查每个云至少 5 条来源并记录结果；用户确认后归档。
- **不包含：** 实施迁移。

### DP-20 修复 `ws` 高危告警

Part of “维护”。Blocked by 用户决定。

- **背景：** `pnpm security` 报告 1 条高危：`ws` 低于 8.23.0 有内存耗尽风险（GHSA-37g9-w4hg-h9qr），来自 `@earendil-works/pi-ai` 的间接依赖 `@google/genai` 和 `openai`，共 12 条路径。CI 会运行 `pnpm security`，因此会失败。告警在安装 UI 依赖之前就存在。
- **范围：** 先看上游版本是否已修复；没有时用 pnpm override 固定到已修复的 `ws` 版本。
- **验收：** `pnpm security` 退出码为 0；锁文件中没有低于 8.23.0 的 8.x 版本 `ws`。
- **不包含：** 升级其他依赖。

## 待用户决定

| 决定 | 影响 | 建议 |
|---|---|---|
| 保险材料的写入权限和锁定时间 | DP-13 | 编写期间只开放 `domains/insurance/materials`，审阅后锁定 |
| 安装 Terraform 并下载 provider | DP-17、DP-18 | 同意安装，只运行 `init` 和 `validate` |
| 升级间接依赖 `ws` | DP-20 | 同意；小改动，并能恢复 CI |
| M3、M4、M5 的验收和归档 | DP-10、DP-15、DP-19 | 每个里程碑单独确认 |
| 放宽 roadmap 的依赖：T9.4 不再依赖整个 T9.6，T9.8 不再依赖 T9.3 | roadmap | 同意；它们只影响顺序，契约改动已由 DP-11 承担 |
