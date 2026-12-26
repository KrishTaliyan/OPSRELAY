import { Panel } from '../../components/ui/Panel.jsx';

const Section = ({ title, children }) =>
  children ? (
    <div>
      <h3 className="text-xs font-normal text-muted">{title}</h3>
      <p className="mt-0.5 max-w-prose leading-relaxed break-words whitespace-pre-wrap text-ink">{children}</p>
    </div>
  ) : null;

/** The outgoing engineer's own words about the shift. */
export const ShiftBriefing = ({ handoff }) => (
  <Panel title="Shift briefing">
    <div className="space-y-4">
      <Section title="Summary">{handoff.summary || 'No summary yet.'}</Section>
      <Section title="Focus for the next shift">{handoff.operationalFocus}</Section>
      <Section title="Blockers">{handoff.blockers}</Section>
      <Section title="Notes">{handoff.notes}</Section>
    </div>
  </Panel>
);
