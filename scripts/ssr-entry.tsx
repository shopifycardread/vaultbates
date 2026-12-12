/**
 * SSR entry: renders the Landing view to a string for the post-build
 * pre-render step. No browser APIs run at module top level, and every
 * window/document access in Landing is inside event handlers, so this is
 * safe under renderToString.
 */
import { renderToString } from 'react-dom/server';
import Landing from '../src/views/Landing';

export function renderLanding(): string {
  return renderToString(<Landing />);
}
