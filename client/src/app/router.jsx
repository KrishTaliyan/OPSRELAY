import { createBrowserRouter } from 'react-router';
import { PageLoader } from '../components/feedback/States.jsx';
import { AppShell } from '../components/layout/AppShell.jsx';
import { RequireAuth, RequireRole } from '../features/auth/RequireAuth.jsx';
import { NotFoundPage, RouteErrorPage, UnauthorizedPage } from '../features/auth/StatusPages.jsx';

/** Loads a page's code the first time it is visited. */
const page = (load, name) => async () => ({ Component: (await load())[name] });

const incidentForms = () => import('../features/incidents/IncidentFormPages.jsx');
const handoffForms = () => import('../features/handoffs/HandoffFormPages.jsx');
const runbookForm = () => import('../features/runbooks/RunbookFormPage.jsx');

const OPERATORS = ['ADMIN', 'ENGINEER'];

export const routes = [
  { path: '/signup', lazy: page(() => import('../features/auth/SignUpPage.jsx'), 'SignUpPage') },
  { path: '/login', lazy: page(() => import('../features/auth/LoginPage.jsx'), 'LoginPage') },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            // Errors render inside the shell, so navigation keeps working.
            errorElement: <RouteErrorPage />,
            children: [
              { index: true, lazy: page(() => import('../features/dashboard/DashboardPage.jsx'), 'DashboardPage') },
              { path: 'incidents', lazy: page(() => import('../features/incidents/IncidentsPage.jsx'), 'IncidentsPage') },
              { path: 'incidents/:id', lazy: page(() => import('../features/incidents/IncidentPage.jsx'), 'IncidentPage') },
              {
                path: 'incidents/:id/postmortem',
                lazy: page(() => import('../features/postmortems/PostmortemPage.jsx'), 'PostmortemPage'),
              },
              { path: 'handoffs', lazy: page(() => import('../features/handoffs/HandoffsPage.jsx'), 'HandoffsPage') },
              { path: 'handoffs/:id', lazy: page(() => import('../features/handoffs/HandoffPage.jsx'), 'HandoffPage') },
              { path: 'insights', lazy: page(() => import('../features/insights/InsightsPage.jsx'), 'InsightsPage') },
              { path: 'services', lazy: page(() => import('../features/services/ServicesPage.jsx'), 'ServicesPage') },
              { path: 'services/:id', lazy: page(() => import('../features/services/ServicePage.jsx'), 'ServicePage') },
              { path: 'runbooks', lazy: page(() => import('../features/runbooks/RunbooksPage.jsx'), 'RunbooksPage') },
              { path: 'runbooks/:id', lazy: page(() => import('../features/runbooks/RunbookPage.jsx'), 'RunbookPage') },
              { path: 'team', lazy: page(() => import('../features/team/TeamPage.jsx'), 'TeamPage') },
              { path: 'unauthorized', element: <UnauthorizedPage /> },
              {
                element: <RequireRole roles={OPERATORS} />,
                children: [
                  { path: 'incidents/new', lazy: page(incidentForms, 'CreateIncidentPage') },
                  { path: 'incidents/:id/edit', lazy: page(incidentForms, 'EditIncidentPage') },
                  {
                    path: 'incidents/:id/postmortem/edit',
                    lazy: page(() => import('../features/postmortems/PostmortemFormPage.jsx'), 'PostmortemFormPage'),
                  },
                  { path: 'handoffs/new', lazy: page(handoffForms, 'CreateHandoffPage') },
                  { path: 'handoffs/:id/edit', lazy: page(handoffForms, 'EditHandoffPage') },
                  {
                    path: 'handoffs/incoming',
                    lazy: page(() => import('../features/handoffs/IncomingHandoffsPage.jsx'), 'IncomingHandoffsPage'),
                  },
                  {
                    path: 'handoffs/:id/acknowledge',
                    lazy: page(() => import('../features/handoffs/AcknowledgePage.jsx'), 'AcknowledgePage'),
                  },
                ],
              },
              {
                element: <RequireRole roles={['ADMIN']} />,
                children: [
                  { path: 'runbooks/new', lazy: page(runbookForm, 'CreateRunbookPage') },
                  { path: 'runbooks/:id/edit', lazy: page(runbookForm, 'EditRunbookPage') },
                ],
              },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
].map((route) => ({ ...route, HydrateFallback: PageLoader, errorElement: <RouteErrorPage /> }));

export const router = createBrowserRouter(routes);
