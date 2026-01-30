import { SymphonyScore } from '../../types';
import { archivist } from '../../lib/memory/store';

// This file will contain the pure logic for orchestrating the symphony,
// separating it from the UI components.

export const initializeSymphony = (score: SymphonyScore) => {
  const sessionId = archivist.initSession(score);
  return {
    id: sessionId,
    status: 'INITIALIZED',
    score
  };
};