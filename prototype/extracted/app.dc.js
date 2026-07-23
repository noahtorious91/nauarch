
class Component extends DCLogic {
  constructor(props) {
    super(props);
    const agents = this.buildAgents();
    const feed = [];
    agents.filter(a => a.status === 'active').slice(0, 7).forEach(a => {
      feed.push({ t: this.nowStr(), name: a.name, c: '#4cd07d', m: 'running · ' + a.task, lvl: 'info' });
    });
    this.state = { agents, query: '', statusFilter: 'all', typeFilter: 'all', selected: {}, focusedId: null, clock: this.nowStr(), feed, showSpawn: false, draft: this.defaultDraft(), viewMode: 'fleet', handoffFor: null };
  }

  componentDidMount() { this.timer = setInterval(() => this.tick(), 1000); }
  componentWillUnmount() { clearInterval(this.timer); }

  // ---- helpers ----
  rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  nowStr() { const d = new Date(); const p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }
  fmt(s) { s = Math.max(0, Math.floor(s)); const m = Math.floor(s / 60), ss = s % 60; return String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0'); }
  fmtShort(s) { s = Math.floor(s); if (s < 60) return s + 's'; if (s < 3600) return Math.floor(s / 60) + 'm'; return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm'; }

  pickTask(type) {
    const P = {
      coding: ['Reviewing PR #' + this.rint(4200, 4999), 'Refactoring auth module', 'Running test suite (412)', 'Fixing build #' + this.rint(900, 999), 'Migrating schema v' + this.rint(3, 9), 'Bumping 14 dependencies', 'Patching CVE-2026-' + this.rint(1000, 9999), 'Generating API docs'],
      research: ['Synthesizing 14 sources', 'Crawling 38 competitor pages', 'Extracting citations', 'Summarizing Q2 earnings call', 'Benchmarking 6 models', 'Mapping market segments', 'Fact-checking draft v3'],
      support: ['Triaging ticket #' + this.rint(80000, 89999), 'Drafting reply to #' + this.rint(80000, 89999), 'Routing escalation queue', 'Sentiment on 220 tickets', 'Tagging inbox backlog', 'Summarizing CSAT survey']
    };
    return this.pick(P[type]);
  }
  pickError() { return this.pick(['rate limit exceeded (429)', 'tool timeout after 30s', 'OOM · heap exhausted', 'auth token expired', 'upstream 503 · model gw', 'context overflow 200k', 'sandbox crashed', 'loop guard tripped']); }
  streamLine(type) {
    const L = {
      coding: ['cloned octo/api@main', 'npm ci · 1284 pkgs', 'running 412 tests…', 'tests 408/412 pass', 'lint: 3 warnings', 'applied patch auth.go', 'diff +142 −38', 'pushed agent/fix-' + this.rint(10, 99)],
      research: ['fetched 14 sources', 'parsed 220 claims', 'dedup → 180 unique', 'scoring relevance', 'embedding 1.2k chunks', 'cross-checking dates', 'drafting section 3/5'],
      support: ['classified → billing', 'confidence 0.92', 'drafted reply', 'routed to tier-2', 'sentiment: negative', 'linked KB-2281', 'SLA 38m remaining']
    };
    return this.pick(L[type]);
  }

  buildAgents() {
    const T = ['coding', 'research', 'support'];
    const names = {
      coding: ['code-reviewer', 'pr-synth', 'refactor-bot', 'test-writer', 'build-fixer', 'lint-daemon', 'migrate-runner', 'dep-bumper', 'sast-scanner', 'doc-gen'],
      research: ['research-scout', 'web-crawler', 'doc-synth', 'citation-chk', 'market-analyst', 'paper-reader', 'trend-watch', 'data-miner'],
      support: ['support-triage', 'ticket-router', 'faq-responder', 'sentiment-w', 'escalation', 'churn-predict', 'csat-analyzer']
    };
    const regions = ['us-east-1', 'us-west-2', 'eu-west-1', 'ap-south-1'];
    const providers = ['anthropic', 'openai', 'google', 'openrouter', 'minimax', 'selfhosted'];
    const scaffolds = this.scaffoldCatalog().map(s => s[0]);
    const sandboxes = this.sandboxCatalog().map(s => s[0]);
    const out = []; let idn = 1042;
    for (let i = 0; i < 30; i++) {
      const type = T[i % 3];
      const base = names[type][Math.floor(Math.random() * names[type].length)];
      const name = base + '-' + String((i % 9) + 1).padStart(2, '0');
      const r = Math.random();
      const status = r < 0.36 ? 'active' : r < 0.56 ? 'scheduled' : r < 0.8 ? 'idle' : r < 0.92 ? 'unhealthy' : 'paused';
      const provider = this.pick(providers);
      const memKb = this.rint(0, 60);
      const a = {
        id: 'AGT-' + (idn++), name, type,
        provider, model: this.pick(this.modelsFor(provider)), region: this.pick(regions), status,
        harness: { scaffold: this.pick(scaffolds), sandbox: this.pick(sandboxes) },
        memory: this.newMemory(type, memKb, this.rint(60, 82000)),
        task: this.pickTask(type),
        progress: status === 'active' ? this.rint(5, 88) : 0,
        elapsed: status === 'active' ? this.rint(20, 420) : 0,
        nextRun: status === 'scheduled' ? this.rint(30, 900) : 0,
        idleFor: status === 'idle' ? this.rint(90, 2400) : 0,
        error: status === 'unhealthy' ? this.pickError() : '',
        tasksDone: this.rint(8, 940), errRate: +(Math.random() * 4.8).toFixed(1),
        tokens: this.rint(50, 940), latency: this.rint(140, 1050), cpu: this.rint(8, 78), uptime: this.rint(1, 96),
        claudeMd: this.claudeTemplate(type), tools: this.profileTools(type),
        scheduleSummary: status === 'scheduled' ? this.pick(['every 15 minutes', 'every 30 minutes', 'every 1 hour', 'every 6 hours', 'every 1 day', 'cron · 0 9 * * *']) : null,
        log: []
      };
      a.log = this.seedLog(a);
      out.push(a);
    }
    return out;
  }

  seedLog(a) {
    const now = this.nowStr(); const out = [];
    const n = 4 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) out.push({ t: now, lvl: 'info', m: this.streamLine(a.type) });
    if (a.status === 'active') out.push({ t: now, lvl: 'info', m: '▸ ' + a.task });
    if (a.status === 'unhealthy') out.push({ t: now, lvl: 'err', m: '✕ ' + a.error });
    return out;
  }

  tick() {
    if (this.props.liveUpdates === false) { this.setState({ clock: this.nowStr() }); return; }
    const now = this.nowStr(); const newFeed = []; const acc = this.props.accent || '#4cd07d';
    const push = (a, line) => { a.log = [...a.log.slice(-39), line]; };
    const agents = this.state.agents.map(orig => {
      const a = { ...orig };
      if (a.memory) {
        a.memory = { ...a.memory, updatedAgo: a.memory.updatedAgo + 1 };
        if (a.status === 'active' && Math.random() < 0.035) {
          a.memory = { ...a.memory, sizeKb: a.memory.sizeKb + this.rint(1, 3), updatedAgo: 0, content: a.memory.content || this.memorySnippet(a.type), version: (a.memory.version || 0) + 1 };
          push(a, { t: now, lvl: 'info', m: '💾 memory checkpoint saved (' + a.memory.sizeKb + 'kb)' });
        }
      }
      if (a.status === 'active') {
        a.elapsed++;
        a.progress = Math.min(100, a.progress + (3 + Math.random() * 7));
        a.cpu = Math.round(this.clamp(a.cpu + (Math.random() * 16 - 8), 4, 98));
        a.latency = Math.round(this.clamp(a.latency + (Math.random() * 70 - 35), 120, 1700));
        if (Math.random() < 0.55) push(a, { t: now, lvl: 'info', m: this.streamLine(a.type) });
        if (a.progress >= 100) {
          a.tasksDone++; a.tokens += this.rint(8, 44);
          push(a, { t: now, lvl: 'ok', m: '✓ complete · ' + a.task });
          newFeed.push({ t: now, name: a.name, c: acc, m: 'completed · ' + a.task, lvl: 'ok' });
          if (Math.random() < 0.34) { a.task = this.pickTask(a.type); a.progress = 0; a.elapsed = 0; push(a, { t: now, lvl: 'info', m: '▸ started · ' + a.task }); }
          else { a.status = 'idle'; a.idleFor = 0; a.task = this.pickTask(a.type); }
        } else if (Math.random() < 0.012) {
          a.status = 'unhealthy'; a.error = this.pickError();
          push(a, { t: now, lvl: 'err', m: '✕ ' + a.error });
          newFeed.push({ t: now, name: a.name, c: '#f25a4e', m: 'error · ' + a.error, lvl: 'err' });
        }
      } else if (a.status === 'scheduled') {
        a.nextRun--;
        if (a.nextRun <= 0) {
          a.status = 'active'; a.progress = 0; a.elapsed = 0; a.task = this.pickTask(a.type);
          push(a, { t: now, lvl: 'info', m: '⏱ schedule fired · ' + a.task });
          newFeed.push({ t: now, name: a.name, c: '#58b6e6', m: 'schedule fired · ' + a.task, lvl: 'info' });
        }
      } else if (a.status === 'idle') {
        a.idleFor++;
        if (Math.random() < 0.028) {
          a.status = 'active'; a.progress = 0; a.elapsed = 0; a.task = this.pickTask(a.type);
          push(a, { t: now, lvl: 'info', m: '▸ invoked · ' + a.task });
          newFeed.push({ t: now, name: a.name, c: acc, m: 'invoked · ' + a.task, lvl: 'info' });
        }
      } else if (a.status === 'unhealthy') {
        if (Math.random() < 0.11) {
          a.status = 'idle'; a.idleFor = 0; a.error = '';
          push(a, { t: now, lvl: 'ok', m: 'recovered · agent reset' });
          newFeed.push({ t: now, name: a.name, c: '#707782', m: 'recovered', lvl: 'info' });
        } else if (Math.random() < 0.3) push(a, { t: now, lvl: 'err', m: 'retry failed · ' + a.error });
      }
      return a;
    });
    this.setState(s => ({ agents, clock: now, feed: [...newFeed, ...s.feed].slice(0, 60) }));
  }

  applyAction(ids, act) {
    const now = this.nowStr(); const set = new Set(ids); const newFeed = []; const acc = this.props.accent || '#4cd07d';
    const push = (a, line) => { a.log = [...a.log.slice(-39), line]; };
    const agents = this.state.agents.map(orig => {
      if (!set.has(orig.id)) return orig; const a = { ...orig };
      if (act === 'wake') { a.status = 'active'; a.progress = 0; a.elapsed = 0; a.task = this.pickTask(a.type); push(a, { t: now, lvl: 'info', m: '▸ manual wake · ' + a.task }); newFeed.push({ t: now, name: a.name, c: acc, m: 'manual wake', lvl: 'info' }); }
      else if (act === 'pause') { a.status = 'paused'; push(a, { t: now, lvl: 'warn', m: '‖ paused by operator' }); newFeed.push({ t: now, name: a.name, c: '#e6b53d', m: 'paused', lvl: 'warn' }); }
      else if (act === 'restart') { a.status = 'active'; a.progress = 0; a.elapsed = 0; a.error = ''; a.task = this.pickTask(a.type); push(a, { t: now, lvl: 'info', m: '↻ restarted · ' + a.task }); newFeed.push({ t: now, name: a.name, c: '#58b6e6', m: 'restarted', lvl: 'info' }); }
      else if (act === 'stop') { a.status = 'idle'; a.idleFor = 0; push(a, { t: now, lvl: 'info', m: '■ stopped → idle' }); newFeed.push({ t: now, name: a.name, c: '#707782', m: 'stopped', lvl: 'info' }); }
      else if (act === 'kill') { a.status = 'unhealthy'; a.error = 'terminated by operator'; push(a, { t: now, lvl: 'err', m: '✕ killed by operator' }); newFeed.push({ t: now, name: a.name, c: '#f25a4e', m: 'killed', lvl: 'err' }); }
      return a;
    });
    this.setState(s => ({ agents, feed: [...newFeed, ...s.feed].slice(0, 60) }));
  }

  toolCatalog() { return [['bash', 'bash'], ['file_edit', 'file edit'], ['code_search', 'code search'], ['git', 'git'], ['python', 'python'], ['web_search', 'web search'], ['browser', 'browser'], ['http', 'http'], ['sql', 'sql'], ['kb', 'knowledge base'], ['email', 'email'], ['slack', 'slack']]; }
  providerCatalog() {
    return [
      { key: 'anthropic', label: 'Anthropic', models: ['claude-opus-4.6', 'claude-sonnet-4.6', 'claude-haiku-4.6'] },
      { key: 'openai', label: 'OpenAI', models: ['gpt-5.1', 'gpt-5.1-mini', 'gpt-4.1'] },
      { key: 'google', label: 'Google', models: ['gemini-2.5-pro', 'gemini-2.5-flash'] },
      { key: 'openrouter', label: 'OpenRouter', models: ['openrouter/auto', 'llama-3.3-70b', 'deepseek-v3'] },
      { key: 'minimax', label: 'MiniMax', models: ['minimax-m2', 'minimax-text-01'] },
      { key: 'selfhosted', label: 'Self-hosted', models: ['llama-3.1-70b · vLLM', 'mistral-large · vLLM', 'qwen2.5-72b · Ollama'] }
    ];
  }
  modelsFor(key) { const p = this.providerCatalog().find(p => p.key === key); return p ? p.models : []; }
  providerColorMap() { return { anthropic: '#d97757', openai: '#74aa9c', google: '#8ab4f8', openrouter: '#b08cf0', minimax: '#e6b53d', selfhosted: '#9aa0a8' }; }
  scaffoldCatalog() { return [['claude-code', 'Claude Code', 'agentic coding scaffold'], ['custom-loop', 'Custom Loop', 'bespoke plan-act-reflect'], ['cursor-agent', 'Cursor-style', 'IDE-embedded agent'], ['assistants-api', 'Assistants Runtime', 'provider-managed threads']]; }
  sandboxCatalog() { return [['container', 'Container', 'Docker, ephemeral'], ['microvm', 'MicroVM', 'Firecracker, isolated'], ['local-shell', 'Local Shell', 'host process']]; }
  memorySnippet(type) {
    const M = {
      coding: ['repo uses pnpm, not npm', 'CI requires signed commits', 'staging creds live in vault/staging', 'prefers small PRs, under 200 lines'],
      research: ['user wants APA citations', 'exclude paywalled sources', 'prior brief: competitor pricing Q1', 'flag anything post-2025 as recent'],
      support: ['VIP tier escalates to #tier2', 'refund policy: 14 days, no questions', 'known bug: SSO timeout on Safari']
    };
    return (M[type] || ['general notes']).join('\n');
  }
  newMemory(type, kb, ago) { return { sizeKb: kb, updatedAgo: ago, content: kb > 0 ? this.memorySnippet(type) : '', version: kb > 0 ? 1 : 0 }; }
  fmtAgo(s) { if (s < 60) return s + 's ago'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; return Math.floor(s / 86400) + 'd ago'; }
  profileTools(type) { const d = { coding: ['bash', 'file_edit', 'code_search', 'git', 'python'], research: ['web_search', 'browser', 'http', 'python'], support: ['kb', 'email', 'slack', 'sql'] }[type] || []; const m = {}; d.forEach(k => m[k] = true); return m; }
  claudeTemplate(type) {
    return {
      coding: '# Coding Agent\n\nYou are an autonomous software engineer operating in the fleet.\n\n## Responsibilities\n- Review pull requests and propose concrete fixes\n- Run the test suite and triage failures\n- Keep dependencies and migrations current\n\n## Guardrails\n- Never force-push to protected branches\n- Open a PR for any change over 20 lines\n- Stop and escalate on CI you cannot resolve',
      research: '# Research Agent\n\nYou gather, synthesize, and fact-check information for the team.\n\n## Responsibilities\n- Collect and dedupe sources on a topic\n- Extract claims with citations\n- Produce concise, sourced briefs\n\n## Guardrails\n- Cite every non-obvious claim\n- Flag low-confidence findings\n- Never fabricate sources or quotes',
      support: '# Support Agent\n\nYou triage and resolve inbound customer tickets.\n\n## Responsibilities\n- Classify and route tickets by intent\n- Draft replies with a confidence score\n- Escalate anything outside policy\n\n## Guardrails\n- Never share PII across tickets\n- Defer refunds over $100 to a human\n- Match the customer tone, stay concise'
    }[type] || '# Agent\n\nDescribe the agent objective and guardrails here.';
  }
  profilePreset(type) { return { claudeMd: this.claudeTemplate(type), tools: this.profileTools(type) }; }
  setProfile(type) { this.setState(s => { const p = this.profilePreset(type); return { draft: { ...s.draft, type, claudeMd: p.claudeMd, tools: p.tools } }; }); }
  toggleTool(key) { this.setState(s => { const tools = { ...s.draft.tools }; tools[key] = !tools[key]; return { draft: { ...s.draft, tools } }; }); }
  setProvider(key) { const models = this.modelsFor(key); this.setState(s => ({ draft: { ...s.draft, provider: key, model: models[0] } })); }
  triggerDraftImport() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.txt,.md,.json';
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => this.dset('importedMemory', String(r.result || '')); r.readAsText(f); };
    inp.click();
  }
  exportMemory(id) {
    const a = this.state.agents.find(x => x.id === id); if (!a) return;
    const blob = new Blob([a.memory.content || ''], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = a.name + '.memory.txt'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    const now = this.nowStr();
    this.setState(s => ({ agents: s.agents.map(x => x.id === id ? { ...x, log: [...x.log.slice(-39), { t: now, lvl: 'info', m: '⇩ memory exported (' + x.memory.sizeKb + 'kb)' }] } : x) }));
  }
  triggerImportMemory(id) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.txt,.md,.json';
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => this.applyImportMemory(id, String(r.result || '')); r.readAsText(f); };
    inp.click();
  }
  applyImportMemory(id, text) {
    const now = this.nowStr(); const kb = Math.max(1, Math.round(text.length / 50));
    this.setState(s => ({ agents: s.agents.map(x => x.id === id ? { ...x, memory: { sizeKb: kb, updatedAgo: 0, content: text, version: (x.memory.version || 0) + 1 }, log: [...x.log.slice(-39), { t: now, lvl: 'ok', m: '⇧ memory imported (' + kb + 'kb)' }] } : x) }));
  }
  clearMemory(id) {
    const now = this.nowStr();
    this.setState(s => ({ agents: s.agents.map(x => x.id === id ? { ...x, memory: { sizeKb: 0, updatedAgo: 0, content: '', version: (x.memory.version || 0) + 1 }, log: [...x.log.slice(-39), { t: now, lvl: 'warn', m: '⊘ memory cleared' }] } : x) }));
  }
  openHandoff(id) { this.setState(s => ({ handoffFor: s.handoffFor === id ? null : id })); }
  closeHandoff() { this.setState({ handoffFor: null }); }
  doHandoff(toId) {
    const fromId = this.state.handoffFor; if (!fromId || !toId || fromId === toId) { this.setState({ handoffFor: null }); return; }
    const now = this.nowStr(); const from = this.state.agents.find(a => a.id === fromId); const to = this.state.agents.find(a => a.id === toId); if (!from || !to) return;
    const mem = from.memory; const acc = this.props.accent || '#4cd07d';
    this.setState(s => ({
      agents: s.agents.map(x => {
        if (x.id === fromId) return { ...x, memory: { sizeKb: 0, updatedAgo: 0, content: '', version: (x.memory.version || 0) + 1 }, log: [...x.log.slice(-39), { t: now, lvl: 'warn', m: '⇄ memory handed off → ' + to.name }] };
        if (x.id === toId) return { ...x, memory: { sizeKb: mem.sizeKb, updatedAgo: 0, content: mem.content, version: (x.memory.version || 0) + 1 }, log: [...x.log.slice(-39), { t: now, lvl: 'ok', m: '⇄ memory received ← ' + from.name }] };
        return x;
      }),
      feed: [{ t: now, name: to.name, c: acc, m: 'memory handoff from ' + from.name, lvl: 'info' }, ...s.feed].slice(0, 60),
      handoffFor: null
    }));
  }
  cronEstimate(cron) { const p = (cron || '').trim().split(/\s+/); const m = /^\*\/(\d+)$/.exec(p[0] || ''); if (m) return Math.max(60, +m[1] * 60); if (p[0] && p[0] !== '*' && p[1] === '*') return 3600; if (p[1] && p[1] !== '*' && (p[2] === '*' || !p[2])) return 6 * 3600; return 900; }
  scheduleSummaryOf(d) { if (d.schedMode === 'cron') return 'cron · ' + ((d.cron || '').trim() || '* * * * *'); const u = { minutes: 'minute', hours: 'hour', days: 'day' }[d.unit] || 'minute'; const n = +d.every || 1; return 'every ' + n + ' ' + u + (n !== 1 ? 's' : ''); }
  defaultDraft() {
    const now = new Date(); const pad = n => String(n).padStart(2, '0');
    const preset = this.profilePreset('coding');
    return { name: '', type: 'coding', trigger: 'ondemand', task: '', count: 1, region: 'us-east-1',
      provider: 'anthropic', model: 'claude-sonnet-4.6', scaffold: 'claude-code', sandbox: 'container',
      memorySource: 'fresh', memoryCloneFrom: '', importedMemory: '',
      schedMode: 'interval', every: 15, unit: 'minutes', startDate: now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()), startTime: pad(now.getHours()) + ':' + pad(now.getMinutes()), cron: '*/15 * * * *',
      claudeMd: preset.claudeMd, tools: preset.tools };
  }
  dset(field, val) { this.setState(s => ({ draft: { ...s.draft, [field]: val } })); }
  fmtInterval(min) { if (min < 60) return min + 'm'; if (min < 1440) return (min / 60) + 'h'; return (min / 1440) + 'd'; }
  pickTaskStable(type) { return { coding: 'Reviewing PR #4821', research: 'Synthesizing 14 sources', support: 'Triaging ticket #88213' }[type]; }

  spawnAgents() {
    const A = this.state, d = A.draft, now = this.nowStr(), acc = this.props.accent || '#4cd07d';
    const fallback = { coding: 'code-agent', research: 'research-agent', support: 'support-agent' };
    const base = d.name.trim() || fallback[d.type];
    const count = Math.max(1, Math.min(8, (d.count | 0) || 1));
    const status = d.trigger === 'continuous' ? 'active' : d.trigger === 'scheduled' ? 'scheduled' : 'idle';
    const summary = this.scheduleSummaryOf(d);
    const calcNext = () => {
      if (status !== 'scheduled') return 0;
      if (d.schedMode === 'cron') return this.cronEstimate(d.cron);
      const unitSec = { minutes: 60, hours: 3600, days: 86400 }[d.unit] || 60;
      const period = Math.max(1, (+d.every || 1)) * unitSec;
      const startTs = Date.parse((d.startDate || '') + 'T' + (d.startTime || '00:00'));
      return (startTs && startTs > Date.now()) ? Math.round((startTs - Date.now()) / 1000) : period;
    };
    const toolCount = Object.values(d.tools).filter(Boolean).length;
    let maxId = 0; A.agents.forEach(a => { const n = +a.id.split('-')[1]; if (n > maxId) maxId = n; });
    let memory, memNote;
    if (d.memorySource === 'clone' && d.memoryCloneFrom) {
      const src = A.agents.find(x => x.id === d.memoryCloneFrom);
      memory = src ? { sizeKb: src.memory.sizeKb, updatedAgo: 0, content: src.memory.content, version: 1 } : this.newMemory(d.type, 0, 0);
      memNote = src ? ('⇄ memory cloned from ' + src.name) : null;
    } else if (d.memorySource === 'import' && d.importedMemory) {
      const kb = Math.max(1, Math.round(d.importedMemory.length / 50));
      memory = { sizeKb: kb, updatedAgo: 0, content: d.importedMemory, version: 1 };
      memNote = '⇧ memory imported (' + kb + 'kb)';
    } else {
      memory = { sizeKb: 0, updatedAgo: 0, content: '', version: 0 };
      memNote = null;
    }
    const newOnes = [], newFeed = [];
    for (let i = 0; i < count; i++) {
      const name = count > 1 ? base + '-' + String(i + 1).padStart(2, '0') : base;
      const task = d.task.trim() || this.pickTask(d.type);
      const log = [
        { t: now, lvl: 'ok', m: '⊕ spawned by operator · ' + toolCount + ' tools' },
        { t: now, lvl: 'info', m: d.provider + ' · ' + d.model + ' · ' + d.region },
        { t: now, lvl: 'info', m: d.scaffold + ' scaffold · ' + d.sandbox + ' sandbox' }
      ];
      if (memNote) log.push({ t: now, lvl: 'info', m: memNote });
      log.push({ t: now, lvl: 'info', m: status === 'active' ? ('▸ ' + task) : status === 'scheduled' ? ('⏱ scheduled · ' + summary) : '○ idle · awaiting trigger' });
      newOnes.push({
        id: 'AGT-' + (++maxId), name, type: d.type, provider: d.provider, model: d.model, region: d.region, status, task,
        harness: { scaffold: d.scaffold, sandbox: d.sandbox }, memory: i === 0 ? memory : { ...memory },
        progress: status === 'active' ? 2 : 0, elapsed: 0, nextRun: calcNext(),
        idleFor: 0, error: '', tasksDone: 0, errRate: 0, tokens: 0, latency: this.rint(140, 400), cpu: status === 'active' ? this.rint(10, 40) : 2, uptime: 0,
        claudeMd: d.claudeMd, tools: { ...d.tools }, scheduleSummary: status === 'scheduled' ? summary : null,
        log
      });
      newFeed.push({ t: now, name, c: acc, m: 'spawned · ' + d.provider + ' · ' + d.model, lvl: 'ok' });
    }
    this.setState(s => ({ agents: [...newOnes, ...s.agents], feed: [...newFeed, ...s.feed].slice(0, 60), showSpawn: false, focusedId: newOnes[0].id, draft: this.defaultDraft() }));
  }

  renderVals() {
    const A = this.state;
    const accent = this.props.accent || '#4cd07d';
    const compact = this.props.density === 'compact';
    const liveOn = this.props.liveUpdates !== false;
    const SM = { active: { c: accent, l: 'ACTIVE' }, scheduled: { c: '#58b6e6', l: 'SCHEDULED' }, idle: { c: '#707782', l: 'IDLE' }, unhealthy: { c: '#f25a4e', l: 'UNHEALTHY' }, paused: { c: '#e6b53d', l: 'PAUSED' } };
    const TC = { coding: '#8aa0ff', research: '#b08cf0', support: '#e6b53d' };
    const TB = { coding: 'rgba(138,160,255,0.1)', research: 'rgba(176,140,240,0.1)', support: 'rgba(230,181,61,0.1)' };
    const PC = this.providerColorMap();
    const PL = Object.fromEntries(this.providerCatalog().map(p => [p.key, p.label]));
    const SCL = Object.fromEntries(this.scaffoldCatalog().map(s => [s[0], s[1]]));
    const SBL = Object.fromEntries(this.sandboxCatalog().map(s => [s[0], s[1]]));

    const counts = { total: A.agents.length, active: 0, scheduled: 0, idle: 0, unhealthy: 0, paused: 0 };
    A.agents.forEach(a => counts[a.status]++);
    const typeCounts = { coding: 0, research: 0, support: 0 };
    A.agents.forEach(a => typeCounts[a.type]++);

    const q = A.query.trim().toLowerCase();
    const visible = A.agents.filter(a => {
      if (A.statusFilter !== 'all' && a.status !== A.statusFilter) return false;
      if (A.typeFilter !== 'all' && a.type !== A.typeFilter) return false;
      if (q && !((a.name + ' ' + a.type + ' ' + a.model + ' ' + a.task + ' ' + a.id).toLowerCase().includes(q)) ) return false;
      return true;
    });

    const sel = A.selected;
    const lvlColor = lvl => lvl === 'ok' ? accent : lvl === 'err' ? '#f25a4e' : lvl === 'warn' ? '#e6b53d' : '#7e858f';

    const enrich = a => {
      const m = SM[a.status]; let stateLine, stateColor = '#9aa0a8', hasProgress = false, progressW = '0%';
      if (a.status === 'active') { stateLine = '▸ ' + a.task + ' · ' + this.fmt(a.elapsed); hasProgress = true; progressW = Math.round(a.progress) + '%'; stateColor = '#cfd3d8'; }
      else if (a.status === 'scheduled') { stateLine = '⏱ next run in ' + this.fmt(a.nextRun); stateColor = '#8aabbd'; }
      else if (a.status === 'idle') { stateLine = '○ idle ' + this.fmtShort(a.idleFor) + ' · awaiting trigger'; stateColor = '#7e858f'; }
      else if (a.status === 'unhealthy') { stateLine = '✕ ' + a.error; stateColor = '#f0857c'; }
      else { stateLine = '‖ paused · ' + a.task; stateColor = '#c7a94e'; }
      const selected = !!sel[a.id], focused = A.focusedId === a.id;
      return {
        id: a.id, name: a.name, type: a.type, model: a.model,
        providerColor: PC[a.provider] || '#7e858f',
        statusColor: m.c, statusLabel: m.l, typeColor: TC[a.type], typeBg: TB[a.type],
        stateLine, stateColor, hasProgress, progressW,
        selected, focused, barOpacity: selected || focused ? '1' : '0.55',
        dotAnim: a.status === 'active' ? 'breathe 1.7s ease-in-out infinite' : (a.status === 'unhealthy' ? 'blink 1s step-end infinite' : 'none'),
        cardBg: selected ? 'rgba(76,208,125,0.055)' : (focused ? '#181b20' : '#15171b'),
        cardBorder: selected ? accent : (focused ? '#3a4048' : '#22262d'),
        checkBg: selected ? accent : 'transparent', checkBorder: selected ? accent : '#3a3e45',
        m1: a.tasksDone + ' done', m2: a.errRate.toFixed(1), m2c: a.errRate > 3 ? '#f25a4e' : (a.errRate > 1.5 ? '#e6b53d' : '#5f656e'), m3: a.latency + 'ms',
        onFocus: () => this.setState({ focusedId: a.id }),
        onToggle: (e) => { e.stopPropagation(); this.setState(s => { const n = { ...s.selected }; if (n[a.id]) delete n[a.id]; else n[a.id] = true; return { selected: n }; }); }
      };
    };
    const visibleAgents = visible.map(enrich);
    const selIds = Object.keys(sel).filter(k => sel[k]);
    const selectedCount = selIds.length;

    const statusFilters = [
      { key: 'active', label: 'Active', color: accent, count: counts.active },
      { key: 'scheduled', label: 'Scheduled', color: '#58b6e6', count: counts.scheduled },
      { key: 'idle', label: 'Idle', color: '#707782', count: counts.idle },
      { key: 'unhealthy', label: 'Unhealthy', color: '#f25a4e', count: counts.unhealthy },
      { key: 'paused', label: 'Paused', color: '#e6b53d', count: counts.paused }
    ].map(r => ({ ...r, rowBg: A.statusFilter === r.key ? 'rgba(255,255,255,0.05)' : 'transparent', dotShadow: '0 0 6px ' + r.color, countColor: r.key === 'unhealthy' && r.count > 0 ? '#f25a4e' : '#9aa0a8', weight: A.statusFilter === r.key ? '700' : '400', onClick: () => this.setState(s => ({ statusFilter: s.statusFilter === r.key ? 'all' : r.key })) }));

    const typeFilters = ['coding', 'research', 'support'].map(k => ({ key: k, label: k, color: TC[k], count: typeCounts[k], chipBg: A.typeFilter === k ? 'rgba(255,255,255,0.06)' : 'transparent', chipBorder: A.typeFilter === k ? TC[k] : '#22262d', onClick: () => this.setState(s => ({ typeFilter: s.typeFilter === k ? 'all' : k })) }));

    const tot = Math.max(1, counts.total);
    const healthSegs = [
      { c: accent, w: (counts.active / tot * 100) + '%' },
      { c: '#58b6e6', w: (counts.scheduled / tot * 100) + '%' },
      { c: '#707782', w: (counts.idle / tot * 100) + '%' },
      { c: '#e6b53d', w: (counts.paused / tot * 100) + '%' },
      { c: '#f25a4e', w: (counts.unhealthy / tot * 100) + '%' }
    ];

    const tasksToday = A.agents.reduce((s, a) => s + a.tasksDone, 0);
    const avgLat = Math.round(A.agents.reduce((s, a) => s + a.latency, 0) / tot);
    const tokMin = (A.agents.reduce((s, a) => s + a.tokens, 0) / 10).toFixed(0);
    const succ = (100 - A.agents.reduce((s, a) => s + a.errRate, 0) / tot).toFixed(1);
    const stats = [
      { label: 'tasks completed', value: tasksToday.toLocaleString() },
      { label: 'avg latency', value: avgLat + 'ms' },
      { label: 'tokens / min', value: tokMin + 'k' },
      { label: 'success rate', value: succ + '%' }
    ];

    const fa = A.agents.find(a => a.id === A.focusedId);
    let focused = null;
    if (fa) {
      const m = SM[fa.status];
      const actDef = [
        { act: 'wake', icon: '▸', label: 'WAKE', color: accent },
        { act: 'pause', icon: '‖', label: 'PAUSE', color: '#e6b53d' },
        { act: 'restart', icon: '↻', label: 'RESTART', color: '#58b6e6' },
        { act: 'stop', icon: '■', label: 'STOP', color: '#9aa0a8' },
        { act: 'kill', icon: '✕', label: 'KILL', color: '#f25a4e' }
      ];
      const handoffTargets = A.agents.filter(x => x.id !== fa.id).map(x => ({ id: x.id, name: x.name, onClick: () => this.doHandoff(x.id) }));
      focused = {
        id: fa.id, name: fa.name, type: fa.type, model: fa.model, region: fa.region, task: fa.task,
        providerLabel: PL[fa.provider] || fa.provider, providerColor: PC[fa.provider] || '#7e858f',
        harnessLine: (SCL[fa.harness.scaffold] || fa.harness.scaffold) + ' · ' + (SBL[fa.harness.sandbox] || fa.harness.sandbox),
        memory: {
          sizeKb: fa.memory.sizeKb, updatedLabel: fa.memory.sizeKb > 0 ? this.fmtAgo(fa.memory.updatedAgo) : '—',
          content: fa.memory.content || '(empty — no memory saved yet)', hasContent: !!fa.memory.content,
          onExport: () => this.exportMemory(fa.id), onImport: () => this.triggerImportMemory(fa.id), onClear: () => this.clearMemory(fa.id), onHandoff: () => this.openHandoff(fa.id)
        },
        handoffOpen: A.handoffFor === fa.id, handoffTargets,
        statusColor: m.c, statusLabel: m.l, typeColor: TC[fa.type],
        hasProgress: fa.status === 'active', progressW: Math.round(fa.progress) + '%',
        dotAnim: fa.status === 'active' ? 'breathe 1.7s ease-in-out infinite' : (fa.status === 'unhealthy' ? 'blink 1s step-end infinite' : 'none'),
        metrics: [
          { k: 'STATUS', v: m.l, c: m.c },
          { k: 'ELAPSED', v: fa.status === 'active' ? this.fmt(fa.elapsed) : fa.status === 'scheduled' ? 'in ' + this.fmt(fa.nextRun) : fa.status === 'idle' ? this.fmtShort(fa.idleFor) : '—', c: '#e6e8ea' },
          { k: 'TASKS DONE', v: fa.tasksDone.toLocaleString(), c: '#e6e8ea' },
          { k: 'ERR RATE', v: fa.errRate.toFixed(1) + '%', c: fa.errRate > 3 ? '#f25a4e' : '#e6e8ea' },
          { k: 'LATENCY', v: fa.latency + 'ms', c: '#e6e8ea' },
          { k: 'CPU', v: fa.cpu + '%', c: fa.cpu > 85 ? '#e6b53d' : '#e6e8ea' },
          { k: 'TOKENS', v: fa.tokens + 'k', c: '#e6e8ea' },
          { k: 'UPTIME', v: fa.uptime + 'h', c: '#e6e8ea' }
        ],
        logRev: [...fa.log].reverse().map(l => ({ t: l.t, m: l.m, c: lvlColor(l.lvl) })),
        claudeMd: fa.claudeMd || '', scheduleSummary: fa.status === 'scheduled' ? (fa.scheduleSummary || 'on schedule') : null,
        toolsList: this.toolCatalog().filter(([k]) => fa.tools && fa.tools[k]).map(([k, label]) => ({ label })),
        toolCount: fa.tools ? Object.values(fa.tools).filter(Boolean).length : 0,
        actions: actDef.map(d => ({ icon: d.icon, label: d.label, color: d.color, onClick: () => this.applyAction([fa.id], d.act) }))
      };
    }

    const tiles = [
      { label: 'ACTIVE NOW', value: counts.active, c: accent },
      { label: 'DONE 24H', value: tasksToday.toLocaleString(), c: '#e6e8ea' },
      { label: 'UNHEALTHY', value: counts.unhealthy, c: counts.unhealthy > 0 ? '#f25a4e' : '#5f656e' }
    ];

    const bulkButtons = [
      { act: 'wake', icon: '▸', label: 'Wake', color: accent },
      { act: 'pause', icon: '‖', label: 'Pause', color: '#e6b53d' },
      { act: 'restart', icon: '↻', label: 'Restart', color: '#58b6e6' },
      { act: 'stop', icon: '■', label: 'Stop', color: '#9aa0a8' }
    ].map(b => ({ ...b, onClick: () => this.applyAction(selIds, b.act) }));

    // ---- spawn draft ----
    const d = A.draft;
    const baseNames = { coding: 'code-agent', research: 'research-agent', support: 'support-agent' };
    const dTypeOpts = ['coding', 'research', 'support'].map(k => ({ label: k, optBg: d.type === k ? '#22262d' : 'transparent', optColor: d.type === k ? TC[k] : '#9aa0a8', onClick: () => this.setProfile(k) }));
    const dModelOpts = ['opus-4.6', 'sonnet-4.6', 'haiku-4.6'].map(k => ({ label: k, optBg: d.model === k ? '#22262d' : 'transparent', optColor: d.model === k ? '#e6e8ea' : '#9aa0a8', onClick: () => this.dset('model', k) }));
    const dTrigOpts = [
      { key: 'continuous', icon: '▸', title: 'Continuous', desc: 'runs now, always on' },
      { key: 'scheduled', icon: '⏱', title: 'Scheduled', desc: 'runs on a timer' },
      { key: 'ondemand', icon: '○', title: 'On-demand', desc: 'sleeps until invoked' }
    ].map(t => ({ ...t, cardBorder: d.trigger === t.key ? accent : '#24272d', cardBg: d.trigger === t.key ? 'rgba(76,208,125,0.06)' : '#13151a', iconColor: d.trigger === t.key ? accent : '#7e858f', onClick: () => this.dset('trigger', t.key) }));
    const schedSummary = this.scheduleSummaryOf(d);
    const schedModeOpts = [['interval', 'Interval'], ['cron', 'Cron']].map(([k, l]) => ({ label: l, optBg: d.schedMode === k ? '#22262d' : 'transparent', optColor: d.schedMode === k ? '#e6e8ea' : '#9aa0a8', onClick: () => this.dset('schedMode', k) }));
    const unitOpts = [['minutes', 'min'], ['hours', 'hr'], ['days', 'day']].map(([k, l]) => ({ label: l, optBg: d.unit === k ? '#22262d' : 'transparent', optColor: d.unit === k ? '#e6e8ea' : '#9aa0a8', onClick: () => this.dset('unit', k) }));
    const cronPresets = [['every 15m', '*/15 * * * *'], ['hourly', '0 * * * *'], ['daily 9am', '0 9 * * *'], ['weekdays 8am', '0 8 * * 1-5']].map(([l, c]) => ({ label: l, chipBorder: (d.cron || '').trim() === c ? '#58b6e6' : '#24272d', chipBg: (d.cron || '').trim() === c ? 'rgba(88,182,230,0.12)' : 'transparent', chipColor: (d.cron || '').trim() === c ? '#8fcdef' : '#9aa0a8', onClick: () => this.dset('cron', c) }));
    const toolGrid = this.toolCatalog().map(([key, label]) => { const on = !!d.tools[key]; return { label, on, boxBg: on ? accent : 'transparent', boxBorder: on ? accent : '#3a3e45', chipBorder: on ? 'rgba(76,208,125,0.4)' : '#22262d', chipBg: on ? 'rgba(76,208,125,0.06)' : '#0c0d0f', textColor: on ? '#e6e8ea' : '#9aa0a8', onClick: () => this.toggleTool(key) }; });
    const toolCount = Object.values(d.tools).filter(Boolean).length;
    const claudeLines = (d.claudeMd || '').split('\n').length;
    const providerOpts = this.providerCatalog().map(p => ({ key: p.key, label: p.label, optBg: d.provider === p.key ? '#22262d' : 'transparent', optColor: d.provider === p.key ? PC[p.key] : '#9aa0a8', onClick: () => this.setProvider(p.key) }));
    const modelOpts = this.modelsFor(d.provider).map(m => ({ label: m, chipBorder: d.model === m ? '#58b6e6' : '#24272d', chipBg: d.model === m ? 'rgba(88,182,230,0.12)' : 'transparent', chipColor: d.model === m ? '#8fcdef' : '#9aa0a8', onClick: () => this.dset('model', m) }));
    const scaffoldOpts = this.scaffoldCatalog().map(([k, label, desc]) => ({ key: k, label, desc, cardBorder: d.scaffold === k ? accent : '#24272d', cardBg: d.scaffold === k ? 'rgba(76,208,125,0.06)' : '#13151a', onClick: () => this.dset('scaffold', k) }));
    const sandboxOpts = this.sandboxCatalog().map(([k, label, desc]) => ({ key: k, label, desc, cardBorder: d.sandbox === k ? '#58b6e6' : '#24272d', cardBg: d.sandbox === k ? 'rgba(88,182,230,0.08)' : '#13151a', onClick: () => this.dset('sandbox', k) }));
    const memSourceOpts = [['fresh', 'Start fresh', 'empty scratchpad'], ['clone', 'Clone from agent', 'copy an existing memory'], ['import', 'Import file', 'upload a memory file']].map(([k, label, desc]) => ({ key: k, label, desc, cardBorder: d.memorySource === k ? accent : '#24272d', cardBg: d.memorySource === k ? 'rgba(76,208,125,0.06)' : '#13151a', onClick: () => this.dset('memorySource', k) }));
    const cloneFromOpts = A.agents.filter(a => a.memory && a.memory.content).slice(0, 60).map(a => ({ id: a.id, label: a.name + ' · ' + a.memory.sizeKb + 'kb', chipBorder: d.memoryCloneFrom === a.id ? '#58b6e6' : '#24272d', chipBg: d.memoryCloneFrom === a.id ? 'rgba(88,182,230,0.12)' : 'transparent', chipColor: d.memoryCloneFrom === a.id ? '#8fcdef' : '#9aa0a8', onClick: () => this.dset('memoryCloneFrom', a.id) }));
    const importedLabel = d.importedMemory ? (Math.max(1, Math.round(d.importedMemory.length / 50)) + 'kb loaded') : 'no file chosen';
    const dRegionOpts = ['us-east-1', 'us-west-2', 'eu-west-1', 'ap-south-1'].map(r => ({ label: r, chipBg: d.region === r ? 'rgba(255,255,255,0.06)' : 'transparent', chipBorder: d.region === r ? '#3a4048' : '#24272d', chipColor: d.region === r ? '#cfd3d8' : '#7e858f', onClick: () => this.dset('region', r) }));
    const pStatus = d.trigger === 'continuous' ? 'active' : d.trigger === 'scheduled' ? 'scheduled' : 'idle';
    const pm = SM[pStatus];
    const pTask = d.task.trim() || this.pickTaskStable(d.type);
    const pState = pStatus === 'active' ? ('▸ ' + pTask + ' · 00:00') : pStatus === 'scheduled' ? ('⏱ ' + schedSummary) : '○ idle · awaiting trigger';
    const previewAgent = {
      name: (d.name.trim() || baseNames[d.type]) + (d.count > 1 ? '-01' : ''),
      type: d.type, model: d.model, region: d.region, typeColor: TC[d.type], typeBg: TB[d.type],
      providerColor: PC[d.provider], harnessLine: SCL[d.scaffold] + ' · ' + SBL[d.sandbox],
      statusColor: pm.c, statusLabel: pm.l, stateLine: pState,
      dotAnim: pStatus === 'active' ? 'breathe 1.7s ease-in-out infinite' : 'none'
    };

    // ---- memory bank (fleet-wide) ----
    const memoryBank = [...A.agents].sort((x, y) => y.memory.sizeKb - x.memory.sizeKb).map(a => ({
      id: a.id, name: a.name, typeColor: TC[a.type], providerLabel: PL[a.provider] || a.provider, providerColor: PC[a.provider] || '#7e858f',
      sizeKb: a.memory.sizeKb, updatedLabel: a.memory.sizeKb > 0 ? this.fmtAgo(a.memory.updatedAgo) : '—',
      preview: a.memory.content ? a.memory.content.split('\n')[0] : '(empty)',
      onExport: () => this.exportMemory(a.id), onClear: () => this.clearMemory(a.id), onHandoff: () => this.openHandoff(a.id),
      handoffOpen: A.handoffFor === a.id, handoffTargets: A.agents.filter(x => x.id !== a.id).map(x => ({ id: x.id, name: x.name, onClick: () => this.doHandoff(x.id) }))
    }));
    const totalMemKb = A.agents.reduce((s, a) => s + a.memory.sizeKb, 0);
    const providerBreakdown = this.providerCatalog().map(p => ({ label: p.label, color: PC[p.key], count: A.agents.filter(a => a.provider === p.key).length })).filter(p => p.count > 0);

    return {
      accent, clock: A.clock,
      liveDot: liveOn ? accent : '#5f656e', liveText: liveOn ? 'LIVE' : 'PAUSED', liveAnim: liveOn ? 'breathe 1.7s ease-in-out infinite' : 'none',
      counts, gridMin: compact ? '198px' : '250px', cardPad: compact ? '11px' : '13px',
      query: A.query, onSearch: e => this.setState({ query: e.target.value }),
      statusFilters, typeFilters, healthSegs, stats,
      allRowBg: A.statusFilter === 'all' ? 'rgba(255,255,255,0.05)' : 'transparent',
      resetStatus: () => this.setState({ statusFilter: 'all', typeFilter: 'all' }),
      visibleAgents, filteredCount: visibleAgents.length,
      filterLabel: A.statusFilter === 'all' ? (A.typeFilter === 'all' ? 'all agents' : A.typeFilter) : SM[A.statusFilter].l.toLowerCase(),
      clearFocus: () => this.setState({ focusedId: null }),
      selectAllVisible: () => this.setState(s => { const n = { ...s.selected }; visibleAgents.forEach(a => n[a.id] = true); return { selected: n }; }),
      clearSelection: () => this.setState({ selected: {} }),
      selectedCount, hasSelection: selectedCount > 0, bulkButtons,
      focused, noFocus: !fa, feed: A.feed, tiles,
      showSpawn: A.showSpawn, openSpawn: () => this.setState({ showSpawn: true }), closeSpawn: () => this.setState({ showSpawn: false }), stop: e => e.stopPropagation(),
      draft: { name: d.name, task: d.task, count: d.count, namePlaceholder: baseNames[d.type], taskPlaceholder: this.pickTaskStable(d.type) },
      onDraftName: e => this.dset('name', e.target.value), onDraftTask: e => this.dset('task', e.target.value),
      countDec: () => this.dset('count', Math.max(1, d.count - 1)), countInc: () => this.dset('count', Math.min(8, d.count + 1)),
      dTypeOpts, dModelOpts, dTrigOpts, dRegionOpts, showInterval: d.trigger === 'scheduled',
      schedModeOpts, unitOpts, cronPresets, schedSummary, isCron: d.schedMode === 'cron', isInterval: d.schedMode === 'interval',
      draftEvery: d.every, draftStartDate: d.startDate, draftStartTime: d.startTime, draftCron: d.cron,
      onEvery: e => this.dset('every', e.target.value.replace(/[^0-9]/g, '') || ''), onStartDate: e => this.dset('startDate', e.target.value), onStartTime: e => this.dset('startTime', e.target.value), onCron: e => this.dset('cron', e.target.value),
      draftClaude: d.claudeMd, onClaude: e => this.dset('claudeMd', e.target.value), claudeLines, toolGrid, toolCount,
      providerOpts, modelOpts, scaffoldOpts, sandboxOpts, memSourceOpts, cloneFromOpts,
      isFresh: d.memorySource === 'fresh', isClone: d.memorySource === 'clone', isImport: d.memorySource === 'import',
      importedLabel, onTriggerImport: () => this.triggerDraftImport(),
      viewMode: A.viewMode || 'fleet', isFleetView: (A.viewMode || 'fleet') === 'fleet', isMemoryView: A.viewMode === 'memory',
      setFleetView: () => this.setState({ viewMode: 'fleet' }), setMemoryView: () => this.setState({ viewMode: 'memory' }),
      fleetTabBg: (A.viewMode || 'fleet') === 'fleet' ? '#22262d' : 'transparent', fleetTabColor: (A.viewMode || 'fleet') === 'fleet' ? '#e6e8ea' : '#7e858f',
      memTabBg: A.viewMode === 'memory' ? '#22262d' : 'transparent', memTabColor: A.viewMode === 'memory' ? '#e6e8ea' : '#7e858f',
      memoryBank, totalMemKb, providerBreakdown,
      previewAgent, spawnLabel: d.count > 1 ? ('SPAWN ' + d.count + ' AGENTS') : 'SPAWN AGENT', doSpawn: () => this.spawnAgents()
    };
  }
}
