import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom has the <dialog> element but not its modal behaviour.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
  // Browsers move focus to the first control when a modal opens.
  this.querySelector<HTMLElement>('button, input, select')?.focus();
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});
