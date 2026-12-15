CREATE TABLE IF NOT EXISTS doctors (
    id        integer PRIMARY KEY,
    name      text NOT NULL,
    specialty text NOT NULL
);

CREATE TABLE IF NOT EXISTS visits (
    id        integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    doctor_id integer NOT NULL REFERENCES doctors (id),
    patient   text NOT NULL CHECK (patient <> ''),
    reason    text NOT NULL DEFAULT '',
    date      date NOT NULL,
    start     integer NOT NULL,  -- minutes after midnight, clinic time
    duration  integer NOT NULL CHECK (duration > 0),
    status    text NOT NULL DEFAULT 'booked'
        CHECK (status IN ('booked', 'arrived', 'completed', 'no-show', 'cancelled')),

    -- Two receptionists can press "Book" at the same moment. A check in Python would let both
    -- through, so the database itself refuses a second visit in the same time for the same doctor.
    -- Ranges are half-open: 10:00-10:30 and 10:30-11:00 do not overlap.
    -- The doctor is written as a one-number range because that works without the btree_gist extension.
    CONSTRAINT no_double_booking EXCLUDE USING gist (
        int4range(doctor_id, doctor_id, '[]') WITH &&,
        tsrange(
            date + start * interval '1 minute',
            date + (start + duration) * interval '1 minute'
        ) WITH &&
    ) WHERE (status <> 'cancelled')
);

CREATE INDEX IF NOT EXISTS visits_date ON visits (date);

-- Made-up doctors, the same three as in the React app.
INSERT INTO doctors (id, name, specialty) VALUES
    (1, 'Dr. Mariam Beridze', 'Family medicine'),
    (2, 'Dr. Luka Kapanadze', 'Dermatology'),
    (3, 'Dr. Elene Gelashvili', 'Cardiology')
ON CONFLICT (id) DO NOTHING;
