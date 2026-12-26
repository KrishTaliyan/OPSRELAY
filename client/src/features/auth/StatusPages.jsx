import { useRouteError } from 'react-router';
import { Button } from '../../components/ui/Button.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

function StatusPage({ code, title, children, action }) {
  useDocumentTitle(title);
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-muted">{code}</p>
      <h1 className="mt-2 text-xl font-semibold">{title}</h1>
      <p className="mt-2 max-w-md text-muted">{children}</p>
      <div className="mt-5">{action ?? <Button to="/">Go to overview</Button>}</div>
    </div>
  );
}

export const UnauthorizedPage = () => (
  <StatusPage code="403" title="You do not have access to this page">
    Your role does not allow this action. Ask an administrator if you need it.
  </StatusPage>
);

export const NotFoundPage = () => (
  <StatusPage code="404" title="Page not found">
    The address may be mistyped, or the page may have moved.
  </StatusPage>
);

export function RouteErrorPage() {
  const error = useRouteError();
  if (import.meta.env.DEV) console.error(error);
  return (
    <StatusPage
      code="Error"
      title="This page stopped working"
      action={<Button onClick={() => window.location.reload()}>Reload the page</Button>}
    >
      Your saved work is not affected. Reloading usually fixes it.
    </StatusPage>
  );
}
