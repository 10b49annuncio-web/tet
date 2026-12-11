export const TET_APPLICATION_HEADING = 'TET Applied Status December 2026';

export const TET_APPLICATION_OPTIONS = ['Applied', 'Not Applied', 'Exempted'];

export function getTetApplicationStatus({ tetPassedStatus, appliedStatus }) {
  if (tetPassedStatus === 'Passed' || tetPassedStatus === 'Exempted') return tetPassedStatus;
  if (tetPassedStatus === 'Not Passed' && (appliedStatus === 'Applied' || appliedStatus === 'Not Applied')) {
    return appliedStatus;
  }
  return '';
}

export function getTetApplicationFields(status) {
  if (status === 'Exempted') return { tetPassedStatus: 'Exempted', appliedStatus: 'N/A' };
  if (status === 'Applied' || status === 'Not Applied') {
    return { tetPassedStatus: 'Not Passed', appliedStatus: status };
  }
  return { tetPassedStatus: '', appliedStatus: '' };
}
