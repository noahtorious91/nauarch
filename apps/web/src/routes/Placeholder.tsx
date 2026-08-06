// Route stubs. WU-05 fills the dashboard, WU-15 the configurator, WU-16
// settings. They are styled rather than blank so the shell can be judged
// whole, and so an unfinished surface still looks like the product.

import { Link } from 'react-router-dom';
import { Panel, SectionHeader, tokens, type as t } from '@nauarch/ui';

export function Placeholder({
  index,
  title,
  wu,
  children,
}: {
  index: string;
  title: string;
  wu: string;
  children?: React.ReactNode;
}) {
  return (
    <div style={{ padding: '26px 28px 60px', maxWidth: 1500, margin: '0 auto', width: '100%' }}>
      <SectionHeader index={index} label={title} hint={`AWAITING ${wu}`} />
      <Panel padding={20} style={{ marginTop: 10 }}>
        <div style={{ ...t.mono(11, 400, 0.1), color: tokens.muted, lineHeight: 1.7 }}>
          {children ?? `This surface is specified and not yet built. It lands in ${wu}.`}
        </div>
        <div style={{ marginTop: 14 }}>
          <Link to="/design" style={{ ...t.mono(10, 700, 0.14) }}>
            → VIEW THE DESIGN SYSTEM GALLERY
          </Link>
        </div>
      </Panel>
    </div>
  );
}

export const Dashboard = () => (
  <Placeholder index="01" title="FLEET OVERVIEW" wu="WU-05">
    The fleet grid, rail summary, detail rail, live feed and bulk actions land
    in WU-05. The roster on the left is live now — it reads the same store the
    dashboard will.
  </Placeholder>
);

export const AgentConfig = () => (
  <Placeholder index="02" title="UNIT CONFIG" wu="WU-15">
    The agent configurator — designation brief, harness chassis, memory
    substrate, model provider, runtime parameters and the unit render — lands
    in WU-15.
  </Placeholder>
);

export const NewAgent = () => (
  <Placeholder index="02" title="PROVISION UNIT" wu="WU-15">
    Provisioning opens the configurator with a blank draft, held client-side
    until DEPLOY. Lands in WU-15.
  </Placeholder>
);

export const Settings = () => (
  <Placeholder index="03" title="CONTROL PLANE SETTINGS" wu="WU-16">
    Runtime, credentials, connections, display preferences and about. Lands in
    WU-16.
  </Placeholder>
);

export const NotFound = () => (
  <Placeholder index="!!" title="NO SUCH SECTOR" wu="—">
    That route does not exist.
  </Placeholder>
);
