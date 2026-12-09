CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  program TEXT NOT NULL DEFAULT '',
  semester INTEGER NOT NULL DEFAULT 1,
  section TEXT NOT NULL DEFAULT '',
  roll_no TEXT NOT NULL DEFAULT '',
  program_credits INTEGER NOT NULL DEFAULT 160,
  attendance_threshold REAL NOT NULL DEFAULT 75,
  condonation_threshold REAL,
  has_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  credits REAL NOT NULL DEFAULT 3,
  grade TEXT NOT NULL DEFAULT '',
  internal REAL NOT NULL DEFAULT 0,
  max_internal REAL NOT NULL DEFAULT 50,
  color TEXT NOT NULL DEFAULT '#8b5cf6',
  faculty TEXT NOT NULL DEFAULT '',
  attendance_threshold REAL,
  base_attended INTEGER NOT NULL DEFAULT 0,
  base_total INTEGER NOT NULL DEFAULT 0,
  UNIQUE (user_id, code)
);

CREATE TABLE attendance_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent'))
);
CREATE INDEX idx_attendance_subject_date ON attendance_records (subject_id, date);

CREATE TABLE semesters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sem INTEGER NOT NULL,
  credits REAL NOT NULL,
  sgpa REAL NOT NULL,
  UNIQUE (user_id, sem)
);

CREATE TABLE assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due TEXT NOT NULL,
  weight REAL NOT NULL DEFAULT 5,
  submitted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  time TEXT NOT NULL DEFAULT '10:00',
  hall TEXT NOT NULL DEFAULT ''
);

CREATE TABLE timetable_slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  day TEXT NOT NULL CHECK (day IN ('Mon','Tue','Wed','Thu','Fri','Sat')),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  room TEXT NOT NULL DEFAULT ''
);

CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_subjects_user ON subjects (user_id);
CREATE INDEX idx_records_user ON attendance_records (user_id);
CREATE INDEX idx_assignments_user ON assignments (user_id);
CREATE INDEX idx_exams_user ON exams (user_id);
CREATE INDEX idx_slots_user ON timetable_slots (user_id);
CREATE INDEX idx_tasks_user ON tasks (user_id);
CREATE INDEX idx_semesters_user ON semesters (user_id);
