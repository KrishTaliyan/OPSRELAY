import { useSession } from './api.js';

/** Decides which controls to show. This is convenience only: the API enforces every rule itself. */
export function useCan() {
  const { data: user } = useSession();
  return {
    administer: user?.role === 'ADMIN',
    operate: user?.role === 'ADMIN' || user?.role === 'ENGINEER',
  };
}
