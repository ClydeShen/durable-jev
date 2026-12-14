# 演示脚本

主线约 20 分钟，后期证据段另加 5–8 分钟。每个场景先说"这一段展示什么"，再按表格一步步操作：**点什么 → 屏幕上会看到 → 你说什么**。界面是英文的，按钮名用粗体标出。

---

开场定位：这套 POC 验证由 durable agents 组成的规则引擎，能否通过明确契约替换 policy、配置 Jev 等决策模型、以 A2A 标准协作，并在等待、重启和失败时保持正确行为。代码工作量减少多少是附带测量，尚未测量的收益不作结论。

## 开场前 1 分钟

1. 终端运行 `pnpm start`，等日志出现 `"✔ Durable Jev demo is ready"`，终端会同时打印两个地址：**Console UI**（<http://localhost:4100>）和 **Logistics UI**（<http://localhost:4180>），并自动打开 Console UI。现场建议把两个页面并排打开（或分标签页切换）。
2. 在 **Console UI（`4100`）** 右上角点 **Reset demo**，所有案例回到初始状态。
3. 在 **Console UI（`4100`）** 左上 **Playback speed** 选第二个图标 ▶▶（中速）。四个图标从左到右是慢、中、快、实时；选实时（⚡）不放动画。

默认是 scripted：Jev 答案按记录回放，调查下一步由可复现的手写策略选择。开场说清楚；只有实际以 live 模式运行时，才能说本次由真实模型判断。

如展示后期证据段，先运行 `pnpm check`。再运行 `pnpm eval:policy-change`、`pnpm eval:investigation`、`pnpm eval:gate-change`，按各命令末尾 **Report:** 路径打开同目录的 `report.md` 并预览。展示草稿恢复时另运行 `pnpm eval:evidence-draft`，打开其输出的 `report.json`。现场直接切到报告，不等待实验重跑；这些实验使用独立数据，不会修改正在演示的订单。

两个界面的分工：
- **Console UI（<http://localhost:4100>）** 是只读后台观测台与演示控制台（无角色切换、无业务操作按钮）：顶部是 **Policy** 和 **Reset demo**；左边是 **Playback speed**、**Cases** 和 **Agents**（含 **Stop** / **Restart** 故障注入）；中间是当前案例头部（含 ↻ **Reset this case**、**Next**、只读 **Investigation** 卡片）和 **Agents / Rule graph / Timeline** 三个视图；右边是只读的 **Open tasks**（跨所有角色）。
- **Logistics UI（<http://localhost:4180>）** 是物流业务前端：先在角色登录页点 **Sign in** 选一个角色进入；顶部有 **New order**、订单下拉框和右上角角色菜单（可直接切换角色或 **Sign out**）；主体分 **Workspace** 和 **Orders (8)** 两个标签页，左侧按当前角色显示待办表单，右侧显示当前订单卡片（标题为订单号如 **LOG-001**，含 **Confirm dispatch**）、调查提案（**Reject** / **Confirm reroute**）和 **Order events**（**Change the order** / **Report an incident**）。

**Order events** 里的 **Change the order** 和 **Report an incident** 按钮会先弹出一个小场景框：上半部分 **What happened** 讲发生了什么、谁要怎么办、难点在哪；下半部分 **When you apply it** 讲引擎会怎么处理。照着念就是一段口播："有时候会遇到这种情况……这时引擎会……"，然后点确认（**Apply change** 或 **Report incident**），切回 Console UI 看引擎重新计算。点 **Cancel** 就不执行。

Console UI（`4100`）每个案例头部右上都有一个 ↻ 图标（**Reset this case**）：只把这个案例恢复到刚收到订单时，从第一条规则重新回放，其他案例不受影响。演砸了就点它。

---

## 场景总览

| # | 案例 | 这一段展示什么 | 时长 |
|---|---|---|---|
| 1 | 任意 | 5 个 agent 各管一块业务，只靠结果协作 | 2 分钟 |
| 2 | LOG-001 | 规则自动判断，人只做必须人做的事；放行前系统再核一遍 | 2 分钟 |
| 3 | 新订单 | 一张订单从进门开始，所有规则逐条判断；改一个字段结果就变 | 3 分钟 |
| 4 | LOG-004 | 主线：承运商取消，模型提议、规则把关、人拍板，变更只重算受影响的部分 | 6 分钟 |
| 5 | LOG-003 / LOG-005 | 审批不能越权、不能一个人签两步 | 2 分钟 |
| 6 | LOG-007 | 规则再多，每单只算用得上的那几条 | 2 分钟 |
| 7 | LOG-008 | 资料变了，旧的批准作废；没受影响的待办继续有效 | 2 分钟 |
| 8 | LOG-006 | 进程挂了不丢任务 | 1 分钟 |
| 9 | 政策变更报告 | 门槛改了，旧单怎么继续、哪里需要重新审批 | 3 分钟（可选） |
| 10 | 调查对照报告 | 候选方案变了，执行路径与恢复结果如何变化 | 2 分钟（可选） |

---

## 场景 1｜一眼看全局（2 分钟）

**这一段展示：** 5 个 Durable Jev Agent，每个对应一块业务；它们各有数据库，通过消息接收案例资料、交换检查结论。（本场景全程在 **Console UI** `4100` 操作。）

| # | 点什么 | 屏幕上会看到 | 你说 |
|---|---|---|---|
| 1 | Console UI（`4100`）左侧选 **LOG-004**，中间点 **Agents** | 5 张 agent 卡片和它们之间的箭头 | "每张卡片是一个 agent，负责一块业务：接单协调、货物合规、运输计划、商务、目的地合规。" |
| 2 | 指着卡片上的小标签（Expression / Judgement / Lookup table / Human / Code / Combined） | 每个 agent 的规则构成，即每条规则的 evaluation kind | "多数规则是配置：公式、判断问题、查表和人工审批步骤。这里只显示一条专用代码规则，不代表整个系统只写了一条代码，也不代表生成和审核成本已经测完。" |
| 3 | 指着箭头上的数字 | 例如商务 → 订单协调 "4" | "箭头表示一个 agent 用到另一个 agent 的结论，数字是用到几条；各自的数据库仍然独立。" |
| 4 | 点 **Cargo assurance** 卡片 | 右侧打开 agent 名片，**Domain** 一行显示 logistics 和版本 | "名片上写着它负责什么、要哪些人参与、属于哪个领域。Agent Card 和 `/agent/summary` 也报告同样的领域、规则包和 evaluation kind。" |
| 5 | 名片底部展开 **What is a Durable Agent?** | 五条特性 | 挑一句讲："进程挂了，从断的地方接着跑；等人可以等几天。" |
| 6 | 点名片 **Its rules** 标题旁的右箭头图标（提示 **Show its rule graph**）；也可回到 **Agents** 双击 **Cargo assurance** 节点 | 只显示货物合规的规则，虚线框是别的 agent 的规则 | "这是它内部的规则流程，虚线是它依赖的外部结论。" |
| 7 | 点视图标签旁的开关 **Only Cargo assurance** | 关掉显示全部规则，再打开又只看这个 agent | "随时可以在单个 agent 和整张规则图之间切换。" |

看不懂颜色时，点击视图标签右侧的 **Legend**，会展开每种颜色和标记的说明，可以直接念。

---

## 场景 2｜LOG-001：普通货正常放行（2 分钟）

**这一段展示：** 规则判断普通货可继续，人完成装车；放行前先同步检查，再在事务里核对当前版本和放行结果。

| # | 点什么 | 屏幕上会看到 | 你说 |
|---|---|---|---|
| 1 | Console UI（`4100`）左侧选 **LOG-001**，点 **Rule graph** | 几乎全绿，只有 R39（装车）和 R40（放行）在等；头部 **Next** 栏显示 `Warehouse operator` | "规则都自动判完了，现在只等仓库装车。" |
| 2 | 切到 Logistics UI（`4180`），在角色卡片上点 **Warehouse operator** 下的 **Sign in**（或右上角色菜单切到 **Dispatcher**），选中 **LOG-001** | **Dispatcher** 视角下右侧 **LOG-001** 订单卡片没有 **Confirm dispatch** 按钮，**Waiting for** 显示 `Warehouse operator` | "调度员现在还不能发运，系统知道卡在哪。" |
| 3 | Logistics UI（`4180`）右上角色菜单切到 **Warehouse operator**（`wen`）；**Workspace** 里 `R39` 只填 **Load scan ID**，留空 **Seal number**，点 **Complete and submit** | 顶部状态条与提示框原样显示缺少证据，被拒 | "少填一项都不行，证据要求写在规则里，不是靠人记。" |
| 4 | 补上 **Seal number**，再点 **Complete and submit**，然后看 Console UI（`4100`） | 规则图按顺序回放：wen 完成 R39 → R39 通过 → R40 通过 | "装车一完成，放行规则自动通过。" |
| 5 | 回到 Logistics UI（`4180`）右上角色菜单切到 **Dispatcher**（`dee`），在右侧 **LOG-001** 订单卡片点 **Confirm dispatch** | 状态变成 **✓ Dispatched**（Console UI `4100` 同步变成 **Dispatched**） | "发运那一刻系统再核一遍放行条件和资料版本，通过才算数。" |

---

## 场景 3｜新订单：从下单开始（3 分钟）

**这一段展示：** 一张订单从进门开始，每个 agent 从第一条规则开始逐条判断；改一个字段，结果真的会变。

| # | 点什么 | 屏幕上会看到 | 你说 |
|---|---|---|---|
| 1 | Logistics UI（`4180`）顶部点 **New order** | 左侧显示 **New order** 表单，右侧是 **Order summary** | "现在我扮演客户下一张单。表单已经按样例填好。" |
| 2 | **1 Pick a sample** 选 **LOG-002**（冷链疫苗） | 表单按 LOG-002 重新填好 | "这是一单冷链疫苗，送到一家诊所。" |
| 3 | **2 Customer and delivery** 里 **Handover** 改成 **Curbside** | 右侧 **Order summary** 的 **Changed** 一栏出现 **Customer and delivery** 徽章与 **Restore sample** 按钮 | "我改一个地方：路边交接。诊所的合同里写着不收路边交接。" |
| 4 | 点右侧 **Submit order**，切回 Console UI（`4100`）左侧选新出现的 **LOG-002-N1** | Console UI 打开 **Rule graph**，字幕从 "Order coordination receives the new order" 开始，规则一条条亮起 | "订单进门了，每个 agent 只判断自己负责的规则，判完把结论交出去。" |
| 5 | 等回放结束（或点字幕右侧的 ⏭ 图标跳到结尾） | 案例状态 **On hold**，CUST-MEDI-1 是红色 | "就因为改了交接方式，客户条款不通过，订单暂停。样例本身没有这个问题。" |

---

## 场景 4｜LOG-004 主线：承运商临时取消（6 分钟）

**这一段展示：** 调查通过工具查资料、拿规则试算备选方案，但只能提议；人确认之后订单才变。默认 scripted 用手写策略选择下一步，live 才由模型选择。变更后只重算受影响的规则，旧的签核作废要重签。

要点三句话：**模型提议、人拍板；规则替它把关；变更只重算受影响的部分，每一步可追溯。**

| # | 点什么 | 屏幕上会看到 | 你说 |
|---|---|---|---|
| 1 | Console UI（`4100`）左侧选 **LOG-004**，点 **Rule graph** | 头部 **Next** 栏写着合规审核员、仓库操作员各有待办 | "这是一单冷链受控药品，要两个人签字。" |
| 2 | 切到 Logistics UI（`4180`）选中 **LOG-004**，右上角色菜单切到 **Warehouse operator**；`CUST-MEDI-5` 填 **Recipient's name** 和 **Delivery note number**，点 **Complete and submit** | Console UI 回放 CUST-MEDI-5 通过 | "诊所要求写明收货人，这是合同里计划看不出来的部分，交给人确认。" |
| 3 | Logistics UI（`4180`）切到 **Compliance reviewer**（`alice`），`R13` 点 **Approve** | Console UI 字幕最后停在 "R13 waits for the quality reviewer" | "审批链第一步完成，第二步要另一个人。" |
| 4 | Logistics UI（`4180`）切到 **Quality reviewer**（`bob`），`R13` 点 **Approve** | Console UI 中 R13 通过，只剩装车 | "两步由不同的人签，规则里写着 Four eyes。" |
| 5 | Logistics UI（`4180`）右侧 **Order events** 点 **Report an incident**，弹窗念给观众听（"Primary carrier Polar cancels…"，会发生什么），点 **Report incident**，切回 Console UI（`4100`） | 订单和规则都没变；Console UI 字幕依次显示调查每一步：读订单 → 查 LEG-1 的备用运力 → 预检三个方案 → 提交建议 | "现在出意外：承运商取消了。调查开始工作，但注意，订单一个字都没变。" |
| 6 | 看 **Investigation** 卡片（Logistics UI 右侧或 Console UI 上方） | 建议改派到 OFF-FROST-0630，额外费用 $800，规则预检全绿；**The helper's reasoning** 里写着另外两个为什么不行 | "它把每个备选方案拿去给规则试算，挑出全部通过里最便宜的那个，理由写得清清楚楚。" |
| 7 | 在 Logistics UI（`4180`）切到 **Warehouse operator**，在 **Investigation** 卡片点 **Confirm reroute** | 服务端拒绝并在顶部状态条报错（仅 **Transport planner** 可确认）；Console UI 上方的调查卡片则不带操作按钮，只写 `Awaiting Transport planner` | "不是谁都能拍板。" |
| 8 | Logistics UI（`4180`）切到 **Transport planner**（`pat`），点 **Confirm reroute**，切回 Console UI（`4100`） | 订单生成第 2 版 r2；字幕先说一批结果失效（紫色），再逐条重算 | "人确认了，订单才变。只有用到路线、承运商、报价的规则重算。" |
| 9 | Console UI（`4100`）回放结束后看 **Rule graph** | 重算过的方块带 **↻ r2**；R13 详情里 "Decided again after r2 (route, carrier, quote)"；新出现 R35 额外费用审批 | "带 ↻ r2 的是重算过的，没带的直接沿用。旧的签核作废，要重签；多出来的运费要商务批。" |
| 10 | Logistics UI（`4180`）切到 **Commercial manager**（`carol`），`R35` 点 **Approve**；再按第 3、4 步分别切到 **Compliance reviewer** 和 **Quality reviewer** 各签一次 `R13` | R13 重新通过 | "费用批了，签核重做。" |
| 11 | Logistics UI（`4180`）切到 **Warehouse operator** 完成 `R39`（填 **Load scan ID**、**Seal number**，点 **Complete and submit**），再切 **Dispatcher** 点 **Confirm dispatch** | **✓ Dispatched**（Console UI 同步显示 **Dispatched**） | "整单放行。" |
| 12 | Console UI（`4100`）点 **Timeline** | 每一次查资料、试算、建议、确认都按时间排好，点一行看细节，再点 **Technical details** 看原始记录 | "谁、什么时候、因为什么做了什么，全部可追溯。" |

---

## 场景 5｜审批不能越权（2 分钟）

**这一段展示：** 审批规则由系统强制：错的角色签不了，同一个人签不了两步，只批一半也放不了行。

**LOG-003：商务主管不能替合规签字**

| # | 点什么 | 屏幕上会看到 | 你说 |
|---|---|---|---|
| 1 | Console UI（`4100`）选 **LOG-003** | 状态 **On hold**：安全说明和货物描述对不上 | "受控货的文件对不上，直接暂停。" |
| 2 | Logistics UI（`4180`）选 **LOG-003**，右侧 **Order events** 点 **Change the order**，弹窗说明改了什么（"Customer supplies the correct safety data sheet"，documents，进入 r2），点 **Apply change** | Console UI 回放：一批结果失效后重算，出现合规签核 R13 | "客户补了文件，只重算跟文件有关的规则。" |
| 3 | Logistics UI（`4180`）切到 **Commercial manager** | **Current order · LOG-003** 显示 `No open commercial approval tasks.`（而 Console UI 右侧 **Open tasks** 可看到 R13 属于 `Compliance reviewer`） | "商务主管看不到这张任务，签不了。" |
| 4 | Logistics UI（`4180`）切到 **Compliance reviewer**，`R13` 点 **Approve** | R13 通过 | "必须合规审核员签。" |

**LOG-005：两个审批缺一不可，同一个人不能签两步**

| # | 点什么 | 屏幕上会看到 | 你说 |
|---|---|---|---|
| 1 | Logistics UI（`4180`）选 **LOG-005**，**Order events** 点 **Change the order**（"Reroute via a detour, surcharge 13,000"；改 route 和 quote），点 **Apply change** | Console UI 出现两个审批：R34 超授信例外、R35 额外费用 | "改派后超出授信，又多了运费，这是两件独立的事。" |
| 2 | Logistics UI（`4180`）切到 **Commercial manager**，`R35` 点 **Approve** | 仍然等 R34 | "只批一个，照样放不了行。" |
| 3 | `R34` 点 **Approve**（Step 1 of 2） | R34 进入 Step 2 of 2 | "超过二级额度要两名商务主管。" |
| 4 | Step 2 of 2 再点 **Approve** | 顶部状态条与提示框提示同一个人不能批同一审批链的两步 | "同一个人签第二次，系统拒绝。这一步要换另一位主管来签。" |

（Logistics UI 每个角色只有一位演示操作人，所以 LOG-005 演到被拒为止；完整流程由 `pnpm replay` 验证。）

---

## 场景 6｜LOG-007：规则再多也只算用得上的（2 分钟）

**这一段展示：** 108 条专项规则（各国进口要求、各客户合同条款）只对特定订单生效，每单先挑出适用的几条，其余不评估。另外，两段运输里任一段不行，整单都不能走。

| # | 点什么 | 屏幕上会看到 | 你说 |
|---|---|---|---|
| 1 | Console UI（`4100`）选 **LOG-007**，点 **Rule graph** | 顶部栏：**Specific rules** · **8 apply to this order** | "规则库有 150 条，其中 108 条只对特定国家、商品或客户生效。这单用得上 8 条，另外 100 条根本不算。" |
| 2 | 鼠标停在 **Specific rules** 上 | 弹出提示 `Of 108 destination and customer-specific rules`（其余既不评估也不显示） | "商品类别由 Jev 从货物描述判断，拿不准就多选几类，宁多勿漏。" |
| 3 | 指着状态 **On hold** | 中转站不支持冷链 | "第一段没问题，但中转站不能冷藏，整单不能走。" |
| 4 | Logistics UI（`4180`）选 **LOG-007**，**Order events** 点 **Change the order**（"Reroute via Glacier Cold Hub"；改 route），点 **Apply change**，看 Console UI（`4100`） | 只重算路线相关的规则，暂停解除 | "换一个能冷藏的中转站，只重算受影响的部分，就能继续了。" |

---

## 场景 7｜LOG-008：旧的批准不能沿用（2 分钟）

**这一段展示：** 质量审核员按旧包装批过的偏差，货物再次受损后自动作废；没受这次变化影响的待办继续有效。

| # | 点什么 | 屏幕上会看到 | 你说 |
|---|---|---|---|
| 1 | Logistics UI（`4180`）选 **LOG-008**，切到 **Quality reviewer**，`R20` 点 **Approve** | 质量处置通过，只剩装车和收货人确认 | "质量审核员按当前包装批了温控偏差。" |
| 2 | Logistics UI（`4180`）**Order events** 点 **Change the order**（"Inspection finds a cracked shell…"；改 cargo），点 **Apply change** | 订单进入 r2：R20 作废重开，新增重新包装 R21 | "货物又坏了，刚才的批准是按旧状态做的，自动作废。" |
| 3 | Logistics UI（`4180`）切到 **Warehouse operator**；同时可在 Console UI（`4100`）**Timeline** 查看事件 | `CUST-MEDI-5` 仍在待办里可照常提交；Console UI 时间线里写着 "Task carried to new revision" | "收货人这张任务跟货物状态无关，所以直接转到新版本，不用重来。" |
| 4 | Logistics UI（`4180`）依次完成 `R21`（**New packaging ID**、**Photo reference**，点 **Complete and submit**）、`R22`（**Retest temperature (0.1 °C)** 填 46，**Photo reference**，点 **Complete and submit**），再切 **Quality reviewer** 批 `R20` | R20 按新版本重新通过 | "重新包装、复测，再按新状态批一次。" |

---

## 场景 8｜LOG-006：进程挂了不丢任务（1 分钟）

**这一段展示：** agent 进程崩溃再重启，等人的任务原样回来，接着办。（本场景在 **Console UI** `4100` 操作。）

| # | 点什么 | 屏幕上会看到 | 你说 |
|---|---|---|---|
| 1 | Console UI（`4100`）选 **LOG-006** | 左下 **Agents** 列表每个 agent 旁都有 **Stop** | "停止和重启 agent 不属于任何角色，谁都可以直接杀进程。" |
| 2 | **Cargo assurance** 旁点 **Stop** | 它变成 **Offline**；右侧 **Open tasks** 中它负责的待办（R20、R21）消失，这单也放不了行 | "货物合规 agent 挂了。" |
| 3 | 点 **Restart** | 恢复在线，质量处置 R20 和整改 R21 原样回来 | "重启后从断的地方接着跑，任务一个没丢。" |

更多故障场景在终端跑 `pnpm faults`：22 个场景，包括调查到一半、预订已写入、等人审批时真实杀进程再恢复，以及 F19-F22 在合成领域上展示 LLM 判断，报告写在 `var/reports/faults.md`。

---

## 场景 9｜政策门槛变了，已有订单怎么办（3 分钟，可选）

**这一段展示：** NZD 500 → 750，只有严格超过门槛才需要商务审批。当前 UI 没有政策切换按钮；这里展示隔离实验报告，不把 UI 的订单变更按钮说成政策发布。

| # | 操作 | 会看到 | 你说 |
|---|---|---|---|
| 1 | 切到提前打开的政策变更 `report.md`，找到 **parameter-and-rule-version → Full workflow and process recovery** | 两种旧单策略及 NZD 600/800 的结果 | "业务要求改了。关键是旧单继续用旧规则，还是重新按新规则判断。两种都测。" |
| 2 | 指着 `pinned / 600 / false` 和 `re-evaluate / 600 / false` 两行 | 前者仍等审批；后者不再需要审批，旧任务被拒绝 | "同一金额，沿用旧政策要批；按新政策重评就不用批，旧任务也不能再操作。" |
| 3 | 指着 `re-evaluate / 800 / true` | 已经批过仍出现一个进一步审批 | "显式更新规则版本能清理旧任务，但也可能要求重签。这个人工成本必须算进去。" |
| 4 | 向上看 **parameter-only** 的 NZD 600 重评行 | 规则不适用，但旧任务仍打开，迟到审批被接受 | "只改数字还不够。这是已记录的限制，不能据此宣传政策迁移完全自动。" |
| 5 | 看 **Recovery/control problems**；需要细节时打开相邻 `report.json` 的 `recovery` | 不间断、变更前中断、变更后中断的比较 | "48 次完整流程里，32 次经过进程恢复，结果与对照一致，没有重复订舱或放行。这里验证的是业务 SQLite 的连续性。" |

技术 CEO 要看源码时，在仓库终端运行 `git diff baseline-2026-10-24-r2..HEAD -- packages`，说明当前实验复用了原核心，业务包只增加了本地 agent 的关闭方法；再打开 `eval/runner/src/policy-workflow.ts` 看实验接线。编写工具和实验准备也属于成本，要一并看 `git diff baseline-2026-10-24-r2..HEAD -- tools eval/runner`。这里尚未做保险迁移，不能把当前小改动说成保险的迁移成本。

## 场景 10｜调查路径与 Pi 恢复的对照（2 分钟，可选）

**这一段展示：** 相同工具和规则，候选条件变化时走不同路径；对比有无持久化检查点。两种决策策略都是手写的，不作为模型优于固定流程的证据。

| # | 操作 | 会看到 | 你说 |
|---|---|---|---|
| 1 | 切到调查实验的 `report.md`，找到 `first-valid` 条件下、`Restart=false` 的两种策略 | 首个合格就停止检查 1 次；全部检查策略检查 3 次；同一建议 | "我们先把工具与执行边界测清楚。普通确定性代码也可以提前停止，不能把少查两次算成 AI 的优势。" |
| 2 | 指着 `no-valid` 和 `no-offers` 的完整运行行 | `ESCALATED`，没有写入建议 | "没有合格方案就交给人，不编造替代运力。" |
| 3 | 对比同一条件的 `memory / true` 和 `durable / true` | 前者 `CHECKPOINT_LOST`，后者恢复为建议或升级人工 | "业务记录还在，但内存里的调查进度丢了。Pi 持久化保留了完成的步骤，恢复后不重读已完成的资料。" |
| 4 | 在相邻 `report.json` 找一次成功建议的 `wrongRole`、`confirmation`、`repeatedConfirmation` | `ROLE_NOT_ALLOWED`、`ACCEPTED`、`NOT_PROPOSED` | "助手没有直接改订单的权力；计划员确认一次才产生新版本，重复确认被拒绝。" |

如果问“那模型到底能节约多少”：回答“这一步证明执行和恢复机制；真实模型与固定流程的质量、人工投入比较仍待测量”。内存组的预期失败检查通过，不等于内存组恢复成功。

## 场景 11｜增加审批人和证据要求（2 分钟，可选）

**这一段展示：** 不只是改金额，还能改审批链和证据要求；已有任务如何处理，会影响人工成本。仍展示隔离报告，不在 UI 发布政策。

| # | 操作 | 会看到 | 你说 |
|---|---|---|---|
| 1 | 切到 gate-change 的 `report.md`，找 P2 的 `re-evaluate / true` 两行 | `same-version` 再签 1 次，`new-version` 再签 2 次 | "新增质量审核后，保留旧签名和整条链重签，工作量不同；旧链元数据也有不一致，不能一概自动迁移。" |
| 2 | 找 P3 的 `same-version / re-evaluate / false` | `Missing report` 是 `ACCEPTED` | "只更新要求，旧任务仍可能接受不完整证据。新订单测试通过，不能证明旧单迁移安全。" |
| 3 | 对比 P3 的 `new-version / re-evaluate / false` 和 `true` | 都要再提交一次；缺报告是 `MISSING_EVIDENCE` | "版本升级能重新要求证据，但已做过的工作也要再提交，这个成本不能漏算。" |
| 4 | 在相邻 `report.json` 找 `authoring.proposal`，打开该路径的 JSON，展开 `attempts` | 第一次因未改版本被拒，第二次通过；`reviewStatus` 仍是 `pending` | "这段回放人工准备的提案，验证校验、留痕和隔离应用。不是模型独立写对了，更不是成本已经降低。下一步才做独立生成和人工审核计时。" |

技术观众可同时打开该运行目录里 `P2-new-version/policy-v1.md`、`rules.json`，定位 R13；再看 P3 的 R21。指出本轮规则核心没有修改；实验和编写工具的准备成本仍计入。不要现场把提案应用到原始物料目录。

技术观众需要源码定位时，打开 `gate-change-packs.ts` 的 `gateMutations` 和 `gate-change.ts` 的 `gateCases`；完整实验说明见 `docs/archive/gate-change-experiment.md`。

## 留底版本的说明

需要查看工作分支、baseline 或历史恢复点时，打开 `docs/branch-strategy.md` 的对应表；当前里程碑状态看 `docs/workflow-progress.md`。不要现场切换工作分支或恢复数据库。

## 场景 12：三条真实 Jev 判断（报告展示，不现场调用）

| # | 操作 | 会看到 | 你说 |
|---|---|---|---|
| 1 | 打开 `docs/archive/jev-probe.md` 的 Observations 表 | 三条真实请求与模拟对照的业务分支一致 | "这里确实调用了真实 Jev，但只替换三个语义判断，其他判断仍是模拟。" |
| 2 | 打开 `docs/archive/jev-probe-evidence.json`，展开 `report.observations` 第一项，对比 `answer` 和 `control` | 文件匹配概率为 0.88，录制答案为 0.94；规则都通过 | "我们保留真实差异，不把模拟概率当模型实测结果。" |
| 3 | 看后两项的 `observed.tasks` | 损坏包装的任务要求 inspectionReportRef；完好包装没有该任务 | "真实语义结果能接入现有规则和人工任务，无需重写引擎；这还不能证明盲测准确率或开发成本下降。" |

不要现场执行 live 批次、live replay 或 models:live-check。真实调用限制与剩余额度应从授权和当前 journal 核实，不从演示脚本推断。

## 场景 13：调查草稿的进程恢复（报告演示）

若观众追问真实模型对照怎么验收，打开 `docs/archive/investigation-experiment.md` 的 Draft model comparison protocol。需要展示输入留痕时，提前运行 `pnpm eval:investigation prepare` 并打开输出的 `comparison-plan.json`：四种报价条件、首个合格即停的固定基线、验收条件和哈希都已记录，模型配置与请求上限仍待单独确认。这是准备清单，不能称为真实模型对照结果。

| # | 操作 | 会看到 | 你说 |
|---|---|---|---|
| 1 | 打开 `pnpm eval:evidence-draft` 输出的 `report.json` | 物流文档、待审草稿及三个 Pi 对照组 | "这段使用现有模拟物流物料，下一步由手写策略选择。" |
| 2 | 展开 `recovery`，对比 `control`、`before-submit`、`after-write` | 后两组退出 137 后恢复，读取各一次、提交各尝试两次，最终都只有一份相同草稿 | "落库后还没返回结果就退出，恢复重试也不会多写一份。" |
| 3 | 展开各组的 `record`、`tasks`、`events` | 订单未改变、未创建审批任务、未放行；只有待审草稿事件 | "这里只记录调查草稿；判断质量和真实模型对照还没有验收。" |
| 4 | 打开 `docs/archive/open-question-pilot.md` 的 Provisional delivery review 和对应结果 JSON | 三个单证／事故／方案变更的调查草稿 | "这些来自独立的新会话，未在项目运行时执行工具，也未独立验收业务结论。" |
| 5 | 技术观众需要边界验证时，运行 `pnpm exec vitest run eval/runner/src/logistics/evidence-tools.test.ts` | 离线测试通过，包含参数拒绝、未注册工具和同库双订单隔离 | "这里核查宿主如何拒绝无效调用，不代表模型已经通过判断质量评估。" |
| 6 | 需要核查模型接口时，打开 `packages/agent-core/src/services/judgement-evaluator.test.ts` 的 provider substitution 分组，运行该文件的测试 | 相同规则／事实替换适配器后结果一致；越界概率和失败响应成为 ERROR | "这里用假传输验证 Jev 接口兼容和宿主校验，还不是不同真实模型的质量比较。" |

## 场景 14：领域契约（报告演示，M1）

这一段展示：规则核心不认识任何行业，行业以"领域"的形式按 `@durable-jev/domain-contract` 契约接入。当前 `domains/` 里只有物流（`domains/logistics`，M2 迁入，见场景 15）；保险在 M4 由新会话按指南编写。现场只演示终端，不切换界面。

| # | 操作 | 会看到 | 你说 |
|---|---|---|---|
| 1 | 打开 `domains/AGENTS.md`，再打开它指向的 `packages/domain-contract/guide.md` | 20 行以内的入口，指南按扩展点和 evaluation kind 分节 | "写领域的人或 agent 只从这里进入，类型定义就是说明书。" |
| 2 | 运行 `pnpm domain:check minimal-does-not-exist` | 明确报出没有这个领域，退出码 1 | "校验命令给出的错误是精确的。" |
| 3 | 运行 `pnpm exec vitest run packages/domain-contract/src/validate-domain.test.ts tools/domain-check` | 测试通过，包括故意写错的领域：未知 evaluator、重复 id、命名违规等 | "每个错误都写明契约类型、规则 id 和合法取值，没有多报也没有漏报。" |
| 4 | 运行 `pnpm check` | 含 API 快照漂移、指南覆盖、词汇检查和依赖边界检查，全部通过 | "契约一改，快照和指南检查就会失败；界面只依赖公开 API，不依赖规则核心。" |

这里是脚本化检查，不是 AI-native 验收：用新会话按 `domains/AGENTS.md` 写出保险领域并通过 `pnpm domain:check insurance`，属于 M4。

## 场景 15：物流领域在 `domains/logistics`（报告演示，M2）

这一段展示：物流不再是规则核心的一部分，而是按同一份契约接入的第一个领域；控制台的文字和下单表单来自领域的声明，对外 API 由一份声明生成。现场只演示终端和源码，不切换界面，不调用真实模型。

| # | 操作 | 会看到 | 你说 |
|---|---|---|---|
| 1 | 打开 `domains/logistics/src/index.ts` | 一个 `defineDomain({...})`：角色、范围、`evaluators`、`tools`、`investigations`、`completion`（闸口规则 R40，角色 dispatcher）、`presentation`；材料目录指向 `domains/logistics/materials` | "物流领域的全部声明在这一处：它认识哪些角色、哪些工具、改派调查怎么跑、哪条规则通过后由谁确认放行。" |
| 2 | 依次打开 `src/tools/get-case.ts`、`src/investigations/reroute.ts` | 工具有 zod 输入输出模式和一句界面活动描述；改派调查只列三个工具（`get-case`、`search-capacity-offers`、`check-plan`），写明负责的 agent（transport-planning）和确认角色（transportPlanner） | "工具的参数和结果是类型，同时就是给模型看的说明；调查只能用声明里的工具，确认的人也写在声明里。" |
| 3 | 运行 `pnpm domain:check logistics` | 每个案例一行：`CASE cases/LOG-001.json ok PASS=29 …`，共 8 行 LOG-001 至 LOG-008，最后 `exit code 0` | "校验命令按契约检查领域声明，再把 8 个样例各跑一遍；这是脚本回放，不是真实模型的结果。" |
| 4 | 运行 `pnpm domain:check minimal-does-not-exist` | `no folder domains/minimal-does-not-exist with a package.json (domains: logistics)`，退出码 1 | "现在 `domains/` 里只有物流一个领域，名字写错会被明确指出。" |
| 5 | 打开 `packages/agent-client/src/client.ts`（`domain` 方法请求 `/domain`）和 `apps/web/src/api.ts`，再打开 `domains/logistics/src/presentation.ts` 和 `entry-form.ts` | Console UI 和 Logistics UI 启动时都通过 `@durable-jev/agent-client` 请求 `GET /api/domain`；状态名（如 `COMPLETED` 对应 Dispatched）、角色名、确认按钮文字 **Confirm dispatch**、下单表单的分组标题 **Customer and delivery** 和字段都在领域文件里 | "Console UI 只读后台、Logistics UI 负责业务，但两边看到的词和下单表单的字段都由领域声明经 `GET /api/domain` 下发，Console UI 和共享客户端里没有物流词汇。场景 2–4 里的按钮名就出自这里。" |
| 6 | 打开 `packages/agent-api/openapi.json`，再运行 `pnpm exec vitest run packages/agent-api apps/coordinator/src/api-contract.test.ts` | OpenAPI 3.1 文档，18 条路径（含 `/domain`）；2 个测试文件、11 个测试通过 | "对外 API 由一份 zod 声明生成类型和 OpenAPI 文档；文档过期测试就失败。协调器的真实响应也逐条按声明解析，对不上就报错。" |
| 7 | 打开 `packages/agent-core/src/ports/index.ts` | 四个接口：`CaseRepository`、`DurableExecution`、`Judge`、`AgentClient`（身份接口在 `service-kit`） | "这是宿主要实现的东西：存储、持久执行、模型判断、传输。换一个实现，规则结果不变；`adapters/` 里是我们自带的 SQLite 实现。" |
| 8 | 运行 `pnpm boundaries` | `✔ no dependency violations found`（当前 530 个模块、1930 条依赖） | "依赖方向由工具检查：规则核心不引用任何领域，端口不依赖服务，控制台与共享客户端只依赖公开 API。" |

这里全是脚本化检查和源码阅读，不是真实模型证据，也不是第二个行业能否低成本接入的证据：保险领域属于 M4。回放、故障和浏览器行为是否与迁移前一致，看 `docs/workflow-progress.md` 记录的验收证据，不在这一场景里现场重跑。

## 后续保险领域的展示位置（尚未实现，不现场操作）

接在场景 9–12 后，用一句话说明下一步：“用一份小型汽车理赔政策，检查金额、资料、人工审批和恢复能复用多少；展示新增物料、领域逻辑、接线和共享核心的完整改动。”当前不展示不存在的领域切换按钮，也不报尚未测量的迁移成本。保险实验完成后，再补实际点击步骤；物流车辆保险通过 A2A 委托保险 agent 是可选收尾。

---

## 收尾：怎么扩展、谁来维护（30 秒）

- **规则编写流程**：`pnpm author "Schedule G"` 在默认 scripted 模式回放已录制提案；live 才调用模型从政策生成。自动校验、审核 diff、回归验证之后才合入，生成和审核成本仍需测量。
- **领域内扩展示例**：目的地合规复用现有服务模板；规则、agent 资料和启动配置仍要准备。跨到保险领域的完整改动还需要实测。
- **换通信方式**：`pnpm start:a2a` 后 Agents 视图显示 "Transport: A2A"，业务结果不变。

---

## 问答：agent 之间怎么协作？

（以下在 **Console UI** `4100` 展示。）

| # | 点什么 | 屏幕上会看到 | 你说 |
|---|---|---|---|
| 1 | Console UI（`4100`）左侧 **Agents** 列表点任一 agent，例如 **Cargo assurance** | 右侧打开 agent 名片 | "每个 agent 都对外发布一张标准的 A2A 名片。" |
| 2 | 名片 **Running** 一栏点 **Agent Card** 后面的 `…/.well-known/agent-card.json` | 弹出 **A2A Agent Card**：名称、版本、JSON-RPC 端点，以及 5 个 skill | "订单协调先读这张名片，知道它在哪、会什么，再通过 JSON-RPC 调用这些 skill：提交案例、重新评估、查询状态、记录人工决定、列出待办。" |
| 3 | 展开 **Raw JSON** | 名片原文 | "这就是标准 A2A 协议的原样内容，任何 A2A 客户端都能读。" |

## 问答：规则原本是怎么写的？

（以下在 **Console UI** `4100` 展示。）

| # | 点什么 | 屏幕上会看到 | 你说 |
|---|---|---|---|
| 1 | Console UI（`4100`）右上角点 **Policy** | 弹窗显示政策原文 Shipment Release Policy（受控文件格式），顶部是各部分的目录 | "这就是规则的原始来源：一份写给人看的政策文档，不是代码。" |
| 2 | 点目录里的 **Schedule H. Customer contract terms** | 跳到客户合同条款，例如 CUST-MEDI-5 Named recipient | "规则编写 agent 从这些条文生成规则；改政策就是改这段文字，再重新生成、回放验证。" |
| 3 | 关掉弹窗，在规则图里点任一规则 | 规则详情里 **What this rule checks** 引用的就是这段原文 | "每条规则都能追溯回原文。" |

## 演示中出状况

| 情况 | 怎么办 |
|---|---|
| 动画太慢 | Console UI（`4100`）字幕右侧点 ⏭ 图标（**Skip to the end**） |
| Console UI 里找不到下单或审批按钮 | Console UI（`4100`）是只读后台与演示控制界面，没有角色菜单和业务按钮；请切到 Logistics UI（`4180`）做业务操作 |
| Logistics UI 里点操作按钮被拒 | 先看 Logistics UI（`4180`）右上角的当前角色对不对；被拒时顶部状态条与提示框会原样显示服务端拒绝原因 |
| 某个案例被点乱了 | Console UI（`4100`）案例头部右上的 ↻ 图标（**Reset this case**） |
| 全部要重来 | Console UI（`4100`）右上角点 **Reset demo** |

真实模型（Jev、调查助手、规则编写）默认关闭，用 `MODEL_MODE=live` 打开，见 [getting-started.md](getting-started.md)。
