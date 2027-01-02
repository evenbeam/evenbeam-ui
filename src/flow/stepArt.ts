import type { FlowStep } from '../api/types';

/** The node picture that says what a step does. */
export const STEP_ART: Record<FlowStep['kind'], string> = { model: 'generate', search: 'retrieve' };
