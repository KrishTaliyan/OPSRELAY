import { useId } from 'react';

function Field({ label, error, hint, required, className = '', children }) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error?.message ?? hint;
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-soft">
        {label}
        {required && (
          <span className="text-crit" aria-hidden>
            {' '}
            *
          </span>
        )}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-required': required || undefined,
        'aria-describedby': message ? messageId : undefined,
      })}
      {message && (
        <p id={messageId} className={`mt-1.5 text-[13px] ${error ? 'text-crit' : 'text-muted'}`}>
          {message}
        </p>
      )}
    </div>
  );
}

const split = ({ label, error, hint, required, className, ...input }) => ({
  field: { label, error, hint, required, className },
  input,
});

export function TextField(props) {
  const { field, input } = split(props);
  return <Field {...field}>{(aria) => <input type="text" className="control" {...aria} {...input} />}</Field>;
}

export function TextAreaField(props) {
  const { field, input } = split(props);
  return (
    <Field {...field}>
      {(aria) => <textarea rows={4} className="control resize-y leading-relaxed" {...aria} {...input} />}
    </Field>
  );
}

export function SelectField({ options, placeholder, ...props }) {
  const { field, input } = split(props);
  return (
    <Field {...field}>
      {(aria) => (
        <select className="control" {...aria} {...input}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
