/* Park Studio Docs — Bilingual ZH/EN, 3-Column Layout, ⌘K Search, Dark/Light Theme */
(function () {
  'use strict';

  const DOCS = [
    {
      id: 'quickstart',
      group: { zh: '开始使用', en: 'Getting Started' },
      title: { zh: '快速开始', en: 'Quick Start' },
      lead: {
        zh: '5 分钟在你的 macOS 或 Linux 上启动 Park Studio，零云端账号、零强制 API 费。',
        en: 'Launch Park Studio locally on macOS or Linux in 5 minutes — zero accounts, zero forced API fees.',
      },
      sections: [
        {
          id: 'prereq',
          h: { zh: '环境要求', en: 'Prerequisites' },
          body: {
            zh: `<ul><li>Python <code>&gt;= 3.11</code></li><li>Chrome 或 Chromium（用于专用 CDP <code>:9333</code> 12 平台按需填表，绝不碰你的日常浏览器）</li><li>可选：任意已安装的本机 Coding Agent CLI（<code>gemini</code> / <code>claude</code> / <code>codex</code> / <code>agy</code>）或直接通过 <b>MCP</b> 接入</li><li>可选：<code>ffmpeg</code> 与 <code>mlx-whisper</code>（用于 Apple Silicon 本地一键粗剪）</li></ul>`,
            en: `<ul><li>Python <code>&gt;= 3.11</code></li><li>Chrome or Chromium (for the isolated CDP <code>:9333</code> 12-platform autofill profile)</li><li>Optional: Any local Coding Agent CLI (<code>gemini</code> / <code>claude</code> / <code>codex</code> / <code>agy</code>) or native <b>MCP</b> client</li><li>Optional: <code>ffmpeg</code> and <code>mlx-whisper</code> for local rough cutting</li></ul>`,
          },
        },
        {
          id: 'install-script',
          h: { zh: '一键脚本安装', en: 'One-Line Script Install' },
          code: {
            lang: 'bash',
            src: `git clone https://github.com/zinan92/park-studio.git
cd park-studio
bash scripts/install.sh`,
          },
          body: {
            zh: `<p>脚本会自动初始化虚拟环境、安装依赖并启动 <code>http://127.0.0.1:8792/</code>。所有配置与 SQLite 数据库均存放在 <code>~/.park-studio/</code>。</p>`,
            en: `<p>The script creates a virtual environment, installs dependencies, and starts <code>http://127.0.0.1:8792/</code>. All config and SQLite data live inside <code>~/.park-studio/</code>.</p>`,
          },
        },
        {
          id: 'autostart',
          h: { zh: 'macOS 开机自启（launchd）', en: 'macOS Auto-Start (launchd)' },
          body: {
            zh: `<p>进入工作台右上角「系统」页点击「安装开机自启」，或直接调用 <code>POST http://127.0.0.1:8792/api/daemon/install-launchd</code>，守护进程会在后台静默运行并按时保活与采数。</p>`,
            en: `<p>Open Settings in the app or call <code>POST http://127.0.0.1:8792/api/daemon/install-launchd</code> to run Park Studio cleanly as a macOS LaunchAgent.</p>`,
          },
        },
      ],
    },
    {
      id: 'ai-install',
      group: { zh: '开始使用', en: 'Getting Started' },
      title: { zh: 'AI 助手一键安装', en: 'Install via AI Agent' },
      lead: {
        zh: '把一段现成指令复制发给 Gemini CLI、Claude Code、Codex 或 Cursor，让它帮你完成克隆、体检、配置与启动。',
        en: 'Paste one prompt into Gemini CLI, Claude Code, Codex, or Cursor to install and configure everything automatically.',
      },
      sections: [
        {
          id: 'prompt',
          h: { zh: '复制这段 Prompt', en: 'Copy This Prompt' },
          code: {
            lang: 'prompt',
            src: `请帮我在本机安装并启动开源项目 Park Studio（本地内容中控）：
1. 克隆仓库到 ~/work/park-studio（如果还没有）：
   git clone https://github.com/zinan92/park-studio.git ~/work/park-studio
2. 检查 python3 (>=3.11) 并确保依赖已装（fastapi uvicorn pyyaml httpx websockets pydantic）。
3. 询问我三个本地配置并写入 ~/.park-studio/config.yaml：
   - 我的 Obsidian 笔记库目录路径（可选，不填也能用）
   - 我的视频成片工程目录（默认 ~/Movies/ParkStudio）
   - 我想用的本机 Coding Agent CLI（gemini / claude / codex / agy，零 API 费）
4. 启动服务 http://127.0.0.1:8792/，或运行 bash scripts/build-macos-app.sh 编译原生 Mac App。`,
          },
          body: {
            zh: `<div class="callout good"><b>零心智负担：</b>你也可以直接把仓库里的 <code>agent-install.md</code> 丢给你的 Coding Agent，它同时包含了标准工程目录约定。</div>`,
            en: `<div class="callout good"><b>Zero friction:</b> You can also point your Coding Agent straight at <code>agent-install.md</code> in the repository root.</div>`,
          },
        },
      ],
    },
    {
      id: 'mac-app',
      group: { zh: '开始使用', en: 'Getting Started' },
      title: { zh: 'Mac 原生桌面 App', en: 'Native macOS App' },
      lead: {
        zh: '不用下载几百 MB 的 Electron，直接用 macOS 自带 Swift 编译器构建纯原生透明标题栏桌面 App。',
        en: 'Compile a lightweight native WKWebView macOS app using Apple\'s built-in Swift compiler — zero Electron bloat.',
      },
      sections: [
        {
          id: 'build-mac',
          h: { zh: '一键编译与运行', en: 'Build & Launch' },
          code: {
            lang: 'bash',
            src: `bash scripts/build-macos-app.sh
open "dist/Park Studio.app"`,
          },
          body: {
            zh: `<p>编译完成后会将原生 <code>.app</code>（及可选 <code>.dmg</code>）生成在 <code>dist/</code> 目录。前端会自动识别 <code>ParkStudioMacApp</code> User-Agent，为左上角红绿灯留出精致的呼吸间距。</p>`,
            en: `<p>Outputs <code>dist/Park Studio.app</code>. The UI automatically detects the native WKWebView wrapper and adds clean spacing for macOS traffic-light buttons.</p>`,
          },
        },
      ],
    },
    {
      id: 'mcp',
      group: { zh: '开始使用', en: 'Getting Started' },
      title: { zh: 'MCP 接入与实时画布', en: 'MCP Server & Live Canvas' },
      lead: {
        zh: '内置 15 个零依赖标准 MCP Tools（JSON-RPC 2.0 over stdio）+ SSE 实时画布，在 Antigravity / Claude Code / Codex 里边聊边驱动整条生产线。',
        en: 'Ships 15 zero-dependency MCP tools (stdio) paired with an SSE Live Canvas so your browser updates in real time as your Agent works.',
      },
      sections: [
        {
          id: 'mcp-install',
          h: { zh: '一行命令注册 MCP', en: 'One-Command MCP Registration' },
          code: {
            lang: 'bash',
            src: `park-studio doctor
park-studio mcp install antigravity   # ~/.gemini/antigravity/mcp_config.json
park-studio mcp install claude        # ~/.claude.json
park-studio mcp install codex         # ~/.codex/config.toml`,
          },
          body: {
            zh: `<p>也可在工作台右上角「系统」页直接点击按钮一键写入，自动安全合并，绝不覆盖已有其他 MCP 服务。</p>`,
            en: `<p>Or click the one-button installer inside System Settings — it safely merges without touching your existing MCP servers.</p>`,
          },
        },
        {
          id: 'human-boundaries',
          h: { zh: '人机硬边界（内置 SOP 规则）', en: 'Explicit Human vs. Agent Boundaries' },
          body: {
            zh: `<div class="callout good"><b>人守住灵魂与拍板权：</b>选题写稿（Agent 绝不代写初稿）、拍摄、前 3 秒 Hook、6 选 1 标题、轻/中/重动效档位、以及逐平台最终点击发布全部归人；Agent 负责转写粗剪、封面与中英文案、自动对标拆解和安全填表。</div>`,
            en: `<div class="callout good"><b>Human owns voice & approval:</b> Scriptwriting (no ghostwriting), filming, 3s Hook, picking 1 of 6 titles, light/medium/heavy motion tier, and final Publish always stay with you.</div>`,
          },
        },
      ],
    },
    {
      id: 'hub',
      group: { zh: '六个视图', en: 'Six Views' },
      title: { zh: '中控与目标大屏', en: 'Command Hub & Goals' },
      lead: {
        zh: '打开第一屏同时看到两件事：当前唯一在制主线停在哪一步，以及 12 平台每周 KPI 与 30 天触达目标倒推。',
        en: 'One first screen uniting your single active episode with Weekly Output KPIs, 30-day reach math, and 12-platform growth.',
      },
      sections: [
        {
          id: 'wip',
          h: { zh: '顶部「当前推进 + 目标倒推」双主卡', en: 'Focus Item & Reach Reverse-Math' },
          body: {
            zh: `<p>左卡专注当前唯一在制项（配合「流水线 · 回收站」支持恢复与 Clean Slate 清空）；右卡根据你的每周发布 KPI 与 30 天全平台触达目标，自动按实测单期均播倒推还需要发几条。</p>`,
            en: `<p>Track 1 active episode end-to-end alongside Weekly Output KPIs and automatic 30-day reach reverse-math computed from your real average views.</p>`,
          },
        },
        {
          id: 'fans',
          h: { zh: '全平台总粉丝与每期触达趋势', en: 'Stacked Followers & Episode Reach' },
          body: {
            zh: `<p>所有粉丝数与单期播放数据均来自官方 CLI / 专用 Chrome 实测采集，写入本地 SQLite 后实时切换「每期触达 / 每日涨掉粉 / 累计总粉丝」，未接入平台安静显示「未接入」。</p>`,
            en: `<p>All follower and view metrics sync locally into SQLite with switchable Episode Reach, Diverging Daily Gain/Loss, and Cumulative Followers charts.</p>`,
          },
        },
      ],
    },
    {
      id: 'topic',
      group: { zh: '六个视图', en: 'Six Views' },
      title: { zh: '选题 · 搞钱亮点 · 智能对标', en: 'Topics, Highlights & Smart Benchmarks' },
      lead: {
        zh: 'Obsidian 只读 AI 日报置顶「搞钱与增长亮点」，叠加每日增量自动转写与 AI 拆解的对标爆款库。',
        en: 'Read-only Obsidian AI briefs with pinned Money & Growth Highlights plus daily incremental auto-transcribed benchmark teardowns.',
      },
      sections: [
        {
          id: 'obsidian-ro',
          h: { zh: 'AI 日报置顶「💰 搞钱与增长亮点」', en: 'Pinned Money & Growth Highlights' },
          body: {
            zh: `<div class="callout good"><b>绝不改写原文件：</b>Park Studio 只读扫描 Obsidian 日报，自动提取带真实变现金额与粉丝/播放/用户增长数字的条目置顶高亮展示，过滤无关技术参数噪音。</div>`,
            en: `<div class="callout good"><b>Strictly read-only:</b> Automatically highlights items with concrete revenue, view, or follower/user growth figures right at the top of your AI Daily.</div>`,
          },
        },
        {
          id: 'smart-bm',
          h: { zh: '智能对标解析与每日增量自动拆解', en: 'Smart Resolver & Daily Auto-Teardown' },
          body: {
            zh: `<p>支持粘贴主页链接、分享口令甚至单条视频链接自动反查作者，并区分「对标账号 / 老师账号」。通过抖音 64 位雪花 ID 还原<b>真实发布日期</b>（不受置顶旧片干扰）：历史老片静默归档不耗额度，每日巡检仅对近 7 天新片自动转写逐字稿并原地回填 AI 拆解。</p>`,
            en: `<p>Paste profile URLs, share text, or single video links to resolve authors, decode exact Douyin snowflake publish dates (immune to old pinned videos), archive historical baselines quietly, and auto-transcribe + AI-teardown newly published videos daily.</p>`,
          },
        },
      ],
    },
    {
      id: 'cut',
      group: { zh: '六个视图', en: 'Six Views' },
      title: { zh: '双模式剪辑与 Editroom 桥接', en: 'Dual-Mode Cutting & Editroom' },
      lead: {
        zh: '支持「一键离线粗剪」「高级镜头表」与 Editroom 多轨精剪 MCP 桥接，内置 2,656 款紧凑视觉素材库。',
        en: 'Choose one-click offline rough cutting, Spec Table motion editing, or Editroom MCP multi-track handoff alongside 2,656 visual assets.',
      },
      sections: [
        {
          id: 'rough-cut',
          h: { zh: '模式一：一键离线粗剪', en: 'Mode 1: One-Click Rough Cut' },
          body: {
            zh: `<p>拖入原片后调用本机 <code>mlx-whisper</code>（Apple Silicon）或 <code>faster-whisper</code> 转写，自动识别重说口误与超长停顿气口，确认后由 <code>ffmpeg</code> 执行两遍 <code>-16 LUFS</code> 响度标准化、ASS 字幕烧录与 <code>faststart</code> 落盘。</p>`,
            en: `<p>Drop raw footage for offline transcription via <code>mlx-whisper</code> or <code>faster-whisper</code>, auto-flag retakes and pauses, and render normalized <code>-16 LUFS</code> faststart MP4s with burned-in ASS subtitles.</p>`,
          },
        },
        {
          id: 'spec-table',
          h: { zh: '模式二：镜头表与 Editroom 多轨交棒', en: 'Mode 2: Spec Table & Editroom Handoff' },
          body: {
            zh: `<p>支持为剪辑单独指定 Agent 并导出 <code>worktable.json</code>；当本机 Editroom MCP（<code>:47920</code>）在线时，中/重动效项目可直接装配帧对齐多轨时间轴供 GUI 微调并回流成片。</p>`,
            en: `<p>Assign a dedicated Cut Agent, export <code>worktable.json</code>, or hand off frame-aligned multi-track timelines directly to Editroom MCP (<code>:47920</code>) and sync the exported master back.</p>`,
          },
        },
      ],
    },
    {
      id: 'publish',
      group: { zh: '六个视图', en: 'Six Views' },
      title: { zh: '12 平台官方 CLI + CDP 安全发布', en: '12-Platform CLI + Safe CDP Publishing' },
      lead: {
        zh: '统一官方 CLI 能力路由（适配抖音 douyin-open-cli v1.0.11）+ 100% MIT 自研专用 Chrome CDP 并发填表引擎，国内 4 平台严格「只填不点发」。',
        en: 'Capability-routed official platform CLI (Douyin v1.0.11) + 100% MIT isolated Chrome CDP autofill across 12 opt-in platforms with strict human guardrails.',
      },
      sections: [
        {
          id: 'guardrail',
          h: { zh: '为什么国内 4 平台严格「只填不点发」？', en: 'Human-in-the-Loop Guardrail' },
          body: {
            zh: `<div class="callout warn"><b>安全护栏：</b>抖音、小红书、B站、视频号由专用 Chrome（<code>~/.park-studio/chrome-profile</code>，CDP <code>:9333</code>）自动上传成片、封面、标题、正文与话题，并自动截取提交前 JPEG 存档，<b>但绝不替你点最后一下发布按钮</b>——避免平台风控与误发事故。</div>`,
            en: `<div class="callout warn"><b>Safety guardrail:</b> Douyin, Xiaohongshu, Bilibili, and Channels are autofilled with video, covers, copy, and tags plus a pre-submit JPEG archive — then paused right before the final publish click for human confirmation.</div>`,
          },
        },
        {
          id: 'plat-matrix',
          h: { zh: '12 平台按需支持矩阵', en: '12-Platform Opt-In Matrix' },
          body: {
            zh: `<table class="d-tbl"><thead><tr><th>平台</th><th>自动化策略</th><th>说明</th></tr></thead><tbody>
              <tr><td>抖音 / 小红书 / B站 / 视频号</td><td>自动填表 + 提交前截图，人工点发</td><td>国内 4 平台严格只填不点发保安全</td></tr>
              <tr><td>微信公众号</td><td>自动排版存入草稿箱</td><td>支持长文同步与粉丝采数</td></tr>
              <tr><td>YouTube Studio</td><td>填表并回读校验一致后可自动定时</td><td>自动同步播放与订阅增量</td></tr>
              <tr><td>X / Threads / LinkedIn</td><td>自动发帖并附 UTM 追踪参数</td><td>海外短帖与 B 端分发</td></tr>
              <tr><td>TikTok / Instagram / Meta</td><td>按需启用 · 竖版成片自动填表</td><td>首次引导可自由开关，没勾的不打扰</td></tr>
            </tbody></table>`,
            en: `<table class="d-tbl"><thead><tr><th>Platform</th><th>Automation Mode</th><th>Notes</th></tr></thead><tbody>
              <tr><td>Douyin / XHS / Bilibili / Channels</td><td>Autofill + JPEG proof; human final click</td><td>Strict domestic safety guardrail</td></tr>
              <tr><td>WeChat Official</td><td>Formatted draft saved to Draft Box</td><td>Long-form sync & follower stats</td></tr>
              <tr><td>YouTube Studio</td><td>Autofill + read-back verification schedule</td><td>Views & subscriber deltas</td></tr>
              <tr><td>X / Threads / LinkedIn</td><td>Auto-post with UTM campaign tags</td><td>Global short-form & B2B reach</td></tr>
              <tr><td>TikTok / Instagram / Meta</td><td>Opt-in Reels / vertical autofill</td><td>Hidden cleanly if unchecked in onboarding</td></tr>
            </tbody></table>`,
          },
        },
      ],
    },
    {
      id: 'ops',
      group: { zh: '六个视图', en: 'Six Views' },
      title: { zh: '运营漏斗与抖音 AI 分身', en: 'Operations & Douyin AI Avatar' },
      lead: {
        zh: '从纯播放量升级为「单条作品真实转化漏斗」，整合评论区需求聚类雷达与抖音官方 AI 分身托管控制台。',
        en: 'Go beyond raw views with per-video conversion funnels, comment demand clustering, and Douyin official AI Avatar scene management.',
      },
      sections: [
        {
          id: 'ops-funnel',
          h: { zh: '单条作品转化效率榜（Keep vs. Revisit）', en: 'Per-Video Conversion Efficiency' },
          body: {
            zh: `<p>打通 L1 流量层 → L2 评论高意向潜客 → L3 合规回评承接 → L4 线索成交，帮你留下「少播高转」的好钩子并复盘「高播低转」的作品；针对 <code>douyin-open-cli v1.0.11</code> 下架评论接口的变化，自动回退至一键复制话术 + 创作者中心回评闭环。</p>`,
            en: `<p>Tracks L1 Views → L2 High-Intent Comments → L3 Compliant Replies → L4 Closed Clients, with automatic Creator Center workflow fallback for retired CLI endpoints.</p>`,
          },
        },
        {
          id: 'ops-avatar',
          h: { zh: '抖音官方 AI 分身控制台', en: 'Douyin Official AI Avatar Console' },
          body: {
            zh: `<p>直连抖音官方 CLI 托管分身接口，一屏管理 <b>AI 聊天 / 私信 / 作品评论区（@触发）</b> 三大端内合规被动承接场景，支持一键填入 3 阶转化承接人设并实时更新审核。</p>`,
            en: `<p>Connects to Douyin's official CLI hosted avatar controls to toggle AI Chat, Direct Messages, and @-triggered comment replies and update your persona directly.</p>`,
          },
        },
      ],
    },
    {
      id: 'review',
      group: { zh: '六个视图', en: 'Six Views' },
      title: { zh: '1 / 3 / 7 天同龄复盘', en: 'Day-1 / 3 / 7 Cohort Review' },
      lead: {
        zh: '不拿刚发 1 天的视频去和发了半年的老视频比，用同龄基准看清每一期的真实进步。',
        en: 'Compare episodes at equal age (Day 1, Day 3, Day 7) against your channel median instead of misleading lifetime totals.',
      },
      sections: [
        {
          id: 'cohort',
          h: { zh: '同龄对比与抖音深度留存体检', en: 'Same-Age Cohorts & Retention Diagnostics' },
          body: {
            zh: `<p>每期发布后自动归并 12 平台播放、点赞、收藏与评论（支持手动合期/拆期），抖音分析页提供 2s 留存、5s 完播、封面点击、「视频时长 × 播放量」散点图与可视化高管周报，自动用金色标出 <code>3×</code> 以上爆款。</p>`,
            en: `<p>Consolidates 12-platform views, likes, favorites, and comments per episode (with manual merge/split), plus Douyin 2s/5s retention diagnostics, duration scatter, and executive weekly briefs.</p>`,
          },
        },
      ],
    },
    {
      id: 'directory',
      group: { zh: '工程与规范', en: 'Engineering' },
      title: { zh: '统一工程目录与 API', en: 'Project Directory Spec & API' },
      lead: {
        zh: '所有 AI Agent、MCP 工具与发布引擎共用同一套标准目录结构，人类无需操心文件夹怎么命名。',
        en: 'One predictable folder layout shared by every AI agent, MCP tool, and the 12-platform publisher.',
      },
      sections: [
        {
          id: 'tree',
          h: { zh: '标准期次目录树', en: 'Standard Episode Directory Tree' },
          code: {
            lang: 'text',
            src: `<projectRoot>/YYYY-MM-DD_<作品标题>/
├── 拍摄提纲.md
├── cut-plan.json
├── subtitles/source.srt
├── analysis/worktable.json
└── final/上传/
    ├── 视频（抖音、视频号、小红书、B站、YouTube）.mp4
    ├── 竖封面（抖音、视频号）.png
    ├── 横封面（抖音、小红书）.png
    ├── 16比9封面（B站、YouTube）.png
    ├── 文案.txt
    └── publish.json`,
          },
          body: {
            zh: `<p>任何外部 Coding Agent 只要按此约定落盘素材，打开 Park Studio「发布 → 打包」即可零配置自动识别。</p>`,
            en: `<p>Any external agent that drops assets into <code>final/上传/</code> is automatically picked up by Park Studio\'s Publish → Pack step.</p>`,
          },
        },
        {
          id: 'rest-api',
          h: { zh: '常用本机 REST API', en: 'Key Local REST Endpoints' },
          body: {
            zh: `<table class="d-tbl"><thead><tr><th>接口</th><th>用途</th></tr></thead><tbody>
              <tr><td><code>GET /api/bootstrap</code></td><td>拉取全量工作台状态、选题、发布任务与实测运营数据</td></tr>
              <tr><td><code>POST /api/topics</code></td><td>从外部脚本或 Agent 写入一条新选题</td></tr>
              <tr><td><code>POST /api/ai/hooks</code> / <code>/api/ai/audit</code></td><td>调用本机 Coding Agent 生成开头钩子或三路审稿</td></tr>
              <tr><td><code>POST /api/publish/from-project</code></td><td>从标准工程目录一键载入待发布期次</td></tr>
              <tr><td><code>POST /api/publish/{id}/fill</code></td><td>触发专用 Chrome CDP 对指定平台自动填表</td></tr>
              <tr><td><code>POST /api/collect/metrics</code></td><td>采集各平台最新作品播放与粉丝增量</td></tr>
            </tbody></table>`,
            en: `<table class="d-tbl"><thead><tr><th>Endpoint</th><th>Purpose</th></tr></thead><tbody>
              <tr><td><code>GET /api/bootstrap</code></td><td>Fetch full studio state, topics, publish jobs, and analytics</td></tr>
              <tr><td><code>POST /api/topics</code></td><td>Create a new topic from scripts or agents</td></tr>
              <tr><td><code>POST /api/ai/hooks</code> / <code>/api/ai/audit</code></td><td>Generate hooks or 3-axis audits via local Coding Agent</td></tr>
              <tr><td><code>POST /api/publish/from-project</code></td><td>Load a standardized project directory for publishing</td></tr>
              <tr><td><code>POST /api/publish/{id}/fill</code></td><td>Trigger isolated Chrome CDP autofill for a platform</td></tr>
              <tr><td><code>POST /api/collect/metrics</code></td><td>Sync fresh cross-platform views and follower counts</td></tr>
            </tbody></table>`,
          },
        },
      ],
    },
    {
      id: 'privacy',
      group: { zh: '工程与规范', en: 'Engineering' },
      title: { zh: '隐私与本地承诺', en: 'Privacy & Local-First Pledge' },
      lead: {
        zh: '没有云端数据库，没有追踪埋点，你的笔记、稿件、原片和账号 Cookie 永远属于你。',
        en: 'No cloud database, no telemetry — your notes, raw footage, scripts, and session cookies never leave your machine.',
      },
      sections: [
        {
          id: 'pledge',
          h: { zh: '三项硬性承诺', en: 'Three Hard Commitments' },
          body: {
            zh: `<ul><li><b>数据 100% 留在本机：</b>所有配置、SQLite 数据库与专用 Chrome Profile 仅存于 <code>~/.park-studio/</code>。</li><li><b>Obsidian 严格只读：</b>绝不修改或覆写你的任何 Markdown 笔记。</li><li><b>MIT 完全开源：</b>全部代码公开可审计，零闭源插件或强制云端鉴权。</li></ul>`,
            en: `<ul><li><b>100% local storage:</b> Config, SQLite DB, and isolated Chrome profile live strictly in <code>~/.park-studio/</code>.</li><li><b>Read-only Obsidian:</b> Never alters your Markdown files.</li><li><b>MIT Licensed:</b> Fully auditable open-source code with zero closed-source plugins.</li></ul>`,
          },
        },
      ],
    },
    {
      id: 'faq',
      group: { zh: '工程与规范', en: 'Engineering' },
      title: { zh: '常见问题 FAQ', en: 'FAQ' },
      lead: {
        zh: '关于安装、零 API 费、浏览器隔离和开源协议的高频问题解答。',
        en: 'Answers to common questions on setup, local Coding Agents, browser isolation, and licensing.',
      },
      sections: [
        {
          id: 'q1',
          h: { zh: '需要购买额外的 API Key 吗？', en: 'Do I need to pay for extra API keys?' },
          body: {
            zh: `<p>不需要。如果你电脑上已经装了 Gemini CLI、Claude Code、Codex 或 Antigravity CLI，Park Studio 可以直接调用它们完成拆解、写稿、审稿和镜头表规划，完全零额外 API 费用。当然也支持自定义 OpenAI / Gemini API Key。</p>`,
            en: `<p>No. Park Studio directly invokes your installed Gemini CLI, Claude Code, Codex, or Antigravity CLI with zero extra API billing, while also supporting custom Gemini or OpenAI-compatible API keys.</p>`,
          },
        },
        {
          id: 'q2',
          h: { zh: '专用 Chrome 会不会影响我日常使用的浏览器？', en: 'Will the dedicated Chrome touch my personal browser?' },
          body: {
            zh: `<p>完全隔离。Park Studio 启动的是指向 <code>~/.park-studio/chrome-profile</code> 的独立浏览器实例（端口 <code>:9333</code>），不会读取你日常 Chrome 的历史记录、密码或书签。</p>`,
            en: `<p>Completely isolated. Park Studio launches a separate profile in <code>~/.park-studio/chrome-profile</code> on CDP port <code>:9333</code> without touching your everyday browser.</p>`,
          },
        },
        {
          id: 'q3',
          h: { zh: '没有 Obsidian 也能用吗？', en: 'Can I use Park Studio without Obsidian?' },
          body: {
            zh: `<p>完全可以。Obsidian 目录是可选项，你依然可以正常使用手动选题、智能对标爆款库、写稿审稿、双模式剪辑、12 平台按需填表、运营与抖音 AI 分身控制台以及全网复盘大屏。</p>`,
            en: `<p>Yes. Obsidian is optional — manual topics, smart benchmark teardowns, scripting, cutting, 12-platform autofill, operations/AI Avatar, and analytics all work standalone.</p>`,
          },
        },
      ],
    },
  ];

  let lang = 'zh';
  try {
    const saved = localStorage.getItem('ps:site:lang');
    if (saved === 'en' || saved === 'zh') lang = saved;
  } catch (e) {}
  if (new URLSearchParams(location.search).get('lang') === 'en') lang = 'en';

  let theme = 'dark';
  try {
    const t = localStorage.getItem('ps:theme');
    if (t === 'light' || t === 'dark') theme = t;
  } catch (e) {}
  document.documentElement.dataset.theme = theme;

  const BRAND_SVG = `<svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="2" y="2" width="28" height="28" rx="8" fill="var(--cta-bg)"/>
    <rect x="8.5" y="8.5" width="6" height="6" rx="1.8" fill="var(--cta-ink)"/>
    <rect x="17.5" y="8.5" width="6" height="6" rx="1.8" fill="var(--accent)"/>
    <rect x="8.5" y="17.5" width="6" height="6" rx="1.8" fill="var(--cta-ink)" fill-opacity=".38"/>
    <rect x="17.5" y="17.5" width="6" height="6" rx="1.8" fill="var(--cta-ink)" fill-opacity=".82"/>
  </svg>`;

  function curDocId() {
    const h = (location.hash || '#quickstart').replace(/^#/, '');
    return DOCS.some(d => d.id === h) ? h : 'quickstart';
  }

  function render() {
    const id = curDocId();
    const idx = DOCS.findIndex(d => d.id === id);
    const doc = DOCS[idx];
    const prev = idx > 0 ? DOCS[idx - 1] : null;
    const next = idx < DOCS.length - 1 ? DOCS[idx + 1] : null;
    const isEn = lang === 'en';

    document.documentElement.lang = isEn ? 'en' : 'zh-CN';
    document.title = `${doc.title[lang]} · Park Studio Docs`;

    const groups = [];
    for (const d of DOCS) {
      const gName = d.group[lang];
      let g = groups.find(x => x.name === gName);
      if (!g) { g = { name: gName, items: [] }; groups.push(g); }
      g.items.push(d);
    }

    document.getElementById('docsRoot').innerHTML = `
      <header class="d-nav">
        <div style="display:flex;align-items:center;gap:16px">
          <a class="d-brand" href="../">${BRAND_SVG}<span>Park Studio</span><span class="tag">Docs</span></a>
          <button type="button" class="d-search-btn" id="openSearch">
            <span>${isEn ? 'Search docs…' : '搜索文档…'}</span><kbd>⌘K</kbd>
          </button>
        </div>
        <div class="d-right">
          <button type="button" class="d-util" id="docLang">${isEn ? '中文' : 'EN'}</button>
          <button type="button" class="d-util" id="docTheme">${theme === 'dark' ? '☀' : '☾'}</button>
          <a class="d-util" href="https://github.com/zinan92/park-studio" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a class="d-cta" href="../demo/">${isEn ? 'Live demo' : '在线演示'}</a>
        </div>
      </header>

      <div class="d-shell">
        <aside class="d-side" aria-label="Documentation navigation">
          ${groups.map(g => `
            <div>
              <div class="d-grp-lbl">${g.name}</div>
              ${g.items.map(it => `<a href="#${it.id}" class="${it.id === id ? 'on' : ''}">${it.title[lang]}</a>`).join('')}
            </div>`).join('')}
        </aside>

        <article class="d-art">
          <div class="d-crumb">${doc.group[lang]}</div>
          <h1>${doc.title[lang]}</h1>
          <p class="d-lead">${doc.lead[lang]}</p>

          ${doc.sections.map((s, si) => `
            <h2 id="sec-${s.id}">${s.h[lang]}</h2>
            ${s.code ? `
              <div class="code-box">
                <div class="code-h"><span>${s.code.lang}</span><button type="button" class="code-copy" data-ci="${si}">${isEn ? 'Copy' : '复制'}</button></div>
                <pre data-code-src="${si}"></pre>
              </div>` : ''}
            ${s.body ? s.body[lang] : ''}
          `).join('')}

          <nav class="d-pager">
            ${prev ? `<a class="d-page-card" href="#${prev.id}"><span>← ${isEn ? 'Previous' : '上一篇'}</span><b>${prev.title[lang]}</b></a>` : '<div></div>'}
            ${next ? `<a class="d-page-card next" href="#${next.id}"><span>${isEn ? 'Next' : '下一篇'} →</span><b>${next.title[lang]}</b></a>` : '<div></div>'}
          </nav>
        </article>

        <aside class="d-toc">
          <div class="d-toc-title">${isEn ? 'On this page' : '本页目录'}</div>
          ${doc.sections.map(s => `<a href="#sec-${s.id}" data-jump="sec-${s.id}">${s.h[lang]}</a>`).join('')}
        </aside>
      </div>
    `;

    doc.sections.forEach((s, si) => {
      if (!s.code) return;
      const pre = document.querySelector(`[data-code-src="${si}"]`);
      if (pre) pre.textContent = s.code.src;
    });

    document.querySelectorAll('.code-copy').forEach(btn => {
      btn.onclick = async () => {
        const s = doc.sections[+btn.dataset.ci];
        if (!s?.code) return;
        try { await navigator.clipboard.writeText(s.code.src); } catch (e) {}
        const old = btn.textContent;
        btn.textContent = isEn ? 'Copied ✓' : '已复制 ✓';
        setTimeout(() => { btn.textContent = old; }, 1600);
      };
    });

    document.querySelectorAll('[data-jump]').forEach(a => {
      a.onclick = e => {
        e.preventDefault();
        document.getElementById(a.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    });

    document.getElementById('docLang').onclick = () => {
      lang = lang === 'zh' ? 'en' : 'zh';
      try { localStorage.setItem('ps:site:lang', lang); } catch (e) {}
      render();
    };
    document.getElementById('docTheme').onclick = () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = theme;
      try { localStorage.setItem('ps:theme', theme); } catch (e) {}
      render();
    };
    document.getElementById('openSearch').onclick = openSearchModal;
  }

  function openSearchModal() {
    const isEn = lang === 'en';
    const bg = document.createElement('div');
    bg.className = 'd-modal-bg';
    bg.innerHTML = `<div class="d-modal"><input type="search" placeholder="${isEn ? 'Search Park Studio docs…' : '搜索 Park Studio 文档…'}" autofocus><ul class="d-res"></ul></div>`;
    const inp = bg.querySelector('input'), ul = bg.querySelector('ul');
    const entries = DOCS.flatMap(d => [
      { id: d.id, label: d.title[lang], sub: d.group[lang], text: `${d.title.zh} ${d.title.en} ${d.lead.zh} ${d.lead.en}`.toLowerCase() },
      ...d.sections.map(s => ({ id: d.id, label: `${d.title[lang]} · ${s.h[lang]}`, sub: d.group[lang], text: `${s.h.zh} ${s.h.en} ${d.title.zh} ${d.title.en}`.toLowerCase() })),
    ]);
    let list = entries.slice(0, 10), idx = 0;
    const draw = () => {
      const q = inp.value.trim().toLowerCase();
      list = entries.filter(e => !q || e.text.includes(q)).slice(0, 12);
      idx = Math.min(idx, Math.max(0, list.length - 1));
      ul.innerHTML = list.length ? list.map((x, i) => `<li class="${i === idx ? 'on' : ''}" data-i="${i}"><span>${x.label}</span><small>${x.sub}</small></li>`).join('') : `<li style="color:var(--ink-3)">${isEn ? 'No results' : '无匹配文档'}</li>`;
    };
    const pick = i => { const x = list[i]; if (!x) return; bg.remove(); location.hash = `#${x.id}`; };
    inp.oninput = () => { idx = 0; draw(); };
    inp.onkeydown = e => {
      if (e.key === 'ArrowDown') { idx = Math.min(idx + 1, list.length - 1); draw(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { idx = Math.max(idx - 1, 0); draw(); e.preventDefault(); }
      if (e.key === 'Enter') pick(idx);
      if (e.key === 'Escape') bg.remove();
    };
    ul.onclick = e => { const li = e.target.closest('[data-i]'); if (li) pick(+li.dataset.i); };
    bg.onclick = e => { if (e.target === bg) bg.remove(); };
    document.body.appendChild(bg);
    draw();
    inp.focus();
  }

  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearchModal(); }
  });
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  render();
})();
