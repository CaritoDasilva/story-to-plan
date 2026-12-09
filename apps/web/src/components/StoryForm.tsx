import { StoryInputSchema } from '@s2p/shared';
import type { StoryInput } from '@s2p/shared';
import { useState } from 'react';
import type { FormEvent } from 'react';

export const SAMPLE_STORY =
  'Users should be able to share reports with their team so we are more collaborative';

interface Props {
  submitting: boolean;
  onSubmit: (input: StoryInput) => void;
}

export function StoryForm({ submitting, onSubmit }: Props) {
  const [story, setStory] = useState('');
  const [title, setTitle] = useState('');
  const [context, setContext] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    const parsed = StoryInputSchema.safeParse({
      story,
      title: title || undefined,
      context: context || undefined,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0]!;
      setError(`Please check the ${String(issue.path[0])} field: ${issue.message}`);
      return;
    }
    setError(null);
    onSubmit(parsed.data);
  };

  return (
    <form onSubmit={submit} noValidate aria-label="Story form">
      <div className="field">
        <label htmlFor="story">User story</label>
        <p id="story-hint" className="muted">
          Describe what you want to build in a sentence or two. The more detail, the fewer questions we will ask.
        </p>
        <textarea
          id="story"
          rows={4}
          value={story}
          onChange={(e) => setStory(e.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error ? 'story-hint story-error' : 'story-hint'}
        />
      </div>
      <div className="field">
        <label htmlFor="title">Title (optional)</label>
        <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="context">Context (optional)</label>
        <textarea id="context" rows={2} value={context} onChange={(e) => setContext(e.target.value)} />
      </div>
      {error && (
        <p id="story-error" role="alert" className="error">
          {error}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="primary" disabled={submitting}>
          {submitting ? 'Generating...' : 'Generate plan'}
        </button>
        <button type="button" onClick={() => setStory(SAMPLE_STORY)}>
          Use sample story
        </button>
      </div>
    </form>
  );
}
