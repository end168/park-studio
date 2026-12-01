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

  // ==================== 中控（#dashboard · 极简当前推进条 + 数据大屏为主体） ====================
  // ==================== 中控（#dashboard · 极简 3 块：当前推进 + 全平台粉丝结论 + 各平台趋势） ====================
  let lcFilter = 'active';
  let lcExpanded = false;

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

    const insights = (an.insights && an.insights.length) ? an.insights : [
      { cls: 'g', tag: '粉丝', html: `当前全网实测总粉 <b>${PS.fmt(totFans)}</b>，点击右上角「<b>立即采数</b>」即可同步各平台最新粉丝与单期作品播放。` },
    ];

    // 给堆叠图准备真实发布日虚线标记
    const fanMarksEps = realEps.map(e => ({ episode: e.index, nick: e.nick, schedule: e.published_at || '' }));

    const lcItemsAll = PS.S.lifecycle || [];
    // 已发布 / 已归档的内容归入复盘，绝不干扰进行中 To Do 列表
    const lcActive = lcItemsAll.filter(x => x.currentStage !== 'review' && !x.archived);
    const lcItems = lcExpanded
      ? (lcFilter === 'active' ? lcActive : lcActive.filter(x => x.currentStage === lcFilter)).slice(0, 8)
      : lcActive.slice(0, 2);
    const LC_STEPS = [
      ['script', '1.写稿'],
      ['shoot', '2.开拍'],
      ['cut', '3.剪辑'],
      ['package', '4.打包'],
      ['publish', '5.发布'],
      ['review', '6.复盘'],
    ];

    const rawLastAt = an.lastMetricsAt || PS.S.daemon.lastMetricsAt || '未采集';
    const lastAtDisp = PS.fmtRelTime(rawLastAt);
    const alertBanner = PS.syncAlertBanner(active);

    const main = PS.shell('dashboard', [['中控', '#dashboard']], `
      <div class="ph">
        <div>
          <h1>中控大屏</h1>
          <p>已入库 ${an.totalWorks || 0} 条真实作品 · <span title="${PS.esc(rawLastAt)}">上次采数：<b>${PS.esc(lastAtDisp)}</b></span> · 已发作品统一在 <a href="#review">复盘</a> 查看。</p>
        </div>
        <div class="acts" style="flex-wrap:wrap">
          <button class="btn" id="autopilotBtn">${PS.icon('spark', 'sm')}⚡ 上来就拍 · 一键全自动</button>
          <button class="btn" id="quickImportBtn">${PS.icon('upload', 'sm')}导入素材 / 贴稿</button>
          <button class="btn primary" id="dashCollect">${PS.icon('refresh', 'sm')}立即采数（粉丝+流量）</button>
        </div>
      </div>

      ${alertBanner}

      <section class="working-strip" aria-label="当前推进">
        <div class="working-head">
          <span class="working-title">当前推进（生产流水线）</span>
          <span class="sub" style="font-size:12px">${lcActive.length ? `进行中 ${lcActive.length} 条 · 做完自动进复盘` : '当前空闲，无积压半截子'}</span>
          <span class="grow"></span>
          <a class="sub" href="#source" style="font-size:12px">今日信源 ${newsCount} 条 ›</a>
          ${lcActive.length > 2 ? `<button type="button" class="btn ghost s" id="lcToggleBtn" style="height:24px;padding:0 8px;font-size:11.5px">${lcExpanded ? '收起 ▴' : `展开全部 (${lcActive.length}) ▾`}</button>` : ''}
        </div>
        ${lcExpanded && lcActive.length ? `<div class="seg" id="lcFilterSeg" style="width:fit-content">
          ${[
            ['active', `全部进行中 (${lcActive.length})`],
            ['script', '写稿'],
            ['shoot', '待开拍'],
            ['cut', '剪辑中'],
            ['package', '待打包'],
            ['publish', '待发布'],
          ].map(([k, lab]) => `<button type="button" class="${lcFilter === k ? 'on' : ''}" data-lcf="${k}">${lab}</button>`).join('')}
        </div>` : ''}
        <div class="working-list">
          ${lcItems.map((it, idx) => {
            const pillCls = it.currentStage === 'publish' ? 'wait' : 'accent';
            const dots = LC_STEPS.map(([sk, sl]) => {
              const done = !!it.stages?.[sk];
              const cur = it.currentStage === sk;
              return `<i class="${cur ? 'cur' : done ? 'done' : ''}" title="${sl}"></i>`;
            }).join('');
            return `<div class="working-row">
              <span class="pill ${pillCls}" style="font-size:11px;padding:1px 7px;flex:none">${PS.esc(it.currentLabel)}</span>
              <b class="clip1 grow" style="font-size:13px;min-width:0">${PS.esc(it.title)}</b>
              <span class="working-dots" aria-hidden="true">${dots}</span>
              ${it.meta ? `<span class="sub" style="font-size:11px;white-space:nowrap">${PS.esc(it.meta)}</span>` : ''}
              <button type="button" class="btn primary s" style="height:26px;padding:0 10px;font-size:12px;flex:none" data-lc-go="${idx}">${PS.esc(it.nextLabel)}</button>
              <button type="button" class="btn ghost s" style="height:26px;padding:0 7px;font-size:11.5px;flex:none" data-lc-arch="${idx}" title="已发完或不再推进？点此移出当前推进">✓ 移出</button>
            </div>`;
          }).join('') || '<div class="row" style="padding:4px 2px;gap:8px"><span class="sub" style="font-size:12.5px">生产线很干净！选一条新灵感开写，或点右上角「⚡ 上来就拍 · 一键全自动」。</span><span class="grow"></span><a class="btn s" href="#pool">去选题与写稿 ›</a></div>'}
        </div>
      </section>

      <section class="dash-top">
        <div class="card">
          <div class="card-h">
            <h3>全平台总粉丝</h3>
            <span class="sub">实测数据 · 每日按平台堆叠 · 虚线为发布日</span>
          </div>
          <div class="row" style="align-items:baseline;margin-bottom:10px">
            <div class="kpi-val xl">${PS.fmt(totFans)}</div>
            <span class="gpill">今日<b>${PS.sgn(totToday)}</b></span>
            <span class="gpill">7日<b>${PS.sgn(tot7)}</b></span>
            <span class="gpill">30日<b>${PS.sgn(tot30)}</b></span>
          </div>
          <div class="chart-box" id="fansChart"></div>
        </div>

        <div class="card">
          <div class="card-h">
            <h3>人话结论</h3>
            <a class="sub" href="#review">看复盘与作品分析 ›</a>
          </div>
          <div class="ins-list">
            ${insights.map(i => `<div class="ins-item"><em class="${i.cls}">${i.tag}</em><div>${i.html}</div></div>`).join('')}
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
              <div class="row" style="gap:5px;flex-wrap:wrap">${hasFol ? `<span class="gpill">今<b>${PS.sgn(ps.today)}</b></span><span class="gpill">7日<b>${PS.sgn(ps.d7)}</b></span>` : `<span class="sub" style="font-size:11.5px">${fSync.status === 'never' ? '尚未采集粉丝' : fSync.status === 'not_logged_in' ? '未登录' : '粉丝采集失败'}</span>`}</div>
              <div class="pc-sp">${PS.sparklineSVG(ps.id, PS.S.followers[ps.id])}</div>
              ${errNote
                ? `<div class="ps-sync-err clip2" title="${PS.esc(errNote)}">${PS.esc(errNote)}</div>`
                : `<div class="ps-sync-meta">${tsText ? `更新于 ${PS.esc(PS.fmtRelTime(tsText))}` : '尚未同步 · 点右上角立即采数'}</div>`}
            </div>`;
          }).join('')}
        </div>
      </section>
    `);

    PS.drawStackedFans(main.querySelector('#fansChart'), PS.S.followers, active, fanMarksEps);
    main.querySelector('#autopilotBtn').onclick = openAutopilotModal;
    main.querySelector('#quickImportBtn').onclick = openQuickImportModal;
    main.querySelector('#lcToggleBtn')?.addEventListener('click', () => { lcExpanded = !lcExpanded; PS.pages.dashboard(); });
    main.querySelectorAll('[data-lcf]').forEach(b => b.onclick = () => { lcFilter = b.dataset.lcf; PS.pages.dashboard(); });
    main.querySelectorAll('[data-lc-arch]').forEach(b => b.onclick = async () => {
      const it = lcItems[+b.dataset.lcArch];
      if (!it || !it.rawId) return;
      b.disabled = true;
      try {
        const res = await PS.api('POST', '/api/lifecycle/archive', { kind: it.kind, id: it.rawId, action: 'done' });
        if (res.lifecycle) PS.S.lifecycle = res.lifecycle;
        if (res.publishEpisodes) PS.S.publishEpisodes = res.publishEpisodes;
        if (it.kind === 'cut' && PS.S.cutProject) {
          PS.S.cutProject.title = '';
          PS.S.cutProject.sourceFile = '';
          PS.S.cutProject.lines = [];
          PS.S.cutProject.shots = [];
        }
        if (it.kind === 'topic') {
          const t = (PS.S.topics || []).find(x => x.id === it.rawId);
          if (t) t.trash = true;
        }
        PS.save();
        PS.toast(`已将「${it.title.slice(0, 16)}」移出当前推进 ✓`, 'good');
        PS.pages.dashboard();
      } catch (err) {
        PS.toast(err.message || '归档失败', 'warn');
        b.disabled = false;
      }
    });
    main.querySelectorAll('[data-lc-go]').forEach(b => b.onclick = async () => {
      const it = lcItems[+b.dataset.lcGo];
      if (!it) return;
      if (it.episodeId) PS.setActivePubEp(it.episodeId);
      if (it.topicId && it.nextHash.startsWith('#write')) PS.selectTopicForWrite?.(it.topicId);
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
        location.hash = it.nextHash;
        return;
      }
      location.hash = it.nextHash;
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
})();
