import {
  ArrowRight,
  ArrowRightLeft,
  Check,
  Eye,
  FileCheck,
  PencilLine,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router';
import { BrandMark } from '../../components/layout/Brand.jsx';
import { ThemeToggle } from '../../components/layout/ThemeToggle.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { useAuthOptions } from '../auth/api.js';
import { AppPreview } from './AppPreview.jsx';
import { HandoffScene } from './HandoffScene.jsx';
import { StillRing } from './StillRing.jsx';

const STEPS = [
  [PencilLine, 'Write down what you know', 'Add the open incidents, what you ruled out and the next step. OpsRelay points out what is still missing.'],
  [ArrowRightLeft, 'Publish the handoff', 'Severity, status and owner are saved as they are now, so the record never changes afterwards.'],
  [FileCheck, 'The next engineer acknowledges', 'They review every incident and take over. From then on it is clear who has it.'],
];

const ROLES = [
  [Eye, 'Viewer', 'Is everything working?', ['Service status in plain words', 'Open incidents and progress', 'Reports and insights']],
  [Wrench, 'Engineer', 'What needs me next?', ['Your own incidents and deadlines', 'Handoffs waiting for you', 'Report, investigate, resolve']],
  [ShieldCheck, 'Administrator', 'How is the team doing?', ['Workload across the team', 'Members and permissions', 'Services and runbooks']],
];

const LEAD = ['Hand', 'over', 'the', 'shift'];

const Checks = ({ items }) => (
  <ul className="space-y-2.5">
    {items.map((item) => (
      <li key={item} className="flex items-center gap-2.5">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent/16 text-accent">
          <Check className="size-3" strokeWidth={3} aria-hidden />
        </span>
        {item}
      </li>
    ))}
  </ul>
);

const Feature = ({ title, text, className = '', children }) => (
  <article className={`card reveal flex flex-col justify-between gap-8 overflow-hidden p-6 sm:p-7 ${className}`}>
    <div>
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted">{text}</p>
    </div>
    <div aria-hidden>{children}</div>
  </article>
);

const BARS = [34, 52, 41, 68, 57, 83, 64];

const Features = () => (
  <div className="mt-12 grid gap-5 md:grid-cols-6">
    <Feature
      className="md:col-span-3 lg:col-span-2"
      title="Deadlines you can see"
      text="Every incident counts down to its SLA deadline, second by second."
    >
      <div className="flex items-center justify-around">
        <StillRing share={78} label="1h 32m" detail="left" className="size-24 text-ok" />
        <StillRing share={18} label="6m" detail="left" className="size-24 text-warn" />
      </div>
    </Feature>
    <Feature
      className="md:col-span-3 lg:col-span-4"
      title="Nothing left out of a handoff"
      text="A continuity check reads the handoff as you write it, and lists the questions the next engineer would have to ask."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {['What did you rule out?', 'What is blocking it?', 'What happens next?'].map((question, index) => (
          <div key={question} className="rounded-xl border border-line bg-raised/50 p-4">
            <span
              className={`flex size-7 items-center justify-center rounded-full ${index < 2 ? 'bg-ok/18 text-ok' : 'bg-warn/20 text-warn'}`}
            >
              {index < 2 ? <Check className="size-4" strokeWidth={3} /> : <PencilLine className="size-3.5" />}
            </span>
            <p className="mt-3 font-medium text-ink">{question}</p>
            <p className="mt-0.5 text-[13px] text-muted">{index < 2 ? 'Answered' : 'Still open'}</p>
          </div>
        ))}
      </div>
    </Feature>
    <Feature
      className="md:col-span-3 lg:col-span-4"
      title="See whether it is getting better"
      text="Response times, SLA results and handoff quality, compared with the period before."
    >
      <div className="flex h-36 items-end gap-3">
        {BARS.map((height, index) => (
          <span
            key={index}
            className={`grow-up flex-1 rounded-t-xl ${index === 5 ? 'bg-linear-to-t from-accent to-relay' : 'bg-accent/30'}`}
            style={{ height: `${height}%`, animationDelay: `${index * -450}ms` }}
          />
        ))}
      </div>
    </Feature>
    <Feature
      className="md:col-span-3 lg:col-span-2"
      title="Find it in a second"
      text="Search incidents, handoffs, runbooks, services and people from any page."
    >
      <div className="rounded-2xl border border-line-strong bg-surface/50 p-4 shadow-lg shadow-shade">
        <p className="flex items-center gap-2.5 border-b border-line pb-3 text-ink">
          <Search className="size-4 text-accent" />
          <span className="typed">timeout</span>
          <kbd className="ml-auto rounded-md border border-line-strong px-1.5 font-sans text-[11px] text-muted">Ctrl K</kbd>
        </p>
        <p className="mt-3 font-medium text-ink">Elevated 504 responses</p>
        <p className="text-[13px] text-muted">Incident on API Gateway</p>
      </div>
    </Feature>
  </div>
);

const Heading = ({ title, children }) => (
  <div className="max-w-2xl">
    <h2 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">{title}</h2>
    <p className="mt-3 text-lg leading-relaxed text-muted">{children}</p>
  </div>
);

/** What visitors see before they sign in. */
export function WelcomePage() {
  useDocumentTitle('Shift handoffs for incident teams');
  const { data: options } = useAuthOptions();
  const hasDemo = options?.demoAccounts.length > 0;

  const callsToAction = (
    <>
      <Button variant="primary" size="lg" to={options?.canSignUp ? '/signup' : '/login'}>
        {options?.canSignUp ? 'Create account' : 'Sign in'}
        <ArrowRight className="size-4" aria-hidden />
      </Button>
      {hasDemo && (
        <Button size="lg" to="/login">
          Try a demo account
        </Button>
      )}
    </>
  );

  return (
    <div className="min-h-dvh overflow-x-clip text-[15px]">
      <header className="sticky top-3 z-30 px-3 sm:px-6">
        <div className="glass mx-auto flex h-16 max-w-7xl items-center gap-2 rounded-3xl px-4 sm:px-6">
          <Link
            to="/"
            className="mr-auto flex items-center gap-3 font-display text-xl font-semibold tracking-tight text-ink"
          >
            <BrandMark className="size-8" />
            OpsRelay
          </Link>
          <ThemeToggle />
          <Button variant="ghost" to="/login">
            Sign in
          </Button>
          {options?.canSignUp && (
            <Button variant="primary" to="/signup" className="max-sm:hidden">
              Create account
            </Button>
          )}
        </div>
      </header>

      <div className="relative">
        <div className="grid-lines absolute inset-0" aria-hidden />
        <span className="orb top-16 left-[46%] size-20 [--orb:var(--color-high)]" aria-hidden />
        <span className="orb top-[62%] left-[3%] size-14 [--orb:var(--color-relay)] [animation-delay:-3s] max-lg:hidden" aria-hidden />
        <span className="orb top-24 right-[4%] size-28 [--orb:var(--color-accent)] [animation-delay:-5s]" aria-hidden />
        <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:py-24">
          <div className="stagger">
            <h1 className="text-[42px] leading-[1.06] font-semibold tracking-tight sm:text-6xl">
              {LEAD.map((word, index) => (
                <span key={word}>
                  <span className="word" style={{ animationDelay: `${index * 90}ms` }}>
                    {word}
                  </span>{' '}
                </span>
              ))}
              <span className="flow-text">without losing the thread</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed sm:text-xl">
              OpsRelay tracks every incident and passes it to the next engineer with its full context, so nobody starts
              the night by asking what happened.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">{callsToAction}</div>
          </div>
          <div className="float">
            <HandoffScene />
          </div>
        </section>
      </div>

      <main>
        <section className="relative mx-auto max-w-6xl px-5 sm:px-8">
          <div className="stand-up">
            <AppPreview />
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pt-24 sm:px-8 sm:pt-32">
          <Heading title="How a handoff works">Three steps, and the next shift knows everything you know.</Heading>
          <ol className="mt-12 grid gap-5 md:grid-cols-3">
            {STEPS.map(([Icon, title, text]) => (
              <li key={title} className="card reveal p-7">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-linear-to-br from-accent to-relay text-canvas shadow-lg shadow-accent/40">
                  <Icon className="size-6" aria-hidden />
                </span>
                <h3 className="mt-6 font-display text-xl font-semibold">{title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-7xl px-5 pt-24 sm:px-8 sm:pt-32">
          <Heading title="Everything the person on call needs">
            Built for the moment when something is broken and the clock is running.
          </Heading>
          <Features />
        </section>

        <section className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-32">
          <Heading title="A home page for each role">
            Everyone opens OpsRelay with a different question, so everyone gets a different first page.
          </Heading>
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {ROLES.map(([Icon, role, question, items]) => (
              <article key={role} className="card reveal p-7">
                <p className="flex items-center gap-2.5 font-semibold text-accent">
                  <Icon className="size-5" aria-hidden />
                  {role}
                </p>
                <h3 className="mt-4 mb-6 font-display text-2xl leading-tight font-semibold">{question}</h3>
                <Checks items={items} />
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="px-3 pb-3 sm:px-6 sm:pb-6">
        <div className="on-deep lit-edge mx-auto max-w-7xl overflow-hidden rounded-[2rem] px-6 py-16 sm:px-14 sm:py-20">
          <h2 className="max-w-2xl text-3xl leading-tight font-semibold tracking-tight sm:text-5xl">
            Start your next shift knowing what happened
          </h2>
          {options?.canSignUp && (
            <p className="mt-4 text-lg">New accounts start as viewers. An administrator can give you more.</p>
          )}
          <div className="mt-8 flex flex-wrap gap-3">{callsToAction}</div>
          <p className="mt-20 flex items-center gap-2.5 border-t border-line pt-6 text-muted">
            <BrandMark className="size-5" />
            OpsRelay. Every incident has an owner, every handoff has context.
          </p>
        </div>
      </footer>
    </div>
  );
}
