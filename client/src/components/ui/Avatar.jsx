const initialsOf = (name) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

export const Avatar = ({ name, size = 'sm' }) => (
  <span
    aria-hidden
    className={`inline-flex shrink-0 items-center justify-center rounded-full border border-line-strong bg-raised font-medium text-soft ${
      size === 'lg' ? 'size-10 text-sm' : 'size-6 text-[10px]'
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
