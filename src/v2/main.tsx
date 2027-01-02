import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/chakra-petch/latin-300.css';
import '@fontsource/chakra-petch/latin-400.css';
import '@fontsource/chakra-petch/latin-500.css';
import '@fontsource/ibm-plex-sans-jp/400.css';
import '@fontsource/ibm-plex-sans-jp/500.css';
import 'leaflet/dist/leaflet.css';
import { createLocalWorkspaceRepository } from '../repositories/localWorkspaceRepository';
import { App } from './App';
import { devLine, serverLine } from './room/line';
import { keepCopy } from './offline/register';
import './styles.css';

// Trial: there is no login, and every record stays on this device. Rooms only
// pass encrypted messages on. Without a server for them, there are none.
const dial =
  typeof __V2_ROOMS__ === 'undefined'
    ? devLine
    : __V2_ROOMS__ && serverLine(__V2_ROOMS__);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App
      dial={dial}
      runtime={{
        mode: 'local',
        repository: createLocalWorkspaceRepository(() => window.localStorage),
      }}
    />
  </StrictMode>,
);
keepCopy();
