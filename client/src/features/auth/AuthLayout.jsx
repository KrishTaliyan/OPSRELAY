import { Link } from 'react-router';
import { BrandMark } from '../../components/layout/Brand.jsx';
import { ThemeToggle } from '../../components/layout/ThemeToggle.jsx';
import { HandoffScene } from '../welcome/HandoffScene.jsx';

/** The frame around signing in and signing up. */
export const AuthLayout = ({ title, description, children }) => (
  <div className="grid min-h-dvh lg:grid-cols-2">
    <div className="flex flex-col px-5 py-5 sm:px-8">
      <header className="flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight text-ink">
          <BrandMark />
          OpsRelay
        </Link>
        <ThemeToggle />
      </header>
      <main className="stagger glass mx-auto my-8 w-full max-w-md rounded-[2rem] p-6 sm:my-auto sm:p-9">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 text-[15px] text-muted">{description}</p>
        </div>
        {children}
      </main>
    </div>
    <aside className="relative hidden items-center px-12 lg:flex">
      <div className="grid-lines absolute inset-0" aria-hidden />
      <span className="orb top-[14%] left-[12%] size-24 [--orb:var(--color-high)]" aria-hidden />
      <span className="orb right-[8%] bottom-[14%] size-32 [--orb:var(--color-accent)] [animation-delay:-4s]" aria-hidden />
      <div className="relative mx-auto w-full max-w-lg">
        <div className="float">
          <HandoffScene />
        </div>
        <p className="mt-12 font-display text-3xl leading-tight font-semibold text-balance text-ink">
          Every incident has an owner. Every handoff has context.
        </p>
      </div>
    </aside>
  </div>
);
