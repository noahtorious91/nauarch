import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Shell } from './shell/Shell.js';
import { Design } from './routes/Design.js';
import {
  AgentConfig,
  Dashboard,
  NewAgent,
  NotFound,
  Settings,
} from './routes/Placeholder.js';
import { FleetProvider } from './store/context.js';

export function App() {
  return (
    <FleetProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Dashboard />} />
            <Route path="agents/new" element={<NewAgent />} />
            <Route path="agents/:id/config" element={<AgentConfig />} />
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
