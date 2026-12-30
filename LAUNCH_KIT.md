# Context Panic! — 5 渠道首发文案包与新号风控指南

> **统一规范链接**：`https://context-panic.pages.dev/`  
> **统一游戏名**：`Context Panic!`  
> **已生成实机素材（均在项目根目录 `media/` 与 `public/`）**：
> - 封面图（1200×630）：`public/og-image.png`
> - 实机试玩视频（1280×720 MP4）：`media/context-panic-demo.mp4`
> - 实机循环动图（800×450 GIF）：`media/context-panic-demo.gif`
> - 亮色 / 暗色双主题实机截图：`media/screenshot-light.png`、`media/screenshot-dark.png`

---

## 0. 新号风控严厉度总表与安全发布顺序（必看）

| 渠道 | 新号风控等级 | 核心雷区 | 新号安全打法 & 建议时间 |
| :--- | :--- | :--- | :--- |
| **GitHub** | 🟢 **宽松**（已上线） | 严禁刷 Star / 批量刷 Issue | 已发布至 `ccc659/context-panic`，保持自然更新即可。 |
| **itch.io** | 🟢 **宽松** | 勿重复建同名项目；新号首作搜索展示可能有 24~48h 审核延迟 | **第 1 天立刻上**：传包 + 封面 + 2 张截图 + GIF，资料越完整索引越快。 |
| **阮一峰周刊** | 🟢 **宽松** | 勿发纯营销水贴；必须有可体验网址与清晰简介 | **第 1 天可投**：用 GitHub 账号去 `ruanyf/weekly` 开 1 个 Issue 投稿。 |
| **Hacker News (`Show HN`)** | 🟠 **中等偏严** | 严禁找人/小号互赞（会直接 flagged 沉底）；标题忌夸张感叹词；忌删帖重发 | **第 1~2 天可发**：美国工作日早 8~10 点（北京时间晚 21~23 点）发一次，1 分钟内补作者技术首评，真人答疑。 |
| **V2EX (`/go/create`)** | 🔴 **严格** | 新注册号有发帖冷却期（通常需等数天）且需绑定手机+铜币；发错节点或广告味重会被下沉 | **等冷却期过后再发**：只发 `/go/create`（分享创造），先正常回复几个帖子，正文以技术复盘 + 免费开源切入。 |
| **Reddit (`r/WebGames` 等)** | 🔴 **极严（最高危）** | 新号（龄 < 7~30 天 / Comment Karma < 15~50）直接带外链发帖大概率被 AutoMod 秒删，甚至全站 **Shadowban（影封）**；一天连发多版直接触发反垃圾 | **先养号 3~7 天**：每天正常浏览+写几条真诚英文评论攒够 20+ Karma；先发 `r/playmygame`（上传原生 MP4 视频，链接放正文/评论），隔 2~3 天再发 `r/WebGames` 与 `r/vibecoding`。 |

---

## 1. itch.io 详情页（HTML5 网页游戏） 🟢 新号可直接发

- **Title**: `Context Panic!`
- **Short description / Tagline**: `Manage chaotic AI coding agents under a 45-second shift clock before 75% Context Rot melts production.`
- **Kind of project**: `HTML`（上传 `context-panic-itch.zip`，勾选 `This file will be played in the browser`、`Mobile friendly`、`Fullscreen button`，视口 `1280 × 720`）
- **Cover image**: 上传 `public/og-image.png`
- **Tags**: `arcade`, `time-management`, `ai`, `satire`, `browser`, `minimalist`, `singleplayer`, `free`, `html5`, `fast-paced`

**Description（直接粘贴）**：
```markdown
**Context Panic!** is a free, zero-login Neo-Brutalist arcade time-management game where you operate parallel AI coding agents during chaotic 45-second shifts.

🌐 **Play Fullscreen / Full Field Manual & FAQ:** https://context-panic.pages.dev/  
💻 **Source Code on GitHub:** https://github.com/ccc659/context-panic

### How to Survive the Shift
- **Watch the 75% Redline**: Context Rot climbs naturally and jumps `+20%` whenever you **`[1] YELL`** for a `1.8x` speed boost. Cross **75%** and everything turns into **100% SLOP** ($0 on strict clients!).
- **Context Governance (Top CTX Bar)**:
  - `/compact (-6 Quota)` — Cuts Rot by 50% (floor 30%), 35% Amnesia risk. Run it twice on the same ticket and Rot explodes to **100%**!
  - `/handoff (-14 Quota)` — Keeps 90% progress. Clean (`<75%` → `15%` Rot) or Dirty (`≥75%` → `60%` Rot + inherited bug).
  - `/clear (0 Quota)` — Free reset to `0%` Rot, drops the current ticket.
- **Tame Production Faults**:
  - **SLACKING** → `[1] YELL` or `[2] TIP` (-8 Quota, clean)
  - **SERVER BUSY** → Smash `↻ RETRY` 3x
  - **99.9% OVER-OPT LOOP** → Hit `[3] STOP`
  - **Shared 5H Quota hits 0** → All desks downgrade to chaotic **4-bit Gremlin**!
- **Controls**: Mouse / Touch 1-tap, or Keyboard `←/→` (switch pane), `1/2/3` (YELL / TIP / STOP), `SPACE` (ALL HANDS!), `H` (Pause Quick Guide).

100% free, zero external requests, Web Audio procedural retro synth SFX, works on desktop & mobile.
```

---

## 2. Hacker News — `Show HN` 🟠 中等偏严（禁刷赞/禁重发）

- **URL**: `https://context-panic.pages.dev/`
- **Title**:
  ```text
  Show HN: Context Panic – A 45s browser arcade game about Context Rot and AI agents
  ```
- **发帖后立刻发的第一条作者评论（极关键）**:
  ```text
  Hi HN — I built Context Panic! as a tiny satirical arcade game about babysitting parallel AI coding agents during a 45-second shift.

  Play in browser (free, zero login, zero API keys, zero external network requests): https://context-panic.pages.dev/
  Source: https://github.com/ccc659/context-panic

  The mechanics came straight from daily AI-assisted dev pain points:
  - 75% Context Rot Redline: yelling (`[1] YELL`) gives a 1.8x speed boost at +20% Rot, but crossing 75% turns output into 100% Slop ($0 on strict clients) and causes dirty handoffs.
  - `/compact` vs `/handoff` vs `/clear`: `/compact` is cheap (-6 quota) with a 35% amnesia downgrade risk, and compacting twice on the same ticket blows Rot straight to 100%.
  - Faults: Whale-R stalls on "SERVER BUSY" (3x retry to wake), agents get stuck in "99.9% refactoring variable names to be poetic" loops (hit `[3] STOP`), and burning shared 5H quota to 0 downgrades every desk to a chaotic "4-bit Gremlin" (0 quota burn, 70% Slop).

  Tech notes: Phaser + TypeScript, core FSM/economy logic decoupled from DOM and tested with Vitest, strictly delta-time driven (no setTimeout/setInterval timers), procedural Web Audio API retro synth SFX, and a Light/Dark Neo-Brutalist UI that works down to 360x800 mobile.

  Would love any feedback on the Monday pacing, clarity of the 75% redline, or ideas for Day 2–5 chaos mechanics!
  ```

---

## 3. Reddit（`r/WebGames` & `r/vibecoding` / `r/ChatGPTCoding`） 🔴 极严（务必先养号 3~7 天攒 20+ Karma）

### 版本 A：`r/WebGames`（Link Post 指向 `https://context-panic.pages.dev/`）
- **Title**:
  ```text
  [HTML5] Context Panic! – A 45-second arcade game about managing chaotic AI coding agents before 75% Context Rot melts production
  ```
- **首条补充评论**:
  ```text
  Free browser arcade time-management game — no login, no downloads, works on desktop & mobile (1-tap or keyboard `1/2/3/SPACE/H`).

  Core loop: keep Context Rot under the 75% redline using `/compact`, `/handoff`, or `/clear`, deal with Server Busy / 99.9% over-optimization loops / Confident Slop, and hit Monday's $350 KPI before your shared 5H quota hits 0 and downgrades everyone to a 4-bit Gremlin.

  Press `H` or click `?` in the top right anytime to pause and check the quick guide. Feedback on difficulty and pacing is super welcome!
  ```

### 版本 B：`r/vibecoding` / `r/ChatGPTCoding` / `r/LocalLLaMA`（带实机截图或 15s GIF）
- **Title**:
  ```text
  I turned Context Rot, /compact amnesia, and 4-bit quantization fallback into a 45-second browser arcade game
  ```
- **Body**:
  ```text
  Got tired of watching coding agents stall at 99.9% refactoring variable names or silently routing to mini-lite, so I turned the experience into a free 45-second Neo-Brutalist browser arcade game: **Context Panic!**

  Play here (no login, no API key, works on phone & desktop): https://context-panic.pages.dev/
  Open source on GitHub: https://github.com/ccc659/context-panic

  Highlights:
  - `[1] YELL` boosts speed 1.8x, but adds +20% Context Rot — cross the **75% Redline** and output turns into pure Slop
  - `/compact` saves progress with a 35% Amnesia risk (and a 2nd compact on the same ticket explodes Rot to 100%)
  - Burn your shared 5H quota to 0 and all desks downgrade to **4-bit Gremlin** (free to run, 70% Slop)

  Curious how many tries it takes you to pass Monday's $350 KPI — feedback welcome!
  ```

---

## 4. V2EX（`/go/create` 创造板块） 🔴 严格（需过新号发帖冷却期，仅发 `/go/create`）

- **标题**:
  ```text
  做了个 45 秒高压网页小游戏《Context Panic!》：同时盯多个 AI 编程 Agent 赶 KPI，别让上下文腐败冲破 75% 红线
  ```
- **正文**:
  ```markdown
  天天多开终端盯 AI Agent 写代码，被 `SERVER BUSY`、99.9% 死循环重构、`/compact` 失忆和 5 小时配额焦绿折磨坏了，干脆把这些日常痛点做成了一个 45 秒一局的 Neo-Brutalist 网页街机小游戏：**Context Panic!**

  - 在线即玩（免费、免登录、零 API Key、手机/电脑都适配）：https://context-panic.pages.dev/
  - GitHub 源码：https://github.com/ccc659/context-panic

  ### 几个带入感很强的机制
  1. **75% 上下文腐败红线（Context Rot）**：按 `[1] YELL` 催促可 1.8x 提速，但每次 +20% 腐败；一旦超过 75%，产出全变 Slop（严格客户直接给 $0），`/handoff` 还会继承幻觉 Bug。
  2. **治理指令博弈**：`/compact (-6 配额)` 省配额但有 35% 失忆降级风险，且同一工单连压两次直接爆 100% 腐败；`/handoff (-14)` 稳但贵；`/clear (0)` 免费清零但会丢掉当前高价客户。
  3. **真实故障现场**：`Route-5` 会偷偷降级路由到 `mini-lite`；`Whale-R` 动不动 `SERVER BUSY` 需要狂点 3 次重试；共享 `5H` 配额归零时全员强制降级成 **4-bit Gremlin**（0 消耗但 70% 废料率）。
  4. **纯前端零外部依赖**：Phaser + TypeScript + 纯 Web Audio API 复古合成音效，支持亮色 / Dark IDE 一键切换，右上角 `?` 可随时暂停看规则。

  欢迎大家试玩一把周一 45 秒班次（目标 $350 KPI），顺便吐槽下手感和平衡性！
  ```

---

## 5. 阮一峰《科技爱好者周刊》投稿（GitHub `ruanyf/weekly` 开 Issue） 🟢 新号可直接投

- **Issue 标题**:
  ```text
  自荐开源网页小游戏：Context Panic! —— 模拟多开 AI 编程 Agent 赶 KPI 的 45 秒街机游戏
  ```
- **Issue 内容**:
  ```markdown
  - **项目名称**：Context Panic!
  - **在线体验**：https://context-panic.pages.dev/
  - **源码地址**：https://github.com/ccc659/context-panic
  - **简介**：一个轻量、免费、免登录的 HTML5 网页街机小游戏，把 AI 编程日常中的「上下文腐败（Context Rot）」「`/compact` 压缩失忆」「Server Busy 狂点重试」「99.9% 过度重构死循环」「配额归零降级 4-bit 小模型」做成了 45 秒高压时间管理玩法。纯前端零外部请求，内置 Web Audio 复古合成音效，支持桌面端与手机竖屏单手游玩。
  ```
