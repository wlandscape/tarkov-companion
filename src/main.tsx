import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import { App } from './app/App';
import { createRuntime } from './app/runtime';
import './styles/main.css';

const root = createRoot(document.getElementById('root')!);

void createRuntime(__COMPANION_MODE__).then((runtime) => {
  root.render(
    <StrictMode>
      <App runtime={runtime} />
    </StrictMode>,
  );
});
