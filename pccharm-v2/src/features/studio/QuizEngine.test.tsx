import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QuizEngine } from './QuizEngine';

describe('QuizEngine', () => {
  it('grades answers and invokes onComplete when passing score is met', () => {
    const onComplete = vi.fn();
    render(
      <QuizEngine
        title="HTML Basics Check"
        passScore={70}
        questions={[
          {
            id: 'q1',
            question: 'Which tag represents the main content landmark?',
            options: ['<div>', '<main>', '<span>'],
            correct_index: 1,
            explanation: '<main> identifies the primary page content.',
          },
        ]}
        onComplete={onComplete}
      />
    );

    fireEvent.click(screen.getByText('<main>'));
    fireEvent.click(screen.getByRole('button', { name: /submit answers/i }));

    expect(screen.getByText(/score: 100%/i)).toBeInTheDocument();
    const passBtn = screen.getByRole('button', { name: /mark module passed/i });
    fireEvent.click(passBtn);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
