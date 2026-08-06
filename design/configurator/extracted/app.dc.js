
function poly(pts){ return 'polygon(' + pts.map(p => p[0]+'% '+p[1]+'%').join(',') + ')'; }
function shrinkPoly(pts, f){
  const cx = pts.reduce((a,p)=>a+p[0],0)/pts.length, cy = pts.reduce((a,p)=>a+p[1],0)/pts.length;
  return pts.map(p => [cx + (p[0]-cx)*f, cy + (p[1]-cy)*f]);
}
const TIER = { L:0, E:0, H:1, D:2, F:3, V:4 };
// Returns {fill, seam, seamPx} for one facet under a given art style
function facetPaint(f, palette){
  return { fill: palette[f.c], seam:'#000', seamPx:2 };
}
const ANTENNA_FACETS = {
  openai:    [{p:[[48,4],[52,4],[52,16],[48,16]],c:'D'},{p:[[50,0],[56,5],[50,10],[44,5]],c:'E'}],
  anthropic: [{p:[[39,0],[44,2],[48,14],[44,14]],c:'D'},{p:[[61,0],[56,2],[52,14],[56,14]],c:'D'},{p:[[47,10],[53,10],[53,16],[47,16]],c:'L'}],
  google:    [{p:[[36,5],[64,5],[57,14],[43,14]],c:'D'},{p:[[40,0],[60,0],[64,5],[36,5]],c:'L'}],
  meta:      [{p:[[46,5],[54,5],[54,16],[46,16]],c:'D'},{p:[[50,0],[57,6],[50,12],[43,6]],c:'E'},{p:[[43,6],[50,0],[50,12]],c:'L'}],
  mistral:   [{p:[[40,3],[47,0],[52,8],[45,11]],c:'D'},{p:[[52,5],[59,8],[54,16],[47,13]],c:'L'}],
  local:     [{p:[[47,6],[53,6],[53,16],[47,16]],c:'D'},{p:[[42,1],[58,1],[58,7],[42,7]],c:'F'},{p:[[42,1],[58,1],[50,4]],c:'L'}],
};
const BODY_FACETS = {
  // HAULER — boxy work bot on treads, binocular lens head
  claude_code: [
    {p:[[4,72],[28,68],[30,95],[2,98]],c:'F'},
    {p:[[4,72],[28,68],[28,75],[4,79]],c:'D'},
    {p:[[96,72],[72,68],[70,95],[98,98]],c:'D'},
    {p:[[96,72],[72,68],[72,75],[96,79]],c:'F'},
    {p:[[14,50],[28,47],[28,62],[14,65]],c:'D'},
    {p:[[86,50],[72,47],[72,62],[86,65]],c:'F'},
    {p:[[28,44],[50,40],[50,89],[28,86]],c:'H'},
    {p:[[50,40],[72,44],[72,86],[50,89]],c:'D'},
    {p:[[28,44],[50,40],[72,44],[50,49]],c:'L'},
    {p:[[36,56],[64,56],[62,80],[38,80]],c:'V'},
    {p:[[46,32],[54,32],[54,44],[46,44]],c:'D'},
    {p:[[24,18],[76,18],[73,35],[27,35]],c:'H'},
    {p:[[24,18],[76,18],[70,23],[30,23]],c:'L'},
    {p:[[26,13],[47,11],[48,33],[28,35]],c:'D'},
    {p:[[30,16],[44,15],[45,30],[31,31]],c:'V'},
    {p:[[33,19],[41,18],[42,27],[34,28]],c:'E',blink:true},
    {p:[[74,13],[53,11],[52,33],[72,35]],c:'H'},
    {p:[[70,16],[56,15],[55,30],[69,31]],c:'V'},
    {p:[[67,19],[59,18],[58,27],[66,28]],c:'E',blink:true},
  ],
  // SCOUT — big-domed helper, twin lens eyes, wide feet
  open_code: [
    {p:[[14,30],[21,29],[21,38],[14,39]],c:'D'},
    {p:[[86,30],[79,29],[79,38],[86,39]],c:'F'},
    {p:[[26,58],[35,57],[34,68],[25,69]],c:'D'},
    {p:[[22,67],[32,66],[31,78],[21,79]],c:'F'},
    {p:[[74,58],[65,57],[66,68],[75,69]],c:'F'},
    {p:[[78,67],[68,66],[69,78],[79,79]],c:'D'},
    {p:[[28,87],[48,85],[50,96],[26,97]],c:'F'},
    {p:[[72,87],[52,85],[50,96],[74,97]],c:'D'},
    {p:[[39,76],[47,76],[45,89],[37,89]],c:'D'},
    {p:[[53,76],[61,76],[63,89],[55,89]],c:'H'},
    {p:[[36,57],[50,55],[50,79],[34,76]],c:'H'},
    {p:[[50,55],[64,57],[66,76],[50,79]],c:'D'},
    {p:[[36,57],[50,55],[64,57],[50,61]],c:'L'},
    {p:[[42,61],[58,61],[57,74],[43,74]],c:'V'},
    {p:[[30,10],[50,7],[50,55],[27,46],[20,28]],c:'L'},
    {p:[[50,7],[70,10],[80,28],[73,46],[50,55]],c:'H'},
    {p:[[32,11],[68,11],[72,20],[28,20]],c:'V'},
    {p:[[30,47],[70,47],[66,56],[34,56]],c:'D'},
    {p:[[26,24],[46,21],[48,41],[28,43]],c:'V'},
    {p:[[29,26],[44,24],[45,38],[30,40]],c:'E',blink:true},
    {p:[[74,24],[54,21],[52,41],[72,43]],c:'V'},
    {p:[[71,26],[56,24],[55,38],[70,40]],c:'E',blink:true},
  ],
  // COURIER — slim winged messenger
  hermes: [
    {p:[[26,36],[74,36],[70,60],[30,60]],c:'F'},
    {p:[[8,38],[28,33],[24,57],[6,59]],c:'D'},
    {p:[[92,38],[72,33],[76,57],[94,59]],c:'F'},
    {p:[[34,90],[50,90],[50,98],[32,98]],c:'F'},
    {p:[[50,90],[66,90],[68,98],[50,98]],c:'D'},
    {p:[[42,66],[49,66],[48,81],[40,81]],c:'H'},
    {p:[[40,81],[48,81],[47,92],[38,92]],c:'D'},
    {p:[[51,66],[58,66],[60,81],[52,81]],c:'D'},
    {p:[[52,81],[60,81],[62,92],[53,92]],c:'F'},
    {p:[[30,46],[38,45],[36,65],[28,64]],c:'D'},
    {p:[[70,46],[62,45],[64,65],[72,64]],c:'F'},
    {p:[[30,35],[41,33],[41,47],[30,49]],c:'D'},
    {p:[[70,35],[59,33],[59,47],[70,49]],c:'F'},
    {p:[[38,33],[50,30],[50,67],[36,63]],c:'H'},
    {p:[[50,30],[62,33],[64,63],[50,67]],c:'D'},
    {p:[[38,33],[50,30],[50,40],[37,43]],c:'L'},
    {p:[[42,39],[58,39],[57,55],[43,55]],c:'V'},
    {p:[[28,13],[34,12],[34,22],[28,23]],c:'D'},
    {p:[[72,13],[66,12],[66,22],[72,23]],c:'F'},
    {p:[[34,8],[50,4],[50,31],[32,26]],c:'L'},
    {p:[[50,4],[66,8],[68,26],[50,31]],c:'H'},
    {p:[[36,11],[64,11],[62,25],[38,25]],c:'V'},
    {p:[[40,14],[47,14],[46,22],[41,22]],c:'E',blink:true},
    {p:[[53,14],[60,14],[59,22],[54,22]],c:'E',blink:true},
  ],
};
const CORE_ANCHORS = {
  claude_code: { x: 50, y: 68, size: 18 },
  open_code:   { x: 50, y: 67, size: 12 },
  hermes:      { x: 50, y: 47, size: 13 },
};
const GEM_SHAPES = {
  ring:     [[30,2],[70,2],[98,50],[70,98],[30,98],[2,50]],
  circle:   [[30,0],[70,0],[100,30],[100,70],[70,100],[30,100],[0,70],[0,30]],
  hexagon:  [[25,4],[75,4],[100,50],[75,96],[25,96],[0,50]],
  square:   [[6,18],[50,2],[94,18],[94,82],[50,98],[6,82]],
  triangle: [[50,0],[97,90],[3,90]],
};
function buildGem(shape, color, size){
  const pts = GEM_SHAPES[shape] || GEM_SHAPES.circle;
  const clip = poly(pts);
  const inner = [React.createElement('div', { key:'g', style:{ position:'absolute', inset:0, clipPath:clip, overflow:'hidden' } }, [
    React.createElement('div', { key:'base', style:{ position:'absolute', inset:0, background:color } }),
    React.createElement('div', { key:'lit', style:{ position:'absolute', inset:0, clipPath:'polygon(0 0,100% 0,0 100%)', background:'rgba(255,255,255,0.5)' } }),
    React.createElement('div', { key:'shade', style:{ position:'absolute', inset:0, clipPath:'polygon(100% 18%,100% 100%,18% 100%)', background:'rgba(0,0,0,0.35)' } }),
  ])];
  return React.createElement('div', {
    style:{ position:'relative', width:size+'px', height:size+'px', color:color, animation:'pxGlow 2.2s ease-in-out infinite' }
  }, inner);
}
function buildRobot(palette, providerId, harnessId, memory, size, animate){
  const facets = ANTENNA_FACETS[providerId].concat(BODY_FACETS[harnessId]);
  const children = [];
  facets.forEach((f, i) => {
    const paint = facetPaint(f, palette);
    const inset = Math.max(0.04, (paint.seamPx * 1.7) / size);
    children.push(React.createElement('div', { key:'s'+i, style:{ position:'absolute', inset:0, clipPath:poly(f.p), background:paint.seam } }));
    const s = { position:'absolute', inset:0, clipPath:poly(shrinkPoly(f.p, 1 - inset)), background:paint.fill };
    if (f.o) s.opacity = f.o;
    if (f.blink) s.animation = 'pxBlink 3.4s ease-in-out infinite';
    children.push(React.createElement('div', { key:'f'+i, style:s }));
  });
  if (memory) {
    const a = CORE_ANCHORS[harnessId];
    const gemPx = size * a.size / 100;
    children.push(React.createElement('div', {
      key:'core',
      style:{ position:'absolute', left:(a.x*size/100 - gemPx/2)+'px', top:(a.y*size/100 - gemPx/2)+'px' },
    }, buildGem(memory.shape, memory.color, gemPx)));
  }
  const wrap = { position:'relative', width:size+'px', height:size+'px', flexShrink:0 };
  if (animate) wrap.animation = 'pxBob 3.4s ease-in-out infinite';
  return React.createElement('div', { style: wrap }, children);
}
function livery(accent, light, dark, shade){
  return { L: light, H: accent, D: dark, V: '#101010', E: light, F: shade };
}
const NEUTRAL_PALETTE = livery('#9a9a95', '#ebebe7', '#3f3f3c', '#68685f');
const PROVIDERS = [
  { id:'openai', abbr:'OAI', name:'OpenAI', model:'GPT-5', accent:'#2fd8a4', palette: livery('#2fd8a4', '#9dffe0', '#12604a', '#1d9d76') },
  { id:'anthropic', abbr:'ANT', name:'Anthropic', model:'CLAUDE-4.5', accent:'#f5b301', palette: livery('#f5b301', '#ffe08a', '#6b4d05', '#b8850a') },
  { id:'google', abbr:'GGL', name:'Google', model:'GEMINI-2.5', accent:'#4c8df6', palette: livery('#4c8df6', '#bcd6ff', '#20407c', '#3567b8') },
  { id:'meta', abbr:'MTA', name:'Meta', model:'LLAMA-4', accent:'#9b7cf6', palette: livery('#9b7cf6', '#dccfff', '#3d2c75', '#6a51b5') },
  { id:'mistral', abbr:'MST', name:'Mistral', model:'MISTRAL-LG', accent:'#ff6a1a', palette: livery('#ff6a1a', '#ffc39b', '#7d3609', '#c25010') },
  { id:'local', abbr:'LOC', name:'Local / OSS', model:'LLAMA.CPP', accent:'#c9c9c4', palette: livery('#c9c9c4', '#f4f4f2', '#4f4f4a', '#8c8c86') },
];
const MEMORIES = [
  { id:'stateless', name:'No memory', code:'M-00', desc:'Stateless — no persistence between runs', shape:'ring', color:'#8a8a86' },
  { id:'session', name:'Session buffer', code:'M-01', desc:'Short-term recall within a session', shape:'circle', color:'#4cc9f0' },
  { id:'vector', name:'Vector store', code:'M-02', desc:'Long-term semantic recall via embeddings', shape:'hexagon', color:'#2fd8a4' },
  { id:'episodic', name:'Episodic', code:'M-03', desc:'Discrete past events stored as records', shape:'square', color:'#ff5c8a' },
  { id:'graph', name:'Knowledge graph', code:'M-04', desc:'Structured relationships between entities', shape:'triangle', color:'#f5b301' },
];
const HARNESSES = [
  { id:'claude_code', name:'Claude Code', code:'H-01', frame:'HAULER', desc:'Terminal-driven coding loop, file & shell access' },
  { id:'open_code', name:'Open Code', code:'H-02', frame:'SCOUT', desc:'Open-source harness with a plugin tool graph' },
  { id:'hermes', name:'Hermes Agent', code:'H-03', frame:'COURIER', desc:'Autonomous multi-step planner & delegator' },
];
const TOOLS = ['web_search','code_exec','file_read','browser','database_query','calculator','shell','email_send'];
const APP_VERSION = 'v2.14.0';
const STATUS = {
  Deployed:{ code:'ONLINE', color:'#2fd8a4' },
  Draft:{ code:'STAGED', color:'#f5b301' },
  Offline:{ code:'OFFLINE', color:'#ff3b30' },
};
function seedAgents(){
  return [
    { id:'a1', unit:1, name:'Support Triage', description:'Routes and answers inbound support tickets.', providerId:'openai', memoryId:'vector', harnessId:'claude_code', temperature:0.3, systemPrompt:'You are a support triage agent. Classify and resolve tickets.', tools:['web_search','file_read'], status:'Deployed' },
    { id:'a2', unit:2, name:'Code Reviewer', description:'Reviews pull requests for style and correctness.', providerId:'anthropic', memoryId:'episodic', harnessId:'open_code', temperature:0.2, systemPrompt:'You are a meticulous code reviewer.', tools:['code_exec','shell'], status:'Deployed' },
    { id:'a3', unit:3, name:'Research Scout', description:'Explores a topic and compiles structured findings.', providerId:'google', memoryId:'graph', harnessId:'hermes', temperature:0.6, systemPrompt:'You are a research agent that builds a knowledge graph as you go.', tools:['web_search','browser'], status:'Draft' },
    { id:'a4', unit:4, name:'Ops Watchdog', description:'Monitors infra and files incident reports.', providerId:'local', memoryId:'session', harnessId:'claude_code', temperature:0.1, systemPrompt:'You are an on-call ops watchdog.', tools:['shell','database_query'], status:'Offline' },
    { id:'a5', unit:5, name:'Sandbox Experiment', description:'Scratch agent for trying new prompts.', providerId:'mistral', memoryId:'stateless', harnessId:'hermes', temperature:0.9, systemPrompt:'', tools:[], status:'Draft' },
    { id:'a6', unit:6, name:'Doc Summarizer', description:'Summarizes long documents into briefs.', providerId:'meta', memoryId:'session', harnessId:'open_code', temperature:0.4, systemPrompt:'You are a document summarization agent.', tools:['file_read'], status:'Deployed' },
  ];
}
class Component extends DCLogic {
  state = { agents: seedAgents(), selectedId: 'a1', advancedOpen: null };

  patchSelected(patch){
    this.setState(s => ({ agents: s.agents.map(a => a.id === s.selectedId ? { ...a, ...patch } : a) }));
  }

  renderVals(){
    const { agents, selectedId } = this.state;
    const providerMap = {}; PROVIDERS.forEach(p => providerMap[p.id] = p);
    const memoryMap = {}; MEMORIES.forEach(m => memoryMap[m.id] = m);
    const harnessMap = {}; HARNESSES.forEach(h => harnessMap[h.id] = h);

    const sel = agents.find(a => a.id === selectedId) || agents[0];
    const selProvider = providerMap[sel.providerId];
    const selMemory = memoryMap[sel.memoryId];
    const selHarness = harnessMap[sel.harnessId];

    const compact = !!this.props.compactSidebar;
    const sidebarWidth = compact ? 246 : 296;
    const cardPad = compact ? 8 : 11;
    const bigSize = (this.props.previewPixelScale ?? 14) * 16;

    const toolMask = (a) => TOOLS.reduce((m, t, i) => m | ((a.tools||[]).includes(t) ? (1 << i) : 0), 0)
      .toString(16).toUpperCase().padStart(2,'0');
    const serialOf = (a) => String(a.unit).padStart(3,'0') + '-' + harnessMap[a.harnessId].code.replace('-','')
      + '-' + providerMap[a.providerId].abbr + '-' + memoryMap[a.memoryId].code.replace('-','');
    const fullKeyOf = (a) => serialOf(a) + '.T' + String(Math.round(Number(a.temperature)*100)).padStart(3,'0')
      + '.' + toolMask(a);

    const agentsWithThumb = agents.map(a => ({
      ...a,
      serial: serialOf(a),
      thumb: buildRobot(providerMap[a.providerId].palette, a.providerId, a.harnessId, memoryMap[a.memoryId], 48, false),
      statusColor: STATUS[a.status].color,
      statusCode: STATUS[a.status].code,
      rowBg: a.id === selectedId ? '#141414' : 'transparent',
      rowMark: a.id === selectedId ? 'var(--amber)' : 'transparent',
      onSelect: () => this.setState({ selectedId: a.id }),
      onDelete: (e) => { e.stopPropagation(); this.setState(s => {
        const rest = s.agents.filter(x => x.id !== a.id);
        return { agents: rest, selectedId: s.selectedId === a.id ? (rest[0] ? rest[0].id : null) : s.selectedId };
      }); },
    }));

    const providerCards = PROVIDERS.map((p, i) => ({
      ...p,
      idx: String(i+1).padStart(2,'0'),
      thumb: buildRobot(p.palette, p.id, 'claude_code', null, 44, false),
      borderColor: p.id === sel.providerId ? p.accent : 'var(--line)',
      onSelect: () => this.patchSelected({ providerId: p.id }),
    }));
    const memoryCards = MEMORIES.map(m => ({
      ...m, gem: buildGem(m.shape, m.color, 22),
      borderColor: m.id === sel.memoryId ? m.color : 'var(--line)',
      onSelect: () => this.patchSelected({ memoryId: m.id }),
    }));
    const harnessCards = HARNESSES.map(h => ({
      ...h, thumb: buildRobot(NEUTRAL_PALETTE, 'openai', h.id, selMemory, 56, false),
      borderColor: h.id === sel.harnessId ? 'var(--amber)' : 'var(--line)',
      onSelect: () => this.patchSelected({ harnessId: h.id }),
    }));
    const toolChips = TOOLS.map(t => {
      const active = (sel.tools || []).includes(t);
      return {
        id: t, label: (active ? '■ ' : '□ ') + t.toUpperCase(),
        bg: active ? 'rgba(245,179,1,0.12)' : 'transparent',
        color: active ? '#f5b301' : 'var(--muted)',
        border: active ? '#f5b301' : 'var(--line)',
        onToggle: () => this.setState(s => ({ agents: s.agents.map(a => {
          if (a.id !== s.selectedId) return a;
          const has = (a.tools || []).includes(t);
          return { ...a, tools: has ? a.tools.filter(x => x !== t) : [...(a.tools || []), t] };
        }) })),
      };
    });

    const advancedOpen = this.state.advancedOpen ?? (this.props.showAdvancedByDefault ?? true);
    const deployed = agents.filter(a => a.status === 'Deployed').length;

    return {
      sidebarWidth, cardPad,
      agentCountLabel: String(deployed).padStart(2,'0') + '/' + String(agents.length).padStart(2,'0') + ' LIVE',
      appVersion: APP_VERSION,
      dialCells: Array.from({length:10}, (_, i) => ({
        i,
        bg: i === Math.round(Number(sel.temperature) * 9) ? 'var(--amber)' : 'transparent',
        edge: i === Math.round(Number(sel.temperature) * 9) ? 'var(--amber)' : 'var(--muted)',
      })),
      chevrons: [0.25,0.45,0.65,0.85,1].map((op,i) => ({ i, op })),
      tickCells: TOOLS.map((t, i) => ({ i, bg: (sel.tools||[]).includes(t) ? 'var(--text)' : 'transparent' })),
      checksum: fullKeyOf(sel).toUpperCase(),
      rosterCells: agents.map(a => ({ id: a.id, color: STATUS[a.status].color, onSelect: () => this.setState({ selectedId: a.id }),
        cellBorder: a.id === selectedId ? '#f4f4f2' : 'transparent' })),
      agentsWithThumb, providerCards, memoryCards, harnessCards, toolChips,
      sel: {
        ...sel,
        serial: serialOf(sel),
        statusColor: STATUS[sel.status].color,
        statusCode: STATUS[sel.status].code,
        tempLabel: Number(sel.temperature).toFixed(2),
        modelString: selProvider.model,
      },
      specRows: [
        { n:'02', k:'HARNESS CHASSIS', v: selHarness.code + ' ' + selHarness.name.toUpperCase() },
        { n:'03', k:'MEMORY SUBSTRATE', v: selMemory.code + ' ' + selMemory.name.toUpperCase() },
        { n:'04', k:'MODEL PROVIDER', v: selProvider.name.toUpperCase() + ' / ' + selProvider.model },
        { n:'05', k:'TEMPERATURE', v: Number(sel.temperature).toFixed(2) },
        { n:'05', k:'TOOL GRANTS', v: String((sel.tools||[]).length).padStart(2,'0') + '/' + String(TOOLS.length).padStart(2,'0') },
      ],
      bigSprite: buildRobot(selProvider.palette, selProvider.id, selHarness.id, selMemory, bigSize, true),
      advancedOpen,
      advancedArrow: advancedOpen ? '[ − ]' : '[ + ]',
      toggleAdvanced: () => this.setState(s => ({ advancedOpen: !(s.advancedOpen ?? (this.props.showAdvancedByDefault ?? true)) })),
      showTools: this.props.enableToolsSection ?? true,
      onNameChange: (e) => this.patchSelected({ name: e.target.value }),
      onDescChange: (e) => this.patchSelected({ description: e.target.value }),
      onTempChange: (e) => this.patchSelected({ temperature: parseFloat(e.target.value) }),
      onPromptChange: (e) => this.patchSelected({ systemPrompt: e.target.value }),
      onDeploy: () => this.patchSelected({ status: 'Deployed' }),
      addAgent: () => { const id = 'agent-' + Date.now(); this.setState(s => ({
        agents: [...s.agents, { id, unit: s.agents.length + 1, name: 'New Unit', description: '', providerId: 'anthropic', memoryId: 'stateless', harnessId: 'claude_code', temperature: 0.5, systemPrompt: '', tools: [], status: 'Draft' }],
        selectedId: id,
      })); },
    };
  }
}
