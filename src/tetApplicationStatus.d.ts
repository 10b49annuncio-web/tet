import type { AppliedStatus, TetPassedStatus } from './types';

type Status = 'Applied' | 'Not Applied' | 'Exempted';
type Fields = { tetPassedStatus: TetPassedStatus; appliedStatus: AppliedStatus };

export const TET_APPLICATION_HEADING: string;
export const TET_APPLICATION_OPTIONS: readonly Status[];
export function getTetApplicationStatus(fields: Fields): Status | 'Passed' | '';
export function getTetApplicationFields(status: string): Fields;
