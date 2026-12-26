import { Navigate, Outlet, useLocation } from 'react-router';
import { ErrorState, PageLoader } from '../../components/feedback/States.jsx';
import { useSession } from './api.js';

export function RequireAuth() {
  const session = useSession();
  const location = useLocation();

  if (session.isPending) return <PageLoader label="Restoring your session" />;
  if (session.isError) return <ErrorState error={session.error} onRetry={session.refetch} />;
  if (!session.data) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

export function RequireRole({ roles }) {
  const { data: user } = useSession();
  return roles.includes(user.role) ? <Outlet /> : <Navigate to="/unauthorized" replace />;
}
