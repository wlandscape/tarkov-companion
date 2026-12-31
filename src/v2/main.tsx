import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import { createLocalWorkspaceRepository } from '../repositories/localWorkspaceRepository';
import { App } from './App';
import './styles.css';

// Trial: there is no login. The new version never contacts the shared server
// and keeps every record on this device, whatever the build settings say.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App
      runtime={{
        mode: 'local',
        repository: createLocalWorkspaceRepository(() => window.localStorage),
      }}
    />
  </StrictMode>,
);
