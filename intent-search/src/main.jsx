import { createRoot } from 'react-dom/client';
import { USER_LOCATION } from './constants.js';

// Placeholder page; ticket 04 replaces it with the search page.
createRoot(document.getElementById('root')).render(
  <main>
    <h1>Intent search</h1>
    <p>{USER_LOCATION.label}</p>
  </main>,
);
