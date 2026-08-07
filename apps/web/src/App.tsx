import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Shell } from './shell/Shell.js';
import { Design } from './routes/Design.js';
import { AgentConfigRoute, NewAgentRoute } from './routes/config/Configurator.js';
import { Dashboard, NotFound, Settings } from './routes/Placeholder.js';
import { FleetProvider } from './store/context.js';

export function App() {
  return (
    <FleetProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Dashboard />} />
            <Route path="agents/new" element={<NewAgentRoute />} />
            <Route path="agents/:id/config" element={<AgentConfigRoute />} />
            <Route path="agents/:id" element={<Navigate to="config" replace />} />
            <Route path="settings" element={<Settings />} />
            <Route path="design" element={<Design />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </FleetProvider>
  );
}
