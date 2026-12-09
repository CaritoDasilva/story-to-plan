import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SAMPLE_STORY, StoryForm } from '../src/components/StoryForm';

describe('StoryForm', () => {
  it('blocks short stories with an accessible error', async () => {
    const onSubmit = vi.fn();
    render(<StoryForm submitting={false} onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('User story'), 'too short');
    await userEvent.click(screen.getByRole('button', { name: 'Generate plan' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/story.*20/i);
    expect(screen.getByLabelText('User story')).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('fills the sample story and submits trimmed optional fields', async () => {
    const onSubmit = vi.fn();
    render(<StoryForm submitting={false} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Use sample story' }));
    expect(screen.getByLabelText('User story')).toHaveValue(SAMPLE_STORY);
    await userEvent.type(screen.getByLabelText('Title (optional)'), 'Sharing');
    await userEvent.type(screen.getByLabelText('Context (optional)'), 'B2B app');
    await userEvent.click(screen.getByRole('button', { name: 'Generate plan' }));
    expect(onSubmit).toHaveBeenCalledWith({ story: SAMPLE_STORY, title: 'Sharing', context: 'B2B app' });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('clears a previous error and omits empty optional fields', async () => {
    const onSubmit = vi.fn();
    render(<StoryForm submitting={false} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Generate plan' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Use sample story' }));
    await userEvent.click(screen.getByRole('button', { name: 'Generate plan' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(onSubmit).toHaveBeenCalledWith({ story: SAMPLE_STORY });
  });

  it('disables the button while submitting', () => {
    render(<StoryForm submitting onSubmit={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Generating...' })).toBeDisabled();
  });
});
