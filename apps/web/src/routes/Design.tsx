// The design-system gallery (spec wu-14). Every primitive, every status,
// every livery and every chassis on one page — the surface where drift is
// visible before it reaches a product screen.

import { useState } from 'react';
import {
  AGENT_STATUS_KEYS,
  MEMORY_TYPES,
  MEMORY_TYPE_KEYS,
  NEUTRAL_LIVERY,
  PROVIDERS,
  PROVIDER_LIVERIES,
  SCAFFOLDS,
  SCAFFOLD_CHASSIS,
  SCAFFOLD_KEYS,
  TOOLS,
  type ProviderKey,
  type ScaffoldKey,
} from '@nauarch/shared';
import {
  ActionButton,
  Barcode,
  ChevronLadder,
  CHASSIS_CARD_PROVIDER,
  CornerFrame,
  DialCells,
  FieldLabel,
  Gem,
  Panel,
  PortraitCard,
  RosterRow,
  RowCard,
  SectionHeader,
  Slider,
  SpecRow,
  Sprite,
  StatusPill,
  TextArea,
  TextInput,
  TickCells,
  ToolChip,
  tokens,
  type as t,
} from '@nauarch/ui';

function Section({
  index,
  label,
  hint,
  children,
}: {
  index: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section style={{ marginBottom: 34 }}>
      <SectionHeader index={index} label={label} hint={hint} />
      <div style={{ marginTop: 12 }}>{children}</div>
    </section>
  );
}

const grid = (min: number): React.CSSProperties => ({
  display: 'grid',
  gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`,
  gap: 8,
});

export function Design() {
  const [provider, setProvider] = useState<ProviderKey>('anthropic');
  const [scaffold, setScaffold] = useState<ScaffoldKey>('claude-code');
  const [memoryIdx, setMemoryIdx] = useState(2);
  const [temperature, setTemperature] = useState(0.5);
  const [grants, setGrants] = useState<Record<string, boolean>>({ bash: true, git: true });
  const memoryType = MEMORY_TYPE_KEYS[memoryIdx]!;

  return (
    <div style={{ padding: '26px 28px 80px', maxWidth: 1500, margin: '0 auto', width: '100%' }}>
      <div style={{ ...t.mono(9.5, 400, 0.22), color: tokens.muted, marginBottom: 4 }}>
        CONTROL PLANE / DESIGN SYSTEM
      </div>
      <h1 style={{ ...t.display(26, 700, 0.01), marginBottom: 24 }}>DESIGN SYSTEM</h1>

      <Section index="01" label="TOKENS" hint="THE ONLY COLORS IN THE PRODUCT">
        <div style={grid(150)}>
          {Object.entries(tokens).map(([name, value]) => (
            <Panel key={name} padding={12}>
              <div style={{ height: 34, background: value, border: `1px solid ${tokens.line}` }} />
              <div style={{ ...t.mono(10, 700, 0.1), marginTop: 8 }}>{name}</div>
              <div style={{ ...t.mono(9.5, 400, 0.06), color: tokens.muted }}>{value}</div>
            </Panel>
          ))}
        </div>
      </Section>

      <Section index="02" label="TYPOGRAPHY" hint="CHAKRA PETCH + JETBRAINS MONO">
        <Panel padding={18}>
          <div style={{ ...t.display(26, 700, 0.01) }}>DISPLAY 26/700 — UNIT NAME</div>
          <div style={{ ...t.display(17, 700, 0.03), marginTop: 6 }}>DISPLAY 17/700 — CARD TITLE</div>
          <div style={{ ...t.display(12.5, 600), marginTop: 6 }}>DISPLAY 12.5/600 — CARD LABEL</div>
          <div style={{ ...t.mono(11, 700, 0.2), marginTop: 12 }}>MONO 11/700 .2em — SECTION LABEL</div>
          <div style={{ ...t.mono(10, 400, 0.1), color: tokens.muted, marginTop: 6 }}>
            MONO 10/400 .1em MUTED — SECONDARY LABEL (≥9px ONLY, NEVER BODY TEXT)
          </div>
          <div style={{ ...t.mono(12, 400, 0), marginTop: 6 }}>
            mono 12/400 — log lines, values, 0123456789
          </div>
        </Panel>
      </Section>

      <Section index="03" label="STATUS" hint="FIVE STATES · AMBER IS NEVER A STATUS">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {AGENT_STATUS_KEYS.map((s) => (
            <StatusPill key={s} status={s} />
          ))}
        </div>
      </Section>

      <Section index="04" label="LIVERIES" hint={`${PROVIDERS.length} PROVIDERS`}>
        <div style={grid(150)}>
          {PROVIDERS.map((p, i) => (
            <PortraitCard
              key={p.key}
              code={String(i + 1).padStart(2, '0')}
              title={p.label}
              subtitle={PROVIDER_LIVERIES[p.key].abbr}
              selected={p.key === provider}
              accent={p.color}
              onSelect={() => setProvider(p.key)}
              art={<Sprite provider={p.key} scaffold={scaffold} size={46} />}
            />
          ))}
        </div>
      </Section>

      <Section index="05" label="CHASSIS" hint="NEUTRAL LIVERY · 4 SCAFFOLDS, 3 SILHOUETTES">
        <div style={grid(180)}>
          {SCAFFOLDS.map((s) => (
            <PortraitCard
              key={s.key}
              code={SCAFFOLD_CHASSIS[s.key].code}
              title={SCAFFOLD_CHASSIS[s.key].chassis}
              subtitle={s.label}
              description={s.description}
              selected={s.key === scaffold}
              onSelect={() => setScaffold(s.key)}
              art={
                <Sprite
                  provider={CHASSIS_CARD_PROVIDER}
                  scaffold={s.key}
                  memoryType={memoryType}
                  size={56}
                  palette={NEUTRAL_LIVERY}
                />
              }
            />
          ))}
        </div>
      </Section>

      <Section index="06" label="MEMORY SUBSTRATE" hint="CORE GEMS">
        <div style={grid(240)}>
          {MEMORY_TYPE_KEYS.map((key, i) => {
            const m = MEMORY_TYPES[key];
            return (
              <RowCard
                key={key}
                title={m.label}
                description={m.description}
                selected={i === memoryIdx}
                accent={m.gemColor}
                onSelect={() => setMemoryIdx(i)}
                art={<Gem shape={m.gemShape} color={m.gemColor} size={22} />}
              />
            );
          })}
        </div>
      </Section>

      <Section index="07" label="EVERY COMBINATION" hint="5 STATUSES × 6 LIVERIES × 4 SCAFFOLDS">
        <Panel padding={16}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {SCAFFOLD_KEYS.flatMap((sc) =>
              PROVIDERS.map((p) => (
                <div key={`${sc}-${p.key}`} style={{ textAlign: 'center' }}>
                  <Sprite provider={p.key} scaffold={sc} memoryType={memoryType} size={44} />
                  <div style={{ ...t.mono(8.5, 400, 0.06), color: tokens.muted, marginTop: 4 }}>
                    {SCAFFOLD_CHASSIS[sc].code}·{PROVIDER_LIVERIES[p.key].abbr}
                  </div>
                </div>
              )),
            )}
          </div>
          <div style={{ ...t.mono(9.5, 400, 0.1), color: tokens.muted, marginTop: 14 }}>
            {SCAFFOLD_KEYS.length * PROVIDERS.length} SPRITES ABOVE — THE FLEET-GRID PERF BUDGET
          </div>
        </Panel>
      </Section>

      <Section index="08" label="ROSTER ROWS" hint="SELECTED + DEFAULT">
        <Panel padding={0} chamfered={false}>
          {AGENT_STATUS_KEYS.map((status, i) => (
            <RosterRow
              key={status}
              name={`unit-${String(i + 1).padStart(2, '0')}`}
              serial={`104${i}-H01-ANT-M02`}
              status={status}
              selected={i === 0}
              art={<Sprite provider={provider} scaffold={scaffold} memoryType={memoryType} size={48} />}
              onSelect={() => undefined}
              onDelete={() => undefined}
            />
          ))}
        </Panel>
      </Section>

      <Section index="09" label="CONTROLS">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
          <Panel padding={16}>
            <FieldLabel>TOOL GRANTS</FieldLabel>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {TOOLS.map((tool) => (
                <ToolChip
                  key={tool.key}
                  label={tool.label}
                  active={!!grants[tool.key]}
                  onToggle={() => setGrants((g) => ({ ...g, [tool.key]: !g[tool.key] }))}
                />
              ))}
            </div>
          </Panel>
          <Panel padding={16}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <FieldLabel>TEMPERATURE</FieldLabel>
              <span style={{ ...t.mono(13, 700, 0), color: tokens.amber }}>
                {temperature.toFixed(2)}
              </span>
            </div>
            <Slider
              min={0}
              max={1}
              step={0.05}
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
            />
            <div style={{ marginTop: 14 }}>
              <FieldLabel>INPUTS</FieldLabel>
              <TextInput defaultValue="code-reviewer-01" />
              <div style={{ height: 8 }} />
              <TextArea rows={3} placeholder="OPERATIONAL SUMMARY…" />
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <ActionButton>DEPLOY ▸</ActionButton>
              <ActionButton variant="ghost">CANCEL</ActionButton>
              <ActionButton disabled>DISABLED</ActionButton>
            </div>
          </Panel>
        </div>
      </Section>

      <Section index="10" label="RENDER FRAME + INSTRUMENTS">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
          <div>
            <Panel padding={14} chamfered={false}>
              <CornerFrame>
                <Sprite
                  provider={provider}
                  scaffold={scaffold}
                  memoryType={memoryType}
                  size={224}
                  animate
                />
              </CornerFrame>
            </Panel>
            <Panel padding={14} chamfered={false} style={{ borderTop: 'none' }}>
              <div style={{ ...t.display(17, 700, 0.03) }}>PREVIEW UNIT</div>
              <div style={{ ...t.mono(10, 400, 0.1), color: tokens.amber, marginTop: 3 }}>
                {PROVIDERS.find((p) => p.key === provider)?.models[0]}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 12 }}>
                <SpecRow index="02" label="HARNESS CHASSIS" value={SCAFFOLD_CHASSIS[scaffold].chassis} />
                <SpecRow index="03" label="MEMORY SUBSTRATE" value={MEMORY_TYPES[memoryType].label.toUpperCase()} />
                <SpecRow index="04" label="MODEL PROVIDER" value={provider.toUpperCase()} />
                <SpecRow index="05" label="TEMPERATURE" value={temperature.toFixed(2)} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16 }}>
                <ChevronLadder />
                <span style={{ ...t.mono(8.5, 400, 0.12), color: tokens.muted }}>
                  INSTRUMENT STRIP
                </span>
              </div>
              <div style={{ marginTop: 11 }}>
                <TickCells filled={TOOLS.map((tool) => !!grants[tool.key])} />
              </div>
              <div style={{ marginTop: 11 }}>
                <DialCells value={temperature} />
              </div>
            </Panel>
          </div>
          <Panel padding={16}>
            <FieldLabel>BARCODE</FieldLabel>
            <Barcode />
            <div style={{ ...t.mono(9, 400, 0.2), color: tokens.muted, marginTop: 6 }}>
              CONTROL PLANE
            </div>
          </Panel>
        </div>
      </Section>
    </div>
  );
}
