import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, expect, vi } from 'vitest';

// Registered on this runner's own `expect`, so a second copy of Vitest can never receive them instead.
expect.extend(matchers);
// One second, the default, is too short on a busy machine.
configure({ asyncUtilTimeout: 5000 });

afterEach(cleanup);
window.scrollTo = vi.fn();

// jsdom does not implement the modal methods of <dialog>.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  this.open = false;
};
