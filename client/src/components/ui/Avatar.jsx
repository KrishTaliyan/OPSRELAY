const initialsOf = (name) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

const TINTS = ['bg-accent/18 text-accent', 'bg-high/18 text-high', 'bg-relay/18 text-relay', 'bg-ok/18 text-ok'];
/** The same person always gets the same colour. */
const tintOf = (name) => TINTS[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TINTS.length];

export const Avatar = ({ name, size = 'sm' }) => (
  <span
    aria-hidden
    className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${tintOf(name)} ${
      size === 'lg' ? 'size-10 text-sm' : 'size-7 text-[11px]'
    }`}
  >
    {initialsOf(name)}
  </span>
);

export const Person = ({ person, fallback = 'Unassigned' }) =>
  person ? (
    <span className="inline-flex min-w-0 items-center gap-2">
      <Avatar name={person.name} />
      <span className="truncate">{person.name}</span>
    </span>
  ) : (
    <span className="text-muted">{fallback}</span>
  );
