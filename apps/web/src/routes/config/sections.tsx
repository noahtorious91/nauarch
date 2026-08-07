// The configurator's six sections (spec wu-15), assembled from design-system
// primitives only. Each takes the draft and a dispatch — none of them knows
// whether it is editing a client-side draft or a live agent.

import {
  MEMORY_TYPES,
  MEMORY_TYPE_KEYS,
  NEUTRAL_LIVERY,
  PROFILE_KEYS,
  PROVIDERS,
  REGIONS,
  SANDBOXES,
  SCAFFOLDS,
  SCAFFOLD_CHASSIS,
  TOOLS,
  modelsFor,
  type Agent,
  type MemorySource,
  type Trigger,
} from '@nauarch/shared';
import {
  CHASSIS_CARD_PROVIDER,
  ChoiceChip,
  ChoiceRow,
  FieldLabel,
  Gem,
  PROVIDER_CARD_SCAFFOLD,
  PortraitCard,
  RowCard,
  SectionHeader,
  Slider,
  Sprite,
  TextArea,
  TextInput,
  ToolChip,
  tokens,
  type as t,
} from '@nauarch/ui';
import type { ConfigDraft, DraftAction } from './draft.js';

export interface SectionProps {
  draft: ConfigDraft;
  dispatch: (action: DraftAction) => void;
}

const grid = (min: number): React.CSSProperties => ({
  display: 'grid',
  gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`,
  gap: 8,
  marginTop: 10,
});

const TRIGGER_LABELS: Record<Trigger, string> = {
  ondemand: 'on-demand',
  scheduled: 'scheduled',
  continuous: 'continuous',
};

// ---------------------------------------------------------------------------

/** 01 · DESIGNATION BRIEF — the agent's task. */
export function BriefSection({ draft, dispatch }: SectionProps) {
  return (
    <section>
      <SectionHeader index="01" label="DESIGNATION BRIEF" />
      <TextArea
        rows={2}
        aria-label="designation brief"
        placeholder="OPERATIONAL SUMMARY…"
        value={draft.task}
        onChange={(e) => dispatch({ type: 'set', patch: { task: e.target.value } })}
      />
    </section>
  );
}

/** 02 · HARNESS CHASSIS — scaffold, drawn in the neutral livery. */
export function ChassisSection({
  draft,
  dispatch,
  error,
}: SectionProps & { error?: string }) {
  return (
    <section>
      <SectionHeader index="02" label="HARNESS CHASSIS" hint="FRAME + MOUNT" />
      <div style={grid(180)}>
        {SCAFFOLDS.map((s) => (
          <PortraitCard
            key={s.key}
            code={SCAFFOLD_CHASSIS[s.key].code}
            title={SCAFFOLD_CHASSIS[s.key].chassis}
            subtitle={s.label}
            description={s.description}
            selected={s.key === draft.scaffold}
            error={s.key === draft.scaffold ? error : undefined}
            onSelect={() => dispatch({ type: 'set', patch: { scaffold: s.key } })}
            art={
              <Sprite
                provider={CHASSIS_CARD_PROVIDER}
                scaffold={s.key}
                memoryType={draft.memoryType}
                size={56}
                palette={NEUTRAL_LIVERY}
              />
            }
          />
        ))}
      </div>
    </section>
  );
}

/** 03 · MEMORY SUBSTRATE — the sprite's core gem. */
export function SubstrateSection({ draft, dispatch }: SectionProps) {
  return (
    <section>
      <SectionHeader index="03" label="MEMORY SUBSTRATE" hint="CORE CELL" />
      <div style={grid(240)}>
        {MEMORY_TYPE_KEYS.map((key) => {
          const m = MEMORY_TYPES[key];
          return (
            <RowCard
              key={key}
              title={m.label}
              description={m.description}
              selected={key === draft.memoryType}
              accent={m.gemColor}
              onSelect={() => dispatch({ type: 'memoryType', memoryType: key })}
              art={<Gem shape={m.gemShape} color={m.gemColor} size={22} />}
            />
          );
        })}
      </div>
    </section>
  );
}

/** 04 · MODEL PROVIDER — livery and antenna. */
export function ProviderSection({
  draft,
  dispatch,
  error,
}: SectionProps & { error?: string }) {
  return (
    <section>
      <SectionHeader index="04" label="MODEL PROVIDER" hint="ANTENNA + LIVERY" />
      <div style={grid(150)}>
        {PROVIDERS.map((p, i) => {
          const selected = p.key === draft.provider;
          return (
            <PortraitCard
              key={p.key}
              code={String(i + 1).padStart(2, '0')}
              title={p.label}
              subtitle={selected ? draft.model : (p.models[0] ?? '')}
              selected={selected}
              accent={p.color}
              error={selected ? error : undefined}
              onSelect={() => dispatch({ type: 'provider', provider: p.key })}
              art={
                <Sprite provider={p.key} scaffold={PROVIDER_CARD_SCAFFOLD} size={44} />
              }
            />
          );
        })}
      </div>
    </section>
  );
}

/** 05 · RUNTIME PARAMETERS — temperature, directive, tool grants. */
export function RuntimeSection({
  draft,
  dispatch,
  open,
  onToggle,
  showTools,
}: SectionProps & { open: boolean; onToggle: () => void; showTools: boolean }) {
  return (
    <section>
      <SectionHeader
        index="05"
        label="RUNTIME PARAMETERS"
        open={open}
        onToggle={onToggle}
      />
      {open ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 10 }}>
          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                marginBottom: 8,
              }}
            >
              <span style={{ ...t.mono(11, 400, 0.14), color: tokens.muted }}>TEMPERATURE</span>
              <span style={{ ...t.mono(13, 700, 0), color: tokens.amber }}>
                {draft.temperature.toFixed(2)}
              </span>
            </div>
            <Slider
              aria-label="temperature"
              min={0}
              max={1}
              step={0.05}
              value={draft.temperature}
              onChange={(e) =>
                dispatch({ type: 'set', patch: { temperature: Number(e.target.value) } })
              }
            />
          </div>

          <div>
            <FieldLabel>DIRECTIVE / SYSTEM PROMPT</FieldLabel>
            <TextArea
              rows={6}
              aria-label="directive"
              placeholder="YOU ARE…"
              value={draft.claudeMd}
              onChange={(e) => dispatch({ type: 'set', patch: { claudeMd: e.target.value } })}
              style={{ padding: 12, lineHeight: 1.6 }}
            />
          </div>

          {showTools ? (
            <div>
              <FieldLabel>TOOL GRANTS</FieldLabel>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {TOOLS.map((tool) => (
                  <ToolChip
                    key={tool.key}
                    label={tool.label}
                    active={!!draft.tools[tool.key]}
                    onToggle={() => dispatch({ type: 'tool', tool: tool.key })}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/**
 * 06 · DEPLOYMENT ENVELOPE — everything the domain requires that the
 * configurator's five sections do not cover, so `/agents/new` can produce a
 * complete `SpawnDraft` without leaving the page (spec wu-15). `count` and
 * `memorySource` exist only at creation; the rest edit either way.
 */
export function EnvelopeSection({
  draft,
  dispatch,
  isNew,
  agents,
}: SectionProps & { isNew: boolean; agents: readonly Agent[] }) {
  const models = modelsFor(draft.provider);
  const set = (patch: Partial<ConfigDraft>) => dispatch({ type: 'set', patch });
  const cloneSource = draft.memorySource.startsWith('clone:')
    ? draft.memorySource.slice('clone:'.length)
    : null;
  const source: MemorySource | 'clone' = cloneSource ? 'clone' : draft.memorySource;

  return (
    <section>
      <SectionHeader index="06" label="DEPLOYMENT ENVELOPE" hint="PROFILE + PLACEMENT" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 10 }}>
        <ChoiceRow label="PROFILE">
          {PROFILE_KEYS.map((key) => (
            <ChoiceChip
              key={key}
              label={key}
              selected={key === draft.profile}
              onSelect={() => dispatch({ type: 'profile', profile: key })}
            />
          ))}
        </ChoiceRow>

        <ChoiceRow label="MODEL">
          {models.map((model) => (
            <ChoiceChip
              key={model}
              label={model}
              selected={model === draft.model}
              onSelect={() => set({ model })}
            />
          ))}
        </ChoiceRow>

        <ChoiceRow label="REGION">
          {REGIONS.map((region) => (
            <ChoiceChip
              key={region}
              label={region}
              selected={region === draft.region}
              onSelect={() => set({ region })}
            />
          ))}
        </ChoiceRow>

        <ChoiceRow label="SANDBOX">
          {SANDBOXES.map((s) => (
            <ChoiceChip
              key={s.key}
              label={s.label}
              title={s.description}
              selected={s.key === draft.sandbox}
              onSelect={() => set({ sandbox: s.key })}
            />
          ))}
        </ChoiceRow>

        <ChoiceRow label="TRIGGER">
          {(Object.keys(TRIGGER_LABELS) as Trigger[]).map((trigger) => (
            <ChoiceChip
              key={trigger}
              label={TRIGGER_LABELS[trigger]}
              selected={trigger === draft.trigger}
              onSelect={() => set({ trigger })}
            />
          ))}
        </ChoiceRow>

        {draft.trigger === 'scheduled' ? <ScheduleFields draft={draft} dispatch={dispatch} /> : null}

        {isNew ? (
          <>
            <ChoiceRow label="UNIT COUNT">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((count) => (
                <ChoiceChip
                  key={count}
                  label={String(count).padStart(2, '0')}
                  selected={count === draft.count}
                  onSelect={() => set({ count })}
                />
              ))}
            </ChoiceRow>

            <ChoiceRow label="MEMORY SOURCE">
              <ChoiceChip
                label="fresh"
                selected={source === 'fresh'}
                onSelect={() => set({ memorySource: 'fresh' })}
              />
              <ChoiceChip
                label="import"
                selected={source === 'import'}
                onSelect={() => set({ memorySource: 'import' })}
              />
              {agents.map((a) => (
                <ChoiceChip
                  key={a.id}
                  label={`clone ${a.name}`}
                  selected={cloneSource === a.id}
                  onSelect={() => set({ memorySource: `clone:${a.id}` })}
                />
              ))}
            </ChoiceRow>

            {source === 'import' ? (
              <div>
                <FieldLabel>MEMORY PAYLOAD</FieldLabel>
                <TextArea
                  rows={4}
                  aria-label="memory payload"
                  placeholder="PASTE MEMORY CONTENT…"
                  value={draft.importedMemory}
                  onChange={(e) => set({ importedMemory: e.target.value })}
                />
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}

function ScheduleFields({ draft, dispatch }: SectionProps) {
  const schedule = draft.schedule;
  const set = (patch: Partial<ConfigDraft>) => dispatch({ type: 'set', patch });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <ChoiceRow label="SCHEDULE">
        <ChoiceChip
          label="interval"
          selected={schedule.mode === 'interval'}
          onSelect={() => set({ schedule: { mode: 'interval', every: 15, unit: 'minutes' } })}
        />
        <ChoiceChip
          label="cron"
          selected={schedule.mode === 'cron'}
          onSelect={() => set({ schedule: { mode: 'cron', expr: '*/15 * * * *' } })}
        />
      </ChoiceRow>

      {schedule.mode === 'interval' ? (
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ width: 96 }}>
            <FieldLabel>EVERY</FieldLabel>
            <TextInput
              type="number"
              min={1}
              aria-label="interval"
              value={schedule.every}
              onChange={(e) =>
                set({
                  schedule: { ...schedule, every: Math.max(1, Math.round(Number(e.target.value) || 1)) },
                })
              }
            />
          </div>
          <ChoiceRow style={{ paddingBottom: 2 }}>
            {(['minutes', 'hours', 'days'] as const).map((unit) => (
              <ChoiceChip
                key={unit}
                label={unit}
                selected={unit === schedule.unit}
                onSelect={() => set({ schedule: { ...schedule, unit } })}
              />
            ))}
          </ChoiceRow>
        </div>
      ) : (
        <div>
          <FieldLabel>CRON EXPRESSION</FieldLabel>
          <TextInput
            aria-label="cron expression"
            value={schedule.expr}
            placeholder="*/15 * * * *"
            onChange={(e) => set({ schedule: { mode: 'cron', expr: e.target.value } })}
          />
        </div>
      )}
    </div>
  );
}
