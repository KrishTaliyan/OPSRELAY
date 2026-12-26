import { useState } from 'react';
import { RelativeTime } from '../../components/common/Time.jsx';
import { EmptyState, QueryState, Skeleton } from '../../components/feedback/States.jsx';
import { TextAreaField } from '../../components/forms/Fields.jsx';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Panel } from '../../components/ui/Panel.jsx';
import { MessageSquare } from 'lucide-react';
import { useAddComment, useIncidentComments } from './api.js';

const TYPES = {
  INVESTIGATION: {
    label: 'Investigation note',
    hint: 'A technical finding. The latest one is carried into shift handoffs.',
  },
  COMMENT: { label: 'Comment', hint: 'Coordination, questions and general updates.' },
};

function CommentForm({ incidentId }) {
  const [type, setType] = useState('INVESTIGATION');
  const [content, setContent] = useState('');
  const [error, setError] = useState(null);
  const add = useAddComment(incidentId, {
    success: (comment) => `${TYPES[comment.type].label} added.`,
    onSuccess: () => setContent(''),
  });

  const submit = (event) => {
    event.preventDefault();
    if (!content.trim()) setError({ message: 'Write something first.' });
    else add.mutate({ type, content: content.trim() });
  };

  return (
    <form onSubmit={submit} noValidate className="border-b border-line p-4">
      <fieldset className="mb-3 flex gap-4">
        <legend className="sr-only">Type of note</legend>
        {Object.entries(TYPES).map(([value, { label }]) => (
          <label key={value} className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="comment-type"
              className="accent-accent"
              checked={type === value}
              onChange={() => setType(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <TextAreaField
        label={TYPES[type].label}
        hint={TYPES[type].hint}
        rows={3}
        maxLength={4000}
        error={error}
        value={content}
        onChange={(event) => {
          setContent(event.target.value);
          setError(null);
        }}
      />
      <div className="mt-3 flex justify-end">
        <Button type="submit" variant="primary" size="sm" isLoading={add.isPending}>
          Add {TYPES[type].label.toLowerCase()}
        </Button>
      </div>
    </form>
  );
}

export function IncidentDiscussion({ incidentId, canComment }) {
  const comments = useIncidentComments(incidentId);
  return (
    <Panel title="Investigation and comments" flush>
      {canComment && <CommentForm incidentId={incidentId} />}
      <QueryState query={comments} loading={<Skeleton rows={3} />}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState icon={MessageSquare} title="No notes yet">
              Findings recorded here are what the next engineer will rely on.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {items.map((comment) => (
                <li key={comment.id} className="flex gap-3 p-4">
                  <Avatar name={comment.author.name} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
                      <span className="font-medium text-ink">{comment.author.name}</span>
                      <span>{TYPES[comment.type].label.toLowerCase()}</span>
                      <RelativeTime value={comment.createdAt} />
                    </p>
                    <p className="mt-1 max-w-prose leading-relaxed break-words whitespace-pre-wrap">
                      {comment.content}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </Panel>
  );
}
