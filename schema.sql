-- Clinic core schema, RLS policies and bucket guidance.
-- Run in Supabase SQL editor.

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  email TEXT,
  dob DATE,
  gender TEXT CHECK (gender IN ('Male','Female','Other')),
  blood_group TEXT,
  address TEXT,
  is_doctor BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day_of_week INT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  slot_type TEXT DEFAULT 'regular',
  max_patients INT DEFAULT 1,
  is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS blocked_dates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocked_date DATE UNIQUE NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id TEXT UNIQUE NOT NULL,
  patient_id UUID REFERENCES profiles(id),
  slot_id UUID REFERENCES slots(id),
  appt_date DATE NOT NULL,
  appt_time TIME NOT NULL,
  type TEXT DEFAULT 'regular',
  status TEXT DEFAULT 'booked',
  symptoms TEXT,
  fee NUMERIC(10,2) NOT NULL,
  payment_status TEXT DEFAULT 'pending',
  payment_method TEXT,
  payment_ref TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id TEXT UNIQUE NOT NULL,
  appointment_id UUID REFERENCES appointments(id),
  patient_id UUID REFERENCES profiles(id),
  diagnosis TEXT NOT NULL,
  chief_complaint TEXT,
  vitals JSONB,
  medicines JSONB NOT NULL,
  advice TEXT,
  follow_up_date DATE,
  follow_up_note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID REFERENCES profiles(id),
  appt_id UUID REFERENCES appointments(id),
  report_name TEXT NOT NULL,
  report_type TEXT,
  file_path TEXT NOT NULL,
  uploaded_by TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID REFERENCES appointments(id),
  patient_id UUID REFERENCES profiles(id),
  amount NUMERIC(10,2) NOT NULL,
  method TEXT,
  status TEXT DEFAULT 'pending',
  receipt_path TEXT,
  verified_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS clinic_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_name TEXT,
  doctor_name TEXT,
  specialisation TEXT,
  degree TEXT,
  reg_no TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  consultation_fee NUMERIC(10,2),
  followup_fee NUMERIC(10,2),
  upi_id TEXT,
  timings TEXT,
  logo_url TEXT,
  about TEXT
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY patient_own_profile ON profiles FOR ALL USING (auth.uid() = id);
CREATE POLICY patient_own_appts ON appointments FOR ALL USING (patient_id = auth.uid());
CREATE POLICY patient_read_rx ON prescriptions FOR SELECT USING (patient_id = auth.uid());
CREATE POLICY patient_own_reports ON reports FOR ALL USING (patient_id = auth.uid());
CREATE POLICY patient_own_payments ON payments FOR ALL USING (patient_id = auth.uid());
CREATE POLICY public_read_slots ON slots FOR SELECT USING (TRUE);
CREATE POLICY public_read_settings ON clinic_settings FOR SELECT USING (TRUE);
