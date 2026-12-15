import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from './App';

// A Tuesday morning before opening time, so every test sees the same week.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 15, 8, 0));
});
afterEach(() => vi.useRealTimers());

const visit = (name: RegExp) => screen.queryByRole('button', { name });

it('books a visit in the first free slot and keeps it after a reload', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<App />);

  await user.click(screen.getByRole('button', { name: 'New visit' }));
  await user.type(screen.getByLabelText('Patient'), 'Test Patient');
  await user.click(screen.getByRole('button', { name: 'Book visit' }));

  // 09:00-09:30 is taken in the sample data.
  expect(visit(/Test Patient, 09:30 to 10:00/)).toBeInTheDocument();
  unmount();
  render(<App />);
  expect(visit(/Test Patient, 09:30 to 10:00/)).toBeInTheDocument();
});

it('lets you type the name as soon as the form opens', async () => {
  const user = userEvent.setup();
  render(<App />);

  await user.click(screen.getByRole('button', { name: 'New visit' }));
  expect(screen.getByLabelText('Patient')).toHaveFocus();
});

it('refuses a double booking, then offers the next free time', async () => {
  const user = userEvent.setup();
  render(<App />);

  await user.click(screen.getByRole('button', { name: 'New visit' }));
  await user.type(screen.getByLabelText('Patient'), 'Test Patient');
  await user.selectOptions(screen.getByLabelText('Start'), '09:00');
  await user.click(screen.getByRole('button', { name: 'Book visit' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Irakli Chkheidze is already booked 09:00–09:30.');

  await user.click(screen.getByRole('button', { name: 'Find next free time' }));
  expect(screen.getByLabelText('Start')).toHaveValue('09:30');
});

it('cancels a visit and brings it back with Undo', async () => {
  const user = userEvent.setup();
  render(<App />);

  await user.click(visit(/Ana Kvaratskhelia/)!);
  await user.click(screen.getByRole('button', { name: 'Cancel visit' }));
  expect(visit(/Ana Kvaratskhelia/)).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Undo' }));
  expect(visit(/Ana Kvaratskhelia/)).toBeInTheDocument();
});

it('finds a patient on another day', async () => {
  const user = userEvent.setup();
  render(<App />);

  await user.type(screen.getByLabelText('Find a patient'), 'nana');
  await user.click(within(screen.getByRole('list', { name: 'Search results' })).getByRole('button'));

  expect(screen.getByText(/^Friday,? 18 December 2026$/)).toBeInTheDocument();
  expect(screen.getByLabelText('Patient')).toHaveValue('Nana Ugrekhelidze');
});

it('shows the day a visit was booked for', async () => {
  vi.setSystemTime(new Date(2026, 11, 15, 19, 0)); // After closing, so the first free slot is tomorrow.
  const user = userEvent.setup();
  render(<App />);

  await user.click(screen.getByRole('button', { name: 'New visit' }));
  await user.type(screen.getByLabelText('Patient'), 'Test Patient');
  await user.click(screen.getByRole('button', { name: 'Book visit' }));

  expect(screen.getByText(/^Wednesday,? 16 December 2026$/)).toBeInTheDocument();
  expect(visit(/Test Patient, 09:00 to 09:30/)).toBeInTheDocument();
});

it('survives damaged saved data', () => {
  localStorage.setItem('clinic-calendar:v1', '{not json');
  render(<App />);
  expect(visit(/Irakli Chkheidze/)).toBeInTheDocument();
});
