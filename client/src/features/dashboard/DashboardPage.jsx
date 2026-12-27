import { useState } from 'react';
import { useSession } from '../auth/api.js';
import { useOverview } from './api.js';
import { ShiftHome } from './ShiftHome.jsx';
import { StatusHome } from './StatusHome.jsx';
import { TeamOverview } from './TeamOverview.jsx';

const HOME = { ADMIN: TeamOverview, ENGINEER: ShiftHome, VIEWER: StatusHome };

/** Each role gets the home page that answers its own first question. */
export function DashboardPage() {
  const { data: user } = useSession();
  const [days, setDays] = useState(7);
  const overview = useOverview(days);
  const Home = HOME[user.role];
  return <Home user={user} overview={overview} days={days} onDaysChange={setDays} />;
}
