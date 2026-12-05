import 'vitest';
import type { expect } from 'vitest';
import type { TestingLibraryMatchers } from '@testing-library/jest-dom/matchers';

// Vitest 5 exposes separate return and received types; retain the real DOM
// matchers' argument types instead of casting every assertion or skipping tests.
declare module 'vitest' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Matchers<R, T> extends TestingLibraryMatchers<ReturnType<typeof expect.stringContaining>, R> {}
}
