import { workWeek } from './time';
import type { Appointment, Doctor, Status } from './types';

// Everything here is made up. No real clinic, doctor or patient.
export const DOCTORS: Doctor[] = [
  { id: 'd1', name: 'Dr. Mariam Beridze', specialty: 'Family medicine' },
  { id: 'd2', name: 'Dr. Luka Kapanadze', specialty: 'Dermatology' },
  { id: 'd3', name: 'Dr. Elene Gelashvili', specialty: 'Cardiology' },
];

type Row = [day: number, doctorId: string, time: number, duration: number, patient: string, reason: string];

const ROWS: Row[] = [
  [0, 'd1', 9.5, 30, 'Giorgi Maisuradze', 'Annual check-up'],
  [0, 'd1', 11, 45, 'Salome Tsiklauri', 'New patient'],
  [0, 'd2', 10, 30, 'Nika Lomidze', 'Rash'],
  [0, 'd3', 14, 60, 'Tamar Jikia', 'ECG and consultation'],
  [1, 'd1', 9, 30, 'Irakli Chkheidze', 'Blood pressure follow-up'],
  [1, 'd1', 10.5, 30, 'Ana Kvaratskhelia', 'Vaccination'],
  [1, 'd2', 9.5, 45, 'Davit Meladze', 'Mole check'],
  [1, 'd2', 13, 30, 'Nino Abashidze', 'Follow-up'],
  [1, 'd3', 11, 60, 'Zurab Gogoladze', 'Stress test'],
  [2, 'd1', 10, 30, 'Keti Dolidze', 'Sore throat'],
  [2, 'd1', 13.5, 30, 'Levan Shengelia', 'Test results'],
  [2, 'd2', 11, 30, 'Maia Tabidze', 'Eczema'],
  [2, 'd3', 9, 45, 'Otar Iashvili', 'Follow-up'],
  [2, 'd3', 15, 60, 'Lia Chikovani', 'New patient'],
  [3, 'd1', 9.5, 45, 'Sandro Japaridze', 'New patient'],
  [3, 'd2', 14, 30, 'Eka Nozadze', 'Acne review'],
  [3, 'd3', 10.5, 30, 'Vakhtang Orbeliani', 'ECG'],
  [4, 'd1', 12, 30, 'Teona Razmadze', 'Prescription renewal'],
  [4, 'd2', 9, 45, 'Beka Kiknadze', 'Biopsy results'],
  [4, 'd3', 13, 60, 'Nana Ugrekhelidze', 'Echocardiogram'],
];

/** Sample visits for the week that contains `today`, so the demo never opens on an empty page. */
export function seedAppointments(today: string): Appointment[] {
  const week = workWeek(today);
  return ROWS.map(([day, doctorId, time, duration, patient, reason], i) => {
    const date = week[day]!;
    const status: Status = date < today ? (i % 7 === 3 ? 'no-show' : 'completed') : 'booked';
    return { id: `seed-${i}`, doctorId, patient, reason, date, start: time * 60, duration, status };
  });
}
