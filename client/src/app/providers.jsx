import { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider, useToast } from '../components/feedback/Toast.jsx';
import { Atmosphere } from '../components/layout/Atmosphere.jsx';
import { SESSION_KEY } from '../features/auth/api.js';
import { onSessionLost } from '../lib/apiClient.js';
import { createQueryClient } from '../lib/queryClient.js';

/** When any request reports that the session is gone, forget the user. RequireAuth then redirects. */
function SessionWatcher({ queryClient }) {
  const toast = useToast();
  useEffect(
    () =>
      onSessionLost((message) => {
        // Several requests can fail at once; only the first one finds a user to sign out.
        if (!queryClient.getQueryData(SESSION_KEY)) return;
        queryClient.setQueryData(SESSION_KEY, null);
        toast.error(message);
      }),
    [queryClient, toast],
  );
  return null;
}

export function Providers({ children, client }) {
  const [queryClient] = useState(() => client ?? createQueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <Atmosphere />
        <SessionWatcher queryClient={queryClient} />
        {children}
      </ToastProvider>
    </QueryClientProvider>
  );
}
