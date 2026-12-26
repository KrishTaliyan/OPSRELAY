import { RouterProvider } from 'react-router';
import { Providers } from './providers.jsx';
import { router } from './router.jsx';

export const App = () => (
  <Providers>
    <RouterProvider router={router} />
  </Providers>
);
