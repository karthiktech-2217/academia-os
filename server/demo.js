// Sample data generator. Everything is relative to "today" so deadlines never go stale.
// Loaded only when the user explicitly asks, and the UI labels the account "Sample data".

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function buildDemo(today) {
  const subjects = [
    { code: 'CS501', name: 'Data Structures & Algorithms', credits: 4, grade: 'A+', internal: 43, maxInternal: 50, color: '#8b5cf6', faculty: 'Dr. R. Menon', baseAttended: 22, baseTotal: 26 },
    { code: 'CS502', name: 'Database Systems', credits: 4, grade: 'A', internal: 40, maxInternal: 50, color: '#3b82f6', faculty: 'Prof. S. Iyer', baseAttended: 19, baseTotal: 26 },
    { code: 'CS503', name: 'Operating Systems', credits: 3, grade: 'B+', internal: 33, maxInternal: 50, color: '#06b6d4', faculty: 'Dr. K. Rao', baseAttended: 15, baseTotal: 22 },
    { code: 'CS504', name: 'Computer Networks', credits: 3, grade: 'B', internal: 29, maxInternal: 50, color: '#f59e0b', faculty: 'Prof. A. Nair', baseAttended: 12, baseTotal: 22 },
    { code: 'MA501', name: 'Probability & Statistics', credits: 3, grade: 'A', internal: 41, maxInternal: 50, color: '#10b981', faculty: 'Dr. P. Gupta', baseAttended: 22, baseTotal: 26 },
    { code: 'CS505', name: 'Web Engineering Lab', credits: 2, grade: 'O', internal: 46, maxInternal: 50, color: '#ec4899', faculty: 'Ms. L. Joseph', baseAttended: 6, baseTotal: 8 },
  ];

  const slotDefs = [
    ['Mon', '09:00', '10:00', 'CS501', 'A-101'], ['Mon', '10:00', '11:00', 'CS502', 'C-204'],
    ['Mon', '11:15', '12:15', 'MA501', 'B-310'], ['Mon', '14:00', '16:00', 'CS505', 'LAB-2'],
    ['Tue', '09:00', '10:00', 'CS503', 'A-102'], ['Tue', '10:00', '11:00', 'CS501', 'A-101'],
    ['Tue', '13:15', '14:15', 'CS504', 'C-201'],
    ['Wed', '09:00', '10:00', 'CS502', 'C-204'], ['Wed', '11:15', '12:15', 'CS503', 'A-102'],
    ['Wed', '14:00', '15:00', 'MA501', 'B-310'],
    ['Thu', '10:00', '11:00', 'CS504', 'C-201'], ['Thu', '11:15', '12:15', 'CS501', 'A-101'],
    ['Thu', '14:00', '16:00', 'CS505', 'LAB-2'],
    ['Fri', '09:00', '10:00', 'MA501', 'B-310'], ['Fri', '10:00', '11:00', 'CS503', 'A-102'],
    ['Fri', '13:15', '14:15', 'CS502', 'C-204'],
  ];
  const slots = slotDefs.map(([day, startTime, endTime, code, room]) => ({ day, startTime, endTime, code, room }));

  // Deterministic attendance for the 14 days before today, following the timetable.
  // About one class in six is marked absent so trends and warnings have something real to show.
  const records = [];
  let counter = 0;
  for (let back = 14; back >= 1; back -= 1) {
    const day = addDays(today, -back);
    for (const s of slots.filter((x) => x.day === DAY_NAMES[day.getDay()])) {
      counter += 1;
      records.push({ code: s.code, date: iso(day), status: counter % 6 === 0 ? 'absent' : 'present' });
    }
  }

  const due = (n, code, title, weight, submitted = false) => ({ code, title, weight, submitted, due: `${iso(addDays(today, n))}T23:59:00` });
  const assignments = [
    due(-2, 'CS503', 'Process scheduling simulator', 10, true),
    due(2, 'CS501', 'Red-Black tree implementation', 10),
    due(4, 'CS502', 'ER diagram and normalization case study', 5),
    due(6, 'CS504', 'Subnetting lab report', 5),
    due(9, 'MA501', 'Hypothesis testing problem set', 5),
  ];

  const exams = [
    { code: 'CS502', date: iso(addDays(today, 12)), time: '10:00', hall: 'Block C, Hall 204' },
    { code: 'CS501', date: iso(addDays(today, 15)), time: '14:00', hall: 'Block A, Hall 101' },
    { code: 'MA501', date: iso(addDays(today, 18)), time: '10:00', hall: 'Block B, Hall 310' },
  ];

  return {
    profile: { program: 'B.Tech Computer Science', semester: 5, section: 'A', programCredits: 160 },
    subjects,
    records,
    slots,
    assignments,
    exams,
    semesters: [
      { sem: 1, credits: 20, sgpa: 7.6 },
      { sem: 2, credits: 22, sgpa: 8.0 },
      { sem: 3, credits: 22, sgpa: 8.2 },
      { sem: 4, credits: 22, sgpa: 8.5 },
    ],
  };
}
