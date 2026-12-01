/* 首页（对齐线上版极简留白） + 复盘工作台 · 运营大屏 */
(function () {
  'use strict';
  const PS = window.PS;

  function epTotals(ep) {
    let views = 0, inter = 0, pub = 0, total = 0, todo = 0;
    for (const [p, t] of Object.entries(ep.tasks || {})) {
      if (PS.S.platformStatus[p]?.disabled) continue;
      total++;
      if (t.state === 'published') pub++;
      if (t.state === 'awaiting_user') todo++;
      if (t.m) {
        views += t.m.views || 0;
        inter += (t.m.likes || 0) + (t.m.comments || 0) + (t.m.favorites || 0) + (t.m.shares || 0);
      }
    }
    return { views, inter, pub, total, todo };
  }

  // ==================== 首页入口统一并入「中控」（#dashboard） ====================
  PS.pages.home = function () {
    return PS.pages.dashboard();
  };

  function openQuickImportModal() {
    PS.modal({
      title: '导入本地素材或贴一段文字',
      body: `<div class="stack">
        <div class="hm-drop" id="mDropZone">
          <div class="hm-drop-in">
            <span class="hm-ic">${PS.icon('upload')}</span>
            <div class="min0 grow">
              <b style="font-size:14px">整个视频文件夹或 .srt 拖进来</b>
              <div class="sub">视频只在你电脑上读取时长与路径，绝不上传云端</div>
            </div>
            <button class="btn primary s" type="button" id="mPickFiles">选文件</button>
            <input type="file" id="mFileIn" multiple hidden>
          </div>
          <div id="mDropRes" hidden style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line-soft)"></div>
        </div>
        <div class="stack tight">
          <label style="font-size:13px;font-weight:600">或者直接贴一段文字，交给本地 Agent 理成口播稿</label>
          <textarea id="mPasteTxt" rows="5" placeholder="把你随口说的话或草稿粘贴进来…"></textarea>
        </div>
      </div>`,
      foot: `<button class="btn" data-close>取消</button><button class="btn primary" id="mPasteGo">理成口播稿 ›</button>`,
      onOpen(mb, close) {
        const fin = mb.querySelector('#mFileIn'), dz = mb.querySelector('#mDropZone'), dres = mb.querySelector('#mDropRes');
        const showFiles = files => {
          if (!files || !files.length) return;
          dres.hidden = false;
          dres.innerHTML = `<div class="row"><span class="pill good">已读入 ${files.length} 个文件</span><span class="sub grow clip1">${PS.esc([...files].map(f => f.name).join(' · '))}</span><a class="btn primary s" href="#cut" data-close>去镜头表 ›</a></div>`;
        };
        mb.querySelector('#mPickFiles').onclick = () => fin.click();
        fin.onchange = e => showFiles(e.target.files);
        dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
        dz.ondragleave = () => dz.classList.remove('over');
        dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); showFiles(e.dataTransfer.files); };
        mb.querySelector('#mPasteGo').onclick = () => {
          const v = mb.querySelector('#mPasteTxt').value.trim();
          if (!v) return PS.toast('先贴一段文字，或者直接选文件', 'warn');
          PS.S.script.body = v;
          PS.save();
          close();
          location.hash = '#write';
        };
      },
    });
  }

  // ==================== 上来就拍 · 一键全自动（Autopilot）弹窗 ====================
  function openAutopilotModal() {
    let pollTimer = null;
    PS.modal({
      title: '⚡ 上来就拍 · 一键全自动流水线（Autopilot）',
      wide: true,
      body: `<div class="stack" id="apHost">
        <div class="callout-warm" style="font-size:13px;line-height:1.6">
          <b>不用写稿、不用管封面、不用想标题和 Hashtag。</b><br>
          选一条刚拍好的原片，1 次点击后台自动跑完：<b>离线转写 → 删口误挑 Hook → -16 LUFS 渲染 → 用逐字稿出 6 动机备选标题 → 生成 3 比例封面 → 适配所有启用平台的中/英文案与标签</b>，最后直接落到打包页让你 10 秒核对点发。
        </div>
        <div>
          <label class="sub" style="display:block;margin-bottom:4px">本机原片路径（.mp4 / .mov）</label>
          <div class="row" style="gap:6px">
            <input type="text" id="apVideoIn" class="mono grow" placeholder="/Volumes/.../raw.mov 或 ~/Movies/.../raw.mp4">
            ${PS.isMacApp ? '<button type="button" class="btn s" id="apPickBtn">选文件…</button>' : ''}
          </div>
        </div>
        <div>
          <label class="sub" style="display:block;margin-bottom:4px">临时主题名（可选，留空自动用文件名并由 AI 用逐字稿重起 6 个爆款标题）</label>
          <input type="text" id="apTitleIn" placeholder="留空也可以，AI 会直接听你的口播起标题">
        </div>
        <div class="row" style="gap:16px;flex-wrap:wrap;font-size:13px">
          <label class="row" style="gap:6px;cursor:pointer"><input type="checkbox" id="apSubs" checked style="accent-color:var(--accent)"> 烧录口播字幕</label>
          <label class="row" style="gap:6px;cursor:pointer"><input type="checkbox" id="apCovers" checked style="accent-color:var(--accent)"> 自动出 3 比例封面</label>
          <label class="row" style="gap:6px;cursor:pointer"><input type="checkbox" id="apLocalize" checked style="accent-color:var(--accent)"> 自动适配各平台中/英文案与标签</label>
        </div>
        <div id="apProgress" hidden class="stack tight">
          <div class="row"><span class="pill accent" id="apStatePill">全自动流水线运行中…</span><span class="grow"></span><a class="btn primary s" id="apGoPack" href="#pub-pack" hidden data-close>去打包页挑标题 & 点发布 ›</a></div>
          <pre class="codebox" id="apLogs" style="max-height:200px;font-size:11.5px"></pre>
        </div>
      </div>`,
      foot: `<button class="btn" data-close id="apCancel">关闭</button><button class="btn primary" id="apRunBtn">⚡ 一键启动全自动出片</button>`,
      onOpen(mb, close) {
        const stop = () => { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } };
        mb.querySelector('#apCancel')?.addEventListener('click', stop);
        mb.querySelector('#apPickBtn')?.addEventListener('click', async () => {
          const p = await PS.pickNativePath({ mode: 'file', exts: ['mp4', 'mov', 'mkv', 'm4v'] });
          if (p) mb.querySelector('#apVideoIn').value = p;
        });
        mb.querySelector('#apRunBtn').onclick = async e => {
          const vp = mb.querySelector('#apVideoIn').value.trim();
          if (!vp) return PS.toast('请先选择一条本机原片视频', 'warn');
          const btn = e.currentTarget;
          btn.disabled = true; btn.textContent = '全自动运行中…';
          mb.querySelector('#apProgress').hidden = false;
          try {
            const res = await PS.api('POST', '/api/autopilot/from-video', {
              video_path: vp,
              title: mb.querySelector('#apTitleIn').value.trim(),
              burn_subs: !!mb.querySelector('#apSubs').checked,
              generate_covers: !!mb.querySelector('#apCovers').checked,
              localize_copy: !!mb.querySelector('#apLocalize').checked,
            });
            const jobId = res.job.id;
            const logEl = mb.querySelector('#apLogs');
            const pillEl = mb.querySelector('#apStatePill');
            const goEl = mb.querySelector('#apGoPack');
            logEl.textContent = (res.job.logs || []).join('\n');
            stop();
            pollTimer = setInterval(async () => {
              try {
                const st = await PS.api('GET', `/api/cut/jobs/${jobId}`);
                logEl.textContent = (st.logs || []).join('\n');
                logEl.scrollTop = logEl.scrollHeight;
                if (st.state !== 'running') {
                  stop();
                  if (st.state === 'done') {
                    pillEl.className = 'pill good';
                    pillEl.textContent = '✓ 全自动流水线已完成（成片 + 6 标题 + 3 封面 + 文案）';
                    if (st.result?.episodeId) PS.setActivePubEp(st.result.episodeId);
                    await PS.syncFromBackend();
                    goEl.hidden = false;
                    btn.textContent = '已完成 ✓';
                    PS.toast('Autopilot 全部完成！点击去打包页挑标题 & 点发布 ✓', 'good');
                  } else {
                    pillEl.className = 'pill warn';
                    pillEl.textContent = `运行失败：${st.error || '请查看日志'}`;
                    btn.disabled = false; btn.textContent = '重试全自动出片';
                  }
                }
              } catch (err) { stop(); }
            }, 1100);
          } catch (err) {
            PS.toast(err.message || '启动失败', 'warn');
            btn.disabled = false; btn.textContent = '⚡ 一键启动全自动出片';
          }
        };
      },
    });
  }

  // ==================== 共用：流水线单条推进跳转与归档 ====================
  const PIPE_STAGES = [
    ['script', '写稿'],
    ['shoot', '开拍'],
    ['cut', '剪辑'],
    ['package', '打包'],
    ['publish', '发布'],
    ['review', '复盘'],
  ];

  function renderStageTrack(it) {
    return `<div class="focus-stages" aria-label="阶段进度">
      ${PIPE_STAGES.map(([sk, sl], idx) => {
        const cur = it.currentStage === sk || (it.currentStage === 'topic' && sk === 'script');
        const done = !!it.stages?.[sk] && !cur;
        return `<span class="focus-st ${cur ? 'cur' : done ? 'done' : ''}"><i>${done ? '✓' : idx + 1}</i><span>${sl}</span></span>`;
      }).join('')}
    </div>`;
  }

  async function goPipelineItem(it) {
    if (!it) return;
    if (it.episodeId) PS.setActivePubEp(it.episodeId);
    if (it.topicId && it.nextHash.startsWith('#write')) PS.selectTopicForWrite?.(it.topicId);
    if (it.nextHash === '#audit' && it.topicId) PS.selectTopicForWrite?.(it.topicId);
    if (it.nextHash.startsWith('#cut') && it.title && PS.S.cutProject) {
      if (it.topicId) PS.selectTopicForWrite?.(it.topicId);
      const titleChanged = (PS.S.cutProject.title || '').trim() !== it.title.trim();
      if (PS.S.cutProject.id) {
        const updated = await PS.api('PATCH', `/api/cut/${PS.S.cutProject.id}`, titleChanged ? { title: it.title, reset_media: true } : { title: it.title }).catch(() => null);
        if (updated) PS.S.cutProject = { ...PS.S.cutProject, ...updated };
      }
      if (titleChanged) {
        PS.S.cutProject.title = it.title;
        PS.S.cutProject.sourceFile = '';
        PS.S.cutProject.lines = [];
        PS.S.cutProject.shots = [];
        PS.S.cutProject.outputPath = '';
        PS.S.cutProject.videoInfo = null;
        PS.S.cutProject.hasRealTranscript = false;
      }
      PS.save();
    }
    location.hash = it.nextHash;
  }

  async function archivePipelineItem(it, onDone) {
    if (!it || !it.rawId) return;
    const res = await PS.api('POST', '/api/lifecycle/archive', { kind: it.kind, id: it.rawId, action: 'drop' });
    if (res.lifecycle) PS.S.lifecycle = res.lifecycle;
    if (res.pipeline) PS.S.pipeline = res.pipeline;
    if (Array.isArray(res.topics)) PS.S.topics = res.topics;
    if (Array.isArray(res.publishEpisodes)) PS.S.publishEpisodes = res.publishEpisodes;
    if (it.kind === 'cut' && PS.S.cutProject) {
      PS.S.cutProject.title = '';
      PS.S.cutProject.sourceFile = '';
      PS.S.cutProject.lines = [];
      PS.S.cutProject.shots = [];
    }
    PS.save();
    PS.toast(`已将「${(it.title || '').slice(0, 16)}」移入回收站 ✓`, 'good');
    if (onDone) onDone();
  }

  // ==================== 中控 · 总览（#dashboard · Primary：异常 + 当前推进卡片 + 人话结论；Secondary：总粉构成与趋势 + 各平台趋势） ====================
  let fansChartMode = 'delta'; // delta | total

  PS.pages.dashboard = function () {
    const active = PS.activePlats();
    const iss = PS._newsletterIssue;
    const newsCount = iss?.total || PS.S.sources.newsletter.length;

    const an = PS.S.analytics || {};
    const realEps = an.episodes || [];

    const pStats = active.map(id => ({ id, ...PS.fanStats(id) }));
    const totFans = pStats.reduce((s, x) => s + x.total, 0);
    const totToday = pStats.reduce((s, x) => s + x.today, 0);
    const tot7 = pStats.reduce((s, x) => s + x.d7, 0);
    const tot30 = pStats.reduce((s, x) => s + x.d30, 0);
    const gpCls = n => (n < 0 ? 'neg' : n === 0 ? 'zero' : '');
    const fanShareList = pStats.filter(x => x.total > 0).sort((a, b) => b.total - a.total);

    const insights = (an.insights && an.insights.length) ? an.insights : [
      { cls: 'g', tag: '粉丝', html: `当前全网实测总粉 <b>${PS.fmt(totFans)}</b>，点击右上角「<b>立即采数</b>」即可同步各平台最新粉丝与单期作品播放。` },
    ];

    const fanMarksEps = realEps.map(e => ({ episode: e.index, nick: e.nick, schedule: e.published_at || '' }));

    const lcItemsAll = PS.S.pipeline?.active || (PS.S.lifecycle || []).filter(x => x.currentStage !== 'review' && !x.archived);
    const focusItem = lcItemsAll[0] || null;
    const extraCount = Math.max(0, lcItemsAll.length - 1);
    const trashCount = (PS.S.pipeline?.counts?.trash)
      ?? ((PS.S.topics || []).filter(t => t.trash).length + (PS.S.publishEpisodes || []).filter(e => e.archived || e.publishJson?.archived).length);

    const rawLastAt = an.lastMetricsAt || PS.S.daemon.lastMetricsAt || '未采集';
    const lastAtDisp = PS.fmtRelTime(rawLastAt);
    const alertBanner = PS.syncAlertBanner(active);

    const focusCardBody = focusItem ? `
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <span class="pill ${focusItem.currentStage === 'publish' ? 'wait' : 'accent'}">${PS.esc(focusItem.currentLabel)}</span>
        ${focusItem.meta ? `<span class="sub" style="font-size:12px">${PS.esc(focusItem.meta)}</span>` : ''}
      </div>
      <div style="font-size:16px;font-weight:700;line-height:1.4;color:var(--ink)">${PS.esc(focusItem.title)}</div>
      ${renderStageTrack(focusItem)}
      <div class="focus-next-box">
        <b>下一步要做什么：</b>${PS.esc(focusItem.nextAction || '点击下方按钮进入下一道工序，直到发出进入复盘。')}
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:2px">
        <button type="button" class="btn primary s" id="focusGoBtn">${PS.esc(focusItem.nextLabel)}</button>
        <button type="button" class="btn ghost s" id="focusTrashBtn" title="不想继续了？移入回收站">移入回收站</button>
        <span class="grow"></span>
        ${extraCount ? `<a class="sub" href="#pipeline" style="font-size:12px">还有 ${extraCount} 条排队 · 管理 ›</a>` : ''}
      </div>
    ` : `
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <span class="pill good">流水线已清空 · 0 条在制</span>
        ${trashCount
          ? `<a class="pill" href="#pipeline" style="text-decoration:none;font-size:11px">回收站有 ${trashCount} 条 · 去清空 ›</a>`
          : '<span class="pill" style="font-size:11px">✓ 回收站已清空 (Clean Slate)</span>'}
      </div>
      <div style="font-size:15.5px;font-weight:700;color:var(--ink)">准备开始下一条视频</div>
      <div class="focus-next-box">
        一次只推进 <b>1 条</b> 内容，从写稿 → 开拍 → 剪辑 → 打包 → 发布一路打穿，发完自动进复盘，绝不堆半成品。
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:2px">
        <a class="btn primary s" href="#source">从今日信源挑 1 题 (${newsCount}) ›</a>
        <a class="btn s" href="#pool">新建选题开写 ›</a>
        <button type="button" class="btn s" id="focusAutopilotBtn">⚡ 上来就拍</button>
        <button type="button" class="btn s" id="focusImportBtn">导入素材 / 贴稿</button>
      </div>
    `;

    const main = PS.shell('dashboard', [['中控', '#dashboard'], ['总览', '#dashboard']], `
      <div class="ph">
        <div>
          <h1>中控大屏</h1>
          <p>已入库 ${an.totalWorks || 0} 条真实作品 · <span title="${PS.esc(rawLastAt)}">上次采数：<b>${PS.esc(lastAtDisp)}</b></span> · 已发作品统一在 <a href="#review">复盘</a> 查看。</p>
        </div>
        <div class="acts">
          <button class="btn primary" id="dashCollect">${PS.icon('refresh', 'sm')}立即采数（粉丝+流量）</button>
        </div>
      </div>

      ${alertBanner}

      <section class="dash-top" aria-label="核心关注">
        <div class="card focus-card">
          <div class="card-h" style="margin-bottom:0">
            <h3>当前推进（唯一在制产品）</h3>
            <a class="sub" href="#pipeline">流水线 · 回收站${trashCount ? ` (${trashCount})` : ''} ›</a>
          </div>
          ${focusCardBody}
        </div>

        <div class="card">
          <div class="card-h">
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <h3>人话结论</h3>
              <span class="pill" style="font-size:11px;padding:1px 8px">全网总粉 <b>${PS.fmt(totFans)}</b></span>
            </div>
            <a class="sub" href="#review">看复盘与作品分析 ›</a>
          </div>
          <div class="ins-list">
            ${insights.map(i => `<div class="ins-item"><em class="${i.cls}">${i.tag}</em><div>${i.html}</div></div>`).join('')}
          </div>
        </div>
      </section>

      <div class="dash-sec-label"><span>数据趋势（次要参考）</span></div>

      <section class="card">
        <div class="card-h" style="flex-wrap:wrap;gap:8px">
          <h3>全平台总粉丝</h3>
          <span class="sub">左侧为各平台实测粉丝占比 · 右侧为每日涨粉（向上）与掉粉（向下）</span>
          <span class="grow"></span>
          <div class="seg" id="fansModeSeg">
            <button type="button" class="${fansChartMode === 'delta' ? 'on' : ''}" data-fmode="delta">每日净增减</button>
            <button type="button" class="${fansChartMode === 'total' ? 'on' : ''}" data-fmode="total">累计总粉丝</button>
          </div>
        </div>
        <div class="fans-overview-grid">
          <div class="stack tight">
            <div class="row" style="align-items:baseline;flex-wrap:wrap;gap:8px">
              <div class="kpi-val xl">${PS.fmt(totFans)}</div>
              <span class="gpill ${gpCls(totToday)}">今日<b>${PS.sgn(totToday)}</b></span>
              <span class="gpill ${gpCls(tot7)}">7日<b>${PS.sgn(tot7)}</b></span>
              <span class="gpill ${gpCls(tot30)}">30日<b>${PS.sgn(tot30)}</b></span>
            </div>
            ${fanShareList.length ? `
              <div class="fans-share-bar" aria-label="各平台粉丝占比" style="margin-top:6px">
                ${fanShareList.map(x => {
                  const pct = totFans ? (x.total / totFans) * 100 : 0;
                  const col = `var(--p-${x.id}, ${PS.PLATFORMS[x.id]?.color || '#3E63DD'})`;
                  return `<span class="fans-share-seg" style="width:${Math.max(1.5, pct).toFixed(2)}%;background:${col}" title="${PS.esc(PS.PLATFORMS[x.id]?.name || x.id)}：${PS.fmt(x.total)} (${pct.toFixed(1)}%)"></span>`;
                }).join('')}
              </div>
              <div class="fans-share-list">
                ${fanShareList.map(x => {
                  const pct = totFans ? (x.total / totFans) * 100 : 0;
                  const col = `var(--p-${x.id}, ${PS.PLATFORMS[x.id]?.color || '#3E63DD'})`;
                  return `<div class="fans-share-item">
                    <i class="fans-share-dot" style="background:${col}"></i>
                    <span class="clip1">${PS.esc(PS.PLATFORMS[x.id]?.name || x.id)}</span>
                    <span class="grow"></span>
                    <b class="mono">${PS.fmt(x.total)}</b>
                    <span class="sub mono" style="font-size:11px;min-width:38px;text-align:right">${pct >= 0.1 ? pct.toFixed(1) + '%' : '<0.1%'}</span>
                  </div>`;
                }).join('')}
              </div>
            ` : '<div class="sub" style="padding:12px 0">尚未采集到各平台粉丝，点击右上角「立即采数」开始记录。</div>'}
          </div>
          <div class="stack tight">
            <div class="chart-box" id="fansChart"></div>
            <div class="sub" style="font-size:11.5px;text-align:right">${fansChartMode === 'delta' ? '彩色向上柱 = 当日涨粉 · 红色向下柱 = 当日掉粉（悬停柱子查看分平台明细）' : '按所有已采集平台的实测快照累加展示（每日持续采集后趋势更平滑）'}</div>
          </div>
        </div>
      </section>

      <section>
        <div class="card-h" style="margin-bottom:10px">
          <h3>各平台趋势（${active.length} 家启用中）</h3>
          <a class="sub" href="#settings">管理专用 Chrome 与平台开关 ›</a>
        </div>
        <div class="plat-cards">
          ${pStats.map(ps => {
            const p = PS.PLATFORMS[ps.id], st = PS.S.platformStatus[ps.id] || { state: 'warn' };
            const wc = an.platformCounts?.[ps.id] || 0;
            const hasFol = Object.keys(PS.S.followers[ps.id] || {}).length > 0;
            const fSync = PS.platSyncInfo(ps.id, 'followers');
            const wSync = PS.platSyncInfo(ps.id, 'works');
            const isBroken = fSync.status === 'error' || wSync.status === 'error';
            const notLogged = fSync.status === 'not_logged_in' || wSync.status === 'not_logged_in';
            const dotCls = isBroken ? 'bad' : (st.state === 'ok' ? 'live' : 'warn');
            const wTag = wSync.status === 'unsupported'
              ? '<span class="pill" style="font-size:10px;padding:0 5px" title="该平台支持辅助发布与粉丝采集，暂不支持作品明细">仅发布+粉</span>'
              : wSync.status === 'error'
                ? `<span class="pill warn" style="font-size:10px;padding:0 5px" title="${PS.esc(wSync.detail)}">⚠ 采数失败</span>`
                : wSync.status === 'not_logged_in'
                  ? '<span class="pill wait" style="font-size:10px;padding:0 5px">未登录</span>'
                  : (wc ? `<span class="sub" style="font-size:11px">${wc} 作品</span>` : '<span class="sub" style="font-size:10.5px">未采作品</span>');
            const tsText = fSync.lastSuccessAt || wSync.lastSuccessAt || fSync.lastTry || wSync.lastTry;
            const errNote = isBroken ? (wSync.status === 'error' ? wSync.detail : fSync.detail) : (notLogged ? '未登录，点系统页扫码' : '');
            return `<div class="pc" style="${isBroken ? 'border-color:color-mix(in srgb,#e5484d 45%,var(--line))' : ''}">
              <div class="row" style="gap:7px">${PS.plogo(ps.id, 22)}<b style="font-size:13.5px">${p.name}</b><span class="grow"></span>${wTag}<i class="dot ${dotCls}"></i></div>
              <div class="pc-val">${hasFol ? PS.fmt(ps.total) : '–'}</div>
              <div class="row" style="gap:5px;flex-wrap:wrap">${hasFol ? `<span class="gpill ${gpCls(ps.today)}">今<b>${PS.sgn(ps.today)}</b></span><span class="gpill ${gpCls(ps.d7)}">7日<b>${PS.sgn(ps.d7)}</b></span>` : `<span class="sub" style="font-size:11.5px">${fSync.status === 'never' ? '尚未采集粉丝' : fSync.status === 'not_logged_in' ? '未登录' : '粉丝采集失败'}</span>`}</div>
              <div class="pc-sp">${PS.sparklineSVG(ps.id, PS.S.followers[ps.id])}</div>
              ${errNote
                ? `<div class="ps-sync-err clip2" title="${PS.esc(errNote)}">${PS.esc(errNote)}</div>`
                : `<div class="ps-sync-meta">${tsText ? `更新于 ${PS.esc(PS.fmtRelTime(tsText))}` : '尚未同步 · 点右上角立即采数'}</div>`}
            </div>`;
          }).join('')}
        </div>
      </section>
    `);

    PS.drawStackedFans(main.querySelector('#fansChart'), PS.S.followers, active, fanMarksEps, fansChartMode);
    main.querySelectorAll('[data-fmode]').forEach(b => b.onclick = () => {
      fansChartMode = b.dataset.fmode;
      PS.pages.dashboard();
    });
    main.querySelector('#focusAutopilotBtn')?.addEventListener('click', openAutopilotModal);
    main.querySelector('#focusImportBtn')?.addEventListener('click', openQuickImportModal);
    main.querySelector('#focusGoBtn')?.addEventListener('click', () => goPipelineItem(focusItem));
    main.querySelector('#focusTrashBtn')?.addEventListener('click', async e => {
      e.currentTarget.disabled = true;
      try {
        await archivePipelineItem(focusItem, () => PS.pages.dashboard());
      } catch (err) {
        PS.toast(err.message || '移入回收站失败', 'warn');
        e.currentTarget.disabled = false;
      }
    });
    main.querySelector('#dashCollect').onclick = async e => {
      const btn = e.currentTarget;
      const old = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = '正在采集粉丝与作品流量…';
      try {
        const resF = await PS.api('POST', '/api/collect/followers', {});
        if (resF.followersLive) {
          PS.S.liveFollowerPlats = Object.keys(resF.followersLive);
          for (const [pid, dayMap] of Object.entries(resF.followersLive)) {
            if (dayMap && Object.keys(dayMap).length) PS.S.followers[pid] = { ...dayMap };
          }
        }
        if (resF.platformStatus) PS.S.platformStatus = { ...PS.S.platformStatus, ...resF.platformStatus };
        if (resF.syncState) PS.S.syncState = resF.syncState;
        const resM = await PS.api('POST', '/api/collect/metrics', {});
        if (resM.chromeStatus) {
          PS.S.chromeStatus = resM.chromeStatus;
          PS.S.daemon.chromeOnline = !!resM.chromeStatus.online;
        }
        if (resM.platformStatus) PS.S.platformStatus = { ...PS.S.platformStatus, ...resM.platformStatus };
        if (resM.syncState) PS.S.syncState = resM.syncState;
        if (resM.daemonLogs) PS.S.daemonLogs = resM.daemonLogs;
        if (resM.last_metrics_at) PS.S.daemon.lastMetricsAt = resM.last_metrics_at;
        if (resM.analytics) PS.S.analytics = resM.analytics;
        PS.save();
        const allErrs = [...(resF.errors || []), ...(resM.errors || [])];
        if (allErrs.length) {
          const names = [...new Set(allErrs.map(x => x.name))].join('、');
          PS.toast(`采数完成（${resF.collected || 0} 家粉丝 + ${resM.collected || 0} 条作品），但 ${names} 存在异常或未登录，详见顶部提醒条`, 'warn');
        } else {
          PS.toast(`采数完成：${resF.collected || 0} 家粉丝 + ${resM.collected || 0} 条真实作品已入库 ✓`, (resF.collected || resM.collected) ? 'good' : 'warn');
        }
        PS.pages.dashboard();
      } catch (err) {
        PS.toast(err.message || '采数失败', 'warn');
        btn.disabled = false;
        btn.innerHTML = old;
      }
    };
  };

  // ==================== 中控 · 流水线与回收站（#pipeline · 一眼看全当前进度 + 彻底清理测试记录） ====================
  PS.pages.pipeline = async function () {
    let pipe = PS.S.pipeline;
    try {
      pipe = await PS.api('GET', '/api/pipeline');
      PS.S.pipeline = pipe;
      PS.save();
    } catch (e) {}
    pipe = pipe || { active: [], trash: [], counts: { active: 0, trash: 0 } };
    const activeItems = pipe.active || [];
    const trashItems = pipe.trash || [];

    const main = PS.shell('pipeline', [['中控', '#dashboard'], ['流水线 · 回收站', '#pipeline']], `
      <div class="ph">
        <div>
          <h1>流水线 · 回收站</h1>
          <p>一页看清工厂里正在推进的内容处于哪一道工序、下一步要做什么；同时集中管理回收站里的测试/废弃记录，随时彻底清空。</p>
        </div>
        <div class="acts" style="flex-wrap:wrap">
          <a class="btn" href="#source">从信源挑一题 ›</a>
          <a class="btn primary" href="#pool">+ 新建选题开写</a>
        </div>
      </div>

      <section class="stack">
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <h2 class="m0" style="font-size:16px">① 当前流水线（进行中 ${activeItems.length} 条）</h2>
          ${activeItems.length > 1 ? '<span class="pill wait">建议同时只保留 1 条在制，其余可先移入回收站保持专注</span>' : ''}
        </div>

        ${activeItems.length ? activeItems.map((it, idx) => `
          <div class="card focus-card">
            <div class="row" style="gap:8px;flex-wrap:wrap">
              ${idx === 0 ? '<span class="pill accent">★ 当前主推</span>' : `<span class="pill">排队 #${idx + 1}</span>`}
              <span class="pill ${it.currentStage === 'publish' ? 'wait' : 'info'}">${PS.esc(it.currentLabel)}</span>
              ${it.meta ? `<span class="sub" style="font-size:12px">${PS.esc(it.meta)}</span>` : ''}
              <span class="grow"></span>
              <button type="button" class="btn ghost s" data-pipe-trash="${idx}">移入回收站</button>
            </div>
            <div style="font-size:16.5px;font-weight:700;line-height:1.4">${PS.esc(it.title)}</div>
            ${renderStageTrack(it)}
            <div class="focus-next-box">
              <b>下一步要做什么才能发出去：</b>${PS.esc(it.nextAction || '继续进入下一道工序。')}
            </div>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <button type="button" class="btn primary s" data-pipe-go="${idx}">${PS.esc(it.nextLabel)}</button>
            </div>
          </div>
        `).join('') : `
          <div class="card stack" style="padding:26px 24px">
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <span class="pill good">✓ 0 条进行中</span>
              <b style="font-size:15.5px">当前流水线完全清空（Clean Slate）</b>
            </div>
            <p class="sub m0" style="line-height:1.65">现在没有任何半成品悬在中间。你可以安心挑一条新选题，从写稿一路推进到发布；已发作品的实测播放与涨粉都会保留在「复盘」。</p>
            <div class="row" style="gap:8px;margin-top:4px;flex-wrap:wrap">
              <a class="btn primary s" href="#source">去日报 / 对标挑一题 ›</a>
              <a class="btn s" href="#pool">手动新建一条选题 ›</a>
              <a class="btn s" href="#review">去复盘看已发作品 ›</a>
            </div>
          </div>
        `}
      </section>

      <section class="card stack" style="margin-top:6px">
        <div class="row" style="gap:10px;flex-wrap:wrap">
          <div>
            <h2 class="m0" style="font-size:16px">② 回收站 / 已归档（${trashItems.length} 条）</h2>
            <p class="sub m0" style="font-size:12px;margin-top:3px">所有被移出的测试选题、废弃草稿与已归档发布单都集中在这里。彻底删除只清理测试/历史流程单，绝不影响「复盘」里的真实已发作品和涨粉数据。</p>
          </div>
          <span class="grow"></span>
          ${trashItems.length ? '<button type="button" class="btn warn s" id="emptyTrashBtn">清空回收站（彻底删除全部）</button>' : '<span class="pill good">✓ 回收站已清空</span>'}
        </div>

        ${trashItems.length ? `<div class="stack tight">
          ${trashItems.map((t, idx) => `<div class="trash-row">
            <span class="pill" style="font-size:11px;padding:1px 7px;flex:none">${PS.esc(t.kindLabel)}</span>
            <div class="min0 grow">
              <b class="clip1" style="display:block;font-size:13.5px">${PS.esc(t.title)}</b>
              <div class="sub" style="font-size:11.5px">${PS.esc(t.reason)}${t.updatedAt ? ` · ${PS.esc(t.updatedAt)}` : ''}</div>
            </div>
            <button type="button" class="btn s" data-trash-restore="${idx}">恢复到流水线</button>
            <button type="button" class="btn ghost s" data-trash-purge="${idx}" style="color:var(--warn)">彻底删除</button>
          </div>`).join('')}
        </div>` : '<div class="sub" style="padding:10px 2px;font-size:13px">回收站里干干净净，没有任何测试残留。</div>'}
      </section>
    `, 'mid');

    const applyPipeRes = res => {
      if (res.lifecycle) PS.S.lifecycle = res.lifecycle;
      if (res.pipeline) PS.S.pipeline = res.pipeline;
      if (Array.isArray(res.topics)) PS.S.topics = res.topics;
      if (Array.isArray(res.publishEpisodes)) PS.S.publishEpisodes = res.publishEpisodes;
      PS.save();
    };

    main.querySelectorAll('[data-pipe-go]').forEach(b => b.onclick = () => goPipelineItem(activeItems[+b.dataset.pipeGo]));
    main.querySelectorAll('[data-pipe-trash]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try {
        await archivePipelineItem(activeItems[+b.dataset.pipeTrash], () => PS.pages.pipeline());
      } catch (err) {
        PS.toast(err.message || '移入回收站失败', 'warn');
        b.disabled = false;
      }
    });
    main.querySelectorAll('[data-trash-restore]').forEach(b => b.onclick = async () => {
      const t = trashItems[+b.dataset.trashRestore];
      if (!t) return;
      b.disabled = true;
      try {
        const res = await PS.api('POST', '/api/lifecycle/restore', { kind: t.kind, id: t.id });
        applyPipeRes(res);
        PS.toast(`已恢复「${t.title.slice(0, 16)}」回流水线 ✓`, 'good');
        PS.pages.pipeline();
      } catch (err) {
        PS.toast(err.message || '恢复失败', 'warn');
        b.disabled = false;
      }
    });
    main.querySelectorAll('[data-trash-purge]').forEach(b => b.onclick = async () => {
      const t = trashItems[+b.dataset.trashPurge];
      if (!t) return;
      b.disabled = true;
      try {
        const res = await PS.api('POST', '/api/lifecycle/purge', { kind: t.kind, id: t.id });
        applyPipeRes(res);
        PS.toast(`已彻底删除「${t.title.slice(0, 16)}」✓`, 'good');
        PS.pages.pipeline();
      } catch (err) {
        PS.toast(err.message || '删除失败', 'warn');
        b.disabled = false;
      }
    });
    main.querySelector('#emptyTrashBtn')?.addEventListener('click', () => {
      PS.modal({
        title: `确认清空回收站（共 ${trashItems.length} 条）？`,
        body: `<p class="m0" style="line-height:1.65">将永久删除回收站中的 <b>${trashItems.length} 条</b>测试选题与历史发布单，让你从 0 干净开局（Clean Slate）。<br><span class="sub">提示：「复盘」里的真实已发作品播放和全平台涨粉记录完全不受影响。</span></p>`,
        foot: `<button class="btn" data-close>取消</button><button class="btn primary" id="confirmPurgeAll">确认彻底清空</button>`,
        onOpen(mb, close) {
          mb.querySelector('#confirmPurgeAll').onclick = async e => {
            e.currentTarget.disabled = true;
            e.currentTarget.textContent = '正在清空…';
            try {
              const res = await PS.api('POST', '/api/lifecycle/purge', { all: true });
              applyPipeRes(res);
              close();
              PS.toast('回收站已彻底清空，现在是 100% Clean Slate ✓', 'good');
              PS.pages.pipeline();
            } catch (err) {
              PS.toast(err.message || '清空失败', 'warn');
              e.currentTarget.disabled = false;
            }
          };
        },
      });
    });
  };
})();
