import type { Status } from '../domain/types';

export const STATUS_LABEL: Record<Status, string> = {
  booked: 'Booked',
  arrived: 'Arrived',
  completed: 'Completed',
  'no-show': 'No-show',
  cancelled: 'Cancelled',
};
