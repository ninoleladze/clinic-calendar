export type Status = 'booked' | 'arrived' | 'completed' | 'no-show' | 'cancelled';

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
}

export interface Appointment {
  id: string;
  doctorId: string;
  patient: string;
  reason: string;
  /** Calendar day as YYYY-MM-DD, in the clinic's own time. */
  date: string;
  /** Minutes after midnight. */
  start: number;
  /** Length in minutes. */
  duration: number;
  status: Status;
}

export type Draft = Omit<Appointment, 'id'> & { id?: string };
