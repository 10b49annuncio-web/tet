import express from 'express';
import multer from 'multer';
import XLSX from 'xlsx';
import {
  attachAuth,
  hashPassword,
  requireAuth,
  requireRole,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from './auth.js';
import {
  computeTeacherStats,
  createTeacher,
  importParsedConsolidate,
  logAudit,
  refreshSchoolSubmissionProgress,
  sortTeachers,
  transaction,
  usernameCollation,
} from './db.js';
import { parseConsolidateWorkbook } from './excelParser.js';

export function createApp(db, { uploadLimitMb = 15 } = {}) {
  const app = express();

  // Send the HTTP response only after MongoDB commits. The driver can retry the callback.
  function transactionalRoute(handler) {
    return async (req, res) => {
      const response = await transaction(db, async (tx) => {
        let status = 200;
        let body;
        const reply = {
          status(code) {
            status = code;
            return reply;
          },
          json(data) {
            body = data;
            return reply;
          },
        };
        await handler(req, reply, tx);
        return { status, body };
      });
      res.status(response.status).json(response.body);
    };
  }

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: uploadLimitMb * 1024 * 1024 },
  });

  const jsonParser = express.json({ limit: '2mb' });
  app.use((req, res, next) => {
    if (
      req.readableEnded &&
      req.body !== undefined &&
      typeof req.body === 'object' &&
      !Buffer.isBuffer(req.body)
    ) {
      return next();
    }
    return jsonParser(req, res, next);
  });
  app.use(attachAuth);

  function cookieOptions(req) {
    const isHttps =
      Boolean(req.secure) ||
      String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      path: '/',
    };
  }

  const VALID_TET_STATUSES = new Set(['', 'Passed', 'Not Passed', 'Exempted']);
  const VALID_APPLIED_STATUSES = new Set(['', 'Applied', 'Not Applied', 'N/A']);

  function nowIso() {
    return new Date().toISOString();
  }

  function normalizeTetAndApplied(tetPassedStatus, appliedStatus, prevTet = '', prevApplied = '') {
    const nextTet = tetPassedStatus !== undefined ? String(tetPassedStatus).trim() : prevTet;
    if (!VALID_TET_STATUSES.has(nextTet)) {
      throw new Error(`Invalid TET Passed Status: ${nextTet}`);
    }

    let nextApplied = appliedStatus !== undefined ? String(appliedStatus).trim() : prevApplied;
    if (!VALID_APPLIED_STATUSES.has(nextApplied)) {
      throw new Error(`Invalid Applied Status: ${nextApplied}`);
    }

    if (nextTet === '') {
      nextApplied = '';
    } else if (nextTet === 'Passed' || nextTet === 'Exempted') {
      if (appliedStatus === undefined || nextApplied === '' || nextApplied === 'Applied' || nextApplied === 'Not Applied') {
        nextApplied = 'N/A';
      }
    } else if (nextTet === 'Not Passed') {
      if (nextApplied === 'N/A') {
        nextApplied = '';
      }
    }

    return { nextTet, nextApplied };
  }

  function formatSchoolDto(row) {
    if (!row) return null;
    return {
      udiseCode: row.udise_code,
      name: row.name,
      block: row.block,
      educationDistrict: row.education_district,
      schoolType: row.school_type,
      level: row.level,
      submissionStatus: row.submission_status,
      isLocked: Boolean(row.is_locked),
      submittedAt: row.submitted_at,
      submittedBy: row.submitted_by,
      updatedAt: row.updated_at,
    };
  }

  function formatTeacherDto(row) {
    return {
      id: row.id,
      schoolUdise: row.school_udise,
      cadre: row.cadre,
      sourceSheet: row.source_sheet,
      sourceRow: row.source_row,
      name: row.name,
      sex: row.sex,
      designation: row.designation,
      qualification: row.qualification,
      mainSubject: row.main_subject,
      mobile: row.mobile,
      email: row.email,
      dob: row.dob,
      dor: row.dor,
      sheetRemarks: row.sheet_remarks,
      tetPassedStatus: row.tet_passed_status,
      appliedStatus: row.applied_status,
      tetPaper: row.tet_paper,
      tetRemarks: row.tet_remarks,
      isActive: Boolean(row.is_active),
      isCustom: Boolean(row.is_custom),
      updatedBy: row.updated_by,
      updatedAt: row.updated_at,
    };
  }

  // Health & Public Directory for Login Dropdown
  app.get('/api/health', async (_req, res) => {
    const [schools, users, teachers] = await Promise.all([
      db.schools.countDocuments(),
      db.users.countDocuments(),
      db.teachers.countDocuments(),
    ]);
    res.json({ ok: true, timestamp: nowIso(), counts: { schools, users, teachers } });
  });

  app.get('/api/public/schools', async (_req, res) => {
    const rows = await db.schools.find({}, { projection: { udise_code: 1, name: 1, block: 1, level: 1 } }).sort({ block: 1, name: 1 }).toArray();
    res.json({
      schools: rows.map((r) => ({
        udiseCode: r.udise_code,
        name: r.name,
        block: r.block,
        level: r.level,
      })),
    });
  });

  // Authentication
  app.post('/api/auth/login', async (req, res) => {
    const { username, password, expectedRole } = req.body || {};
    const cleanUsername = String(username || '').trim();
    const cleanPassword = String(password || '');
    const udiseOnly = expectedRole === 'school' && !cleanPassword;

    if (udiseOnly && !/^\d{11}$/.test(cleanUsername)) {
      return res.status(400).json({ error: 'Enter an 11-digit UDISE code.' });
    }

    if (!cleanUsername || (!udiseOnly && !cleanPassword)) {
      return res.status(400).json({ error: 'Username / UDISE Code and password are required' });
    }

    const filter = udiseOnly
      ? { username: cleanUsername, role: 'school', school_udise: cleanUsername }
      : { username: cleanUsername };
    const user = await db.users.findOne(filter, { collation: usernameCollation });
    if (udiseOnly && !user) {
      return res.status(401).json({ error: 'No school account found for this UDISE code.' });
    }
    if (!udiseOnly && (!user || !verifyPassword(cleanPassword, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid credentials. Please check your login ID and password.' });
    }

    if (expectedRole && user.role !== expectedRole) {
      return res.status(403).json({
        error: `This account belongs to the ${user.role.toUpperCase()} portal. Please switch login tab.`,
      });
    }

    const token = signSessionToken(user);
    res.cookie(SESSION_COOKIE_NAME, token, {
      ...cookieOptions(req),
      maxAge: 1000 * 60 * 60 * 24 * 7,
    });

    await logAudit(db, {
      actorUsername: user.username,
      actorRole: user.role,
      action: 'LOGIN',
      schoolUdise: user.school_udise,
    });

    return res.json({
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        displayName: user.display_name,
        schoolUdise: user.school_udise,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, cookieOptions(req));
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/change-password', requireAuth, transactionalRoute(async (req, res, db) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }
    const user = await db.users.findOne({ id: req.user.id }, db.options);
    if (!user || !verifyPassword(currentPassword, user.password_hash)) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    await db.users.updateOne({ id: user.id }, { $set: { password_hash: hashPassword(newPassword) } }, db.options);
    await logAudit(db, {
      actorUsername: user.username,
      actorRole: user.role,
      action: 'PASSWORD_CHANGED',
      schoolUdise: user.school_udise,
    });
    res.json({ ok: true });
  }));

  // ==================== SCHOOL ROUTES ====================

  app.get('/api/school/dashboard', requireRole('school'), async (req, res) => {
    const udise = req.user.schoolUdise;
    const school = await db.schools.findOne({ udise_code: udise }, db.options);
    if (!school) return res.status(404).json({ error: 'School not found' });

    const teacherRows = sortTeachers(
      await db.teachers.find({ school_udise: udise }, db.options).toArray()
    );
    const stats = computeTeacherStats(teacherRows);

    res.json({
      school: formatSchoolDto(school),
      teachers: teacherRows.map(formatTeacherDto),
      stats,
    });
  });

  app.patch('/api/school/teachers/:id', requireRole('school'), transactionalRoute(async (req, res, db) => {
    const udise = req.user.schoolUdise;
    const teacherId = Number(req.params.id);
    const school = await db.schools.findOne({ udise_code: udise }, db.options);
    if (!school) return res.status(404).json({ error: 'School not found' });
    if (school.is_locked) {
      return res.status(403).json({ error: 'School submission has been locked by DEO Admin.' });
    }

    const existing = await db.teachers.findOne({ id: teacherId, school_udise: udise }, db.options);
    if (!existing) return res.status(404).json({ error: 'Teacher record not found for your school.' });

    const body = req.body || {};
    let nextTet, nextApplied;
    try {
      ({ nextTet, nextApplied } = normalizeTetAndApplied(
        body.tetPassedStatus,
        body.appliedStatus,
        existing.tet_passed_status,
        existing.applied_status
      ));
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }

    const nextMobile =
      body.mobile !== undefined ? String(body.mobile).replace(/[^\d/\s-]/g, '').trim() : existing.mobile;
    const nextPaper = body.tetPaper !== undefined ? String(body.tetPaper).trim() : existing.tet_paper;
    const nextRemarks = body.tetRemarks !== undefined ? String(body.tetRemarks).trim() : existing.tet_remarks;
    const nextActive = body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active;

    await db.schools.updateOne({ udise_code: udise }, { $inc: { revision: 1 } }, db.options);
    await db.teachers.updateOne(
      { id: teacherId, school_udise: udise },
      { $set: {
        mobile: nextMobile, tet_passed_status: nextTet, applied_status: nextApplied,
        tet_paper: nextPaper, tet_remarks: nextRemarks, is_active: nextActive,
        updated_by: req.user.username, updated_at: nowIso(),
      } },
      db.options
    );

    await refreshSchoolSubmissionProgress(db, udise);

    const updatedTeacher = await db.teachers.findOne({ id: teacherId }, db.options);
    const allTeachers = sortTeachers(await db.teachers.find({ school_udise: udise }, db.options).toArray());
    const updatedSchool = await db.schools.findOne({ udise_code: udise }, db.options);

    res.json({
      teacher: formatTeacherDto(updatedTeacher),
      school: formatSchoolDto(updatedSchool),
      stats: computeTeacherStats(allTeachers),
    });
  }));

  app.post('/api/school/teachers/bulk', requireRole('school'), transactionalRoute(async (req, res, db) => {
    const udise = req.user.schoolUdise;
    const school = await db.schools.findOne({ udise_code: udise }, db.options);
    if (!school) return res.status(404).json({ error: 'School not found' });
    if (school.is_locked) {
      return res.status(403).json({ error: 'School submission has been locked by DEO Admin.' });
    }

    const { teacherIds, tetPassedStatus, appliedStatus } = req.body || {};
    if (!Array.isArray(teacherIds) || teacherIds.length === 0) {
      return res.status(400).json({ error: 'Select at least one teacher.' });
    }

    let nextTet, nextApplied;
    try {
      ({ nextTet, nextApplied } = normalizeTetAndApplied(tetPassedStatus, appliedStatus));
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }

    const now = nowIso();
    await db.schools.updateOne({ udise_code: udise }, { $inc: { revision: 1 } }, db.options);
    await db.teachers.updateMany(
      { id: { $in: teacherIds.map(Number).filter(Number.isSafeInteger) }, school_udise: udise },
      { $set: {
        tet_passed_status: nextTet, applied_status: nextApplied,
        updated_by: req.user.username, updated_at: now,
      } },
      db.options
    );

    await refreshSchoolSubmissionProgress(db, udise);
    const allTeachers = sortTeachers(await db.teachers.find({ school_udise: udise }, db.options).toArray());
    const updatedSchool = await db.schools.findOne({ udise_code: udise }, db.options);

    await logAudit(db, {
      actorUsername: req.user.username,
      actorRole: 'school',
      action: 'BULK_STATUS_UPDATE',
      schoolUdise: udise,
      details: `Updated ${teacherIds.length} teachers to ${nextTet || 'Pending'} / ${nextApplied || 'Pending'}`,
    });

    res.json({
      teachers: allTeachers.map(formatTeacherDto),
      school: formatSchoolDto(updatedSchool),
      stats: computeTeacherStats(allTeachers),
    });
  }));

  app.post('/api/school/teachers', requireRole('school'), transactionalRoute(async (req, res, db) => {
    const udise = req.user.schoolUdise;
    const school = await db.schools.findOne({ udise_code: udise }, db.options);
    if (!school) return res.status(404).json({ error: 'School not found' });
    if (school.is_locked) {
      return res.status(403).json({ error: 'School submission has been locked by DEO Admin.' });
    }

    const {
      name,
      cadre = 'BT',
      designation = 'BT ASST',
      mainSubject = '',
      mobile = '',
      tetPassedStatus = '',
      appliedStatus = '',
      tetPaper = '',
      tetRemarks = '',
    } = req.body || {};

    const cleanName = String(name || '').trim().toUpperCase();
    if (!cleanName) {
      return res.status(400).json({ error: 'Teacher name is required.' });
    }

    let nextTet, nextApplied;
    try {
      ({ nextTet, nextApplied } = normalizeTetAndApplied(tetPassedStatus, appliedStatus));
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }

    const now = nowIso();
    await db.schools.updateOne({ udise_code: udise }, { $inc: { revision: 1 } }, db.options);
    const createdId = await createTeacher(db, {
      school_udise: udise,
      cadre: String(cadre || 'BT').trim(),
      source_sheet: 'CUSTOM',
      source_row: 9999,
      name: cleanName,
      designation: String(designation || '').trim(),
      main_subject: String(mainSubject || '').trim(),
      mobile: String(mobile || '').replace(/[^\d/\s-]/g, '').trim(),
      tet_passed_status: nextTet,
      applied_status: nextApplied,
      tet_paper: String(tetPaper || '').trim(),
      tet_remarks: String(tetRemarks || '').trim(),
      is_custom: 1,
      updated_by: req.user.username,
      updated_at: now,
    });

    await refreshSchoolSubmissionProgress(db, udise);
    await logAudit(db, {
      actorUsername: req.user.username,
      actorRole: 'school',
      action: 'ADD_TEACHER',
      schoolUdise: udise,
      details: `Added ${cleanName} (${cadre})`,
    });

    const allTeachers = sortTeachers(await db.teachers.find({ school_udise: udise }, db.options).toArray());
    const updatedSchool = await db.schools.findOne({ udise_code: udise }, db.options);

    res.status(201).json({
      createdId,
      teachers: allTeachers.map(formatTeacherDto),
      school: formatSchoolDto(updatedSchool),
      stats: computeTeacherStats(allTeachers),
    });
  }));

  app.post('/api/school/submit', requireRole('school'), transactionalRoute(async (req, res, db) => {
    const udise = req.user.schoolUdise;
    const school = await db.schools.findOne({ udise_code: udise }, db.options);
    if (!school) return res.status(404).json({ error: 'School not found' });
    if (school.is_locked) {
      return res.status(403).json({ error: 'School submission is already locked by DEO Admin.' });
    }

    const activeTeachers = await db.teachers.find({ school_udise: udise, is_active: 1 }, db.options).toArray();

    const incomplete = activeTeachers.filter(
      (t) =>
        !t.tet_passed_status ||
        (t.tet_passed_status === 'Not Passed' && t.applied_status !== 'Applied' && t.applied_status !== 'Not Applied')
    );

    if (incomplete.length > 0) {
      return res.status(400).json({
        error: `Please complete TET Passed Status & Applied Status for all active teachers (${incomplete.length} remaining).`,
        incompleteTeachers: incomplete.slice(0, 10).map((t) => t.name),
      });
    }

    const now = nowIso();
    await db.schools.updateOne(
      { udise_code: udise },
      { $set: { submission_status: 'SUBMITTED', submitted_at: now, submitted_by: req.user.username, updated_at: now } },
      db.options
    );

    await logAudit(db, {
      actorUsername: req.user.username,
      actorRole: 'school',
      action: 'SCHOOL_SUBMITTED',
      schoolUdise: udise,
      details: `Submitted ${activeTeachers.length} active teachers to DEO`,
    });

    const updatedSchool = await db.schools.findOne({ udise_code: udise }, db.options);
    res.json({ school: formatSchoolDto(updatedSchool) });
  }));

  app.post('/api/school/reopen', requireRole('school'), transactionalRoute(async (req, res, db) => {
    const udise = req.user.schoolUdise;
    const school = await db.schools.findOne({ udise_code: udise }, db.options);
    if (!school) return res.status(404).json({ error: 'School not found' });
    if (school.is_locked) {
      return res.status(403).json({ error: 'Cannot reopen: locked by DEO Admin.' });
    }

    await db.schools.updateOne(
      { udise_code: udise },
      { $set: { submission_status: 'IN_PROGRESS', updated_at: nowIso() } },
      db.options
    );
    await refreshSchoolSubmissionProgress(db, udise);

    const updatedSchool = await db.schools.findOne({ udise_code: udise }, db.options);
    res.json({ school: formatSchoolDto(updatedSchool) });
  }));

  // ==================== ADMIN ROUTES ====================

  app.get('/api/admin/overview', requireRole('admin'), async (_req, res) => {
    const schoolRows = await db.schools.find().sort({ block: 1, name: 1 }).toArray();
    const teacherRows = await db.teachers.find().toArray();

    const teachersBySchool = new Map();
    for (const t of teacherRows) {
      if (!teachersBySchool.has(t.school_udise)) teachersBySchool.set(t.school_udise, []);
      teachersBySchool.get(t.school_udise).push(t);
    }

    const schoolsWithStats = schoolRows.map((s) => {
      const list = teachersBySchool.get(s.udise_code) || [];
      const stats = computeTeacherStats(list);
      return {
        ...formatSchoolDto(s),
        stats,
      };
    });

    const districtStats = computeTeacherStats(teacherRows);
    const summary = {
      totalSchools: schoolsWithStats.length,
      submittedSchools: schoolsWithStats.filter((s) => s.submissionStatus === 'SUBMITTED').length,
      inProgressSchools: schoolsWithStats.filter((s) => s.submissionStatus === 'IN_PROGRESS').length,
      pendingSchools: schoolsWithStats.filter((s) => s.submissionStatus === 'PENDING').length,
      lockedSchools: schoolsWithStats.filter((s) => s.isLocked).length,
      ...districtStats,
    };

    // Block-wise breakdown
    const blocksMap = new Map();
    for (const s of schoolsWithStats) {
      if (!blocksMap.has(s.block)) {
        blocksMap.set(s.block, {
          block: s.block,
          schoolsCount: 0,
          submittedSchools: 0,
          totalActive: 0,
          completedCount: 0,
          passed: 0,
          notPassed: 0,
          exempted: 0,
          notPassedApplied: 0,
          notPassedNotApplied: 0,
          pendingTet: 0,
        });
      }
      const b = blocksMap.get(s.block);
      b.schoolsCount += 1;
      if (s.submissionStatus === 'SUBMITTED') b.submittedSchools += 1;
      b.totalActive += s.stats.totalActive;
      b.completedCount += s.stats.completedCount;
      b.passed += s.stats.passed;
      b.notPassed += s.stats.notPassed;
      b.exempted += s.stats.exempted;
      b.notPassedApplied += s.stats.notPassedApplied;
      b.notPassedNotApplied += s.stats.notPassedNotApplied;
      b.pendingTet += s.stats.pendingTet;
    }

    // Cadre-wise breakdown
    const cadresMap = new Map();
    for (const t of teacherRows) {
      if (t.is_active !== 1) continue;
      if (!cadresMap.has(t.cadre)) {
        cadresMap.set(t.cadre, []);
      }
      cadresMap.get(t.cadre).push(t);
    }
    const cadres = Array.from(cadresMap.entries()).map(([cadre, list]) => ({
      cadre,
      ...computeTeacherStats(list),
    }));

    const recentLogs = (await db.audit.find().sort({ id: -1 }).limit(20).toArray())
      .map((l) => ({
        id: l.id,
        actorUsername: l.actor_username,
        actorRole: l.actor_role,
        action: l.action,
        schoolUdise: l.school_udise,
        details: l.details,
        createdAt: l.created_at,
      }));

    res.json({
      summary,
      blocks: Array.from(blocksMap.values()).sort((a, b) => a.block.localeCompare(b.block)),
      cadres,
      schools: schoolsWithStats,
      recentLogs,
    });
  });

  app.get('/api/admin/schools/:udise', requireRole('admin'), async (req, res) => {
    const udise = req.params.udise;
    const school = await db.schools.findOne({ udise_code: udise }, db.options);
    if (!school) return res.status(404).json({ error: 'School not found' });

    const teachers = sortTeachers(await db.teachers.find({ school_udise: udise }, db.options).toArray());
    res.json({
      school: formatSchoolDto(school),
      teachers: teachers.map(formatTeacherDto),
      stats: computeTeacherStats(teachers),
    });
  });

  app.patch('/api/admin/teachers/:id', requireRole('admin'), transactionalRoute(async (req, res, db) => {
    const teacherId = Number(req.params.id);
    const existing = await db.teachers.findOne({ id: teacherId }, db.options);
    if (!existing) return res.status(404).json({ error: 'Teacher not found' });
    await db.schools.updateOne({ udise_code: existing.school_udise }, { $inc: { revision: 1 } }, db.options);

    const body = req.body || {};
    let nextTet, nextApplied;
    try {
      ({ nextTet, nextApplied } = normalizeTetAndApplied(
        body.tetPassedStatus,
        body.appliedStatus,
        existing.tet_passed_status,
        existing.applied_status
      ));
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }

    const nextName = body.name !== undefined ? String(body.name).trim().toUpperCase() : existing.name;
    const nextMobile =
      body.mobile !== undefined ? String(body.mobile).replace(/[^\d/\s-]/g, '').trim() : existing.mobile;
    const nextPaper = body.tetPaper !== undefined ? String(body.tetPaper).trim() : existing.tet_paper;
    const nextRemarks = body.tetRemarks !== undefined ? String(body.tetRemarks).trim() : existing.tet_remarks;
    const nextActive = body.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active;

    await db.teachers.updateOne(
      { id: teacherId },
      { $set: {
        name: nextName, mobile: nextMobile, tet_passed_status: nextTet, applied_status: nextApplied,
        tet_paper: nextPaper, tet_remarks: nextRemarks, is_active: nextActive,
        updated_by: req.user.username, updated_at: nowIso(),
      } },
      db.options
    );

    await refreshSchoolSubmissionProgress(db, existing.school_udise);
    const updated = await db.teachers.findOne({ id: teacherId }, db.options);
    const allTeachers = sortTeachers(
      await db.teachers.find({ school_udise: existing.school_udise }, db.options).toArray()
    );
    const school = await db.schools.findOne({ udise_code: existing.school_udise }, db.options);

    res.json({
      teacher: formatTeacherDto(updated),
      school: formatSchoolDto(school),
      stats: computeTeacherStats(allTeachers),
    });
  }));

  app.post('/api/admin/schools/:udise/lock', requireRole('admin'), transactionalRoute(async (req, res, db) => {
    const udise = req.params.udise;
    const { locked } = req.body || {};
    const nextLocked = locked === false ? 0 : 1;
    await db.schools.updateOne(
      { udise_code: udise },
      { $set: { is_locked: nextLocked, updated_at: nowIso() } },
      db.options
    );
    await logAudit(db, {
      actorUsername: req.user.username,
      actorRole: 'admin',
      action: nextLocked ? 'SCHOOL_LOCKED' : 'SCHOOL_UNLOCKED',
      schoolUdise: udise,
    });
    const school = await db.schools.findOne({ udise_code: udise }, db.options);
    res.json({ school: formatSchoolDto(school) });
  }));

  app.post('/api/admin/schools/:udise/reset-password', requireRole('admin'), transactionalRoute(async (req, res, db) => {
    const udise = req.params.udise;
    const newPassword = String(req.body?.newPassword || 'school@123').trim();
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    const user = await db.users.findOne({ school_udise: udise, role: 'school' }, db.options);
    if (!user) return res.status(404).json({ error: 'School login account not found.' });

    await db.users.updateOne({ id: user.id }, { $set: { password_hash: hashPassword(newPassword) } }, db.options);
    await logAudit(db, {
      actorUsername: req.user.username,
      actorRole: 'admin',
      action: 'SCHOOL_PASSWORD_RESET',
      schoolUdise: udise,
    });
    res.json({ ok: true, username: user.username });
  }));

  async function buildReportData(query) {
    const {
      udise = 'ALL',
      block = 'ALL',
      cadre = 'ALL',
      status = 'ALL',
      includeInactive = '0',
    } = query || {};

    const filter = {};
    if (udise && udise !== 'ALL') filter.udise_code = typeof udise === 'string' ? udise : null;
    if (block && block !== 'ALL') filter.block = typeof block === 'string' ? block : null;

    const schools = await db.schools.find(filter).sort({ block: 1, name: 1 }).toArray();
    const teacherRows = await db.teachers.find({
      school_udise: { $in: schools.map((school) => school.udise_code) },
    }).toArray();

    const teachersBySchool = new Map();
    for (const t of teacherRows) {
      if (!teachersBySchool.has(t.school_udise)) teachersBySchool.set(t.school_udise, []);
      teachersBySchool.get(t.school_udise).push(t);
    }

    const reportSchools = schools
      .map((s) => {
        let list = sortTeachers(teachersBySchool.get(s.udise_code) || []);
        if (includeInactive !== '1') {
          list = list.filter((t) => t.is_active === 1);
        }
        if (cadre && cadre !== 'ALL') {
          if (cadre === 'TET_CORE') {
            list = list.filter((t) => t.cadre === 'BT' || t.cadre === 'SEC GRADE');
          } else {
            list = list.filter((t) => t.cadre === cadre);
          }
        }
        if (status && status !== 'ALL') {
          if (status === 'Passed') list = list.filter((t) => t.tet_passed_status === 'Passed');
          else if (status === 'Not Passed') list = list.filter((t) => t.tet_passed_status === 'Not Passed');
          else if (status === 'Exempted') list = list.filter((t) => t.tet_passed_status === 'Exempted');
          else if (status === 'Pending') list = list.filter((t) => !t.tet_passed_status);
          else if (status === 'Applied')
            list = list.filter((t) => t.tet_passed_status === 'Not Passed' && t.applied_status === 'Applied');
          else if (status === 'Not Applied')
            list = list.filter((t) => t.tet_passed_status === 'Not Passed' && t.applied_status === 'Not Applied');
        }

        return {
          udiseCode: s.udise_code,
          name: s.name,
          block: s.block,
          level: s.level,
          submissionStatus: s.submission_status,
          submittedAt: s.submitted_at,
          teachers: list.map((t, index) => ({
            slNo: index + 1,
            id: t.id,
            name: t.name,
            designation: t.designation,
            cadre: t.cadre,
            mobile: t.mobile,
            tetPassedStatus: t.tet_passed_status,
            appliedStatus: t.applied_status,
            tetPaper: t.tet_paper,
            tetRemarks: t.tet_remarks,
            isActive: Boolean(t.is_active),
          })),
        };
      })
      .filter((s) => udise !== 'ALL' || s.teachers.length > 0);

    const isAllSchoolsReport = udise === 'ALL' && (!block || block === 'ALL');

    return {
      title: 'TET INFORMATION SYSTEM',
      subtitle: 'DISTRICT EDUCATIONAL OFFICE MARTHANDAM (Secondary)',
      generatedAt: nowIso(),
      isAllSchoolsReport,
      schools: reportSchools,
    };
  }

  app.get('/api/admin/report', requireRole('admin'), async (req, res) => {
    res.json(await buildReportData(req.query));
  });

  // Also allow a school to preview its own report in the exact format
  app.get('/api/school/report', requireRole('school'), async (req, res) => {
    res.json(await buildReportData({ ...req.query, udise: req.user.schoolUdise }));
  });

  app.get('/api/admin/export-excel', requireRole('admin'), async (req, res) => {
    const mode = req.query.mode === 'consolidated' ? 'consolidated' : 'format';
    const report = await buildReportData(req.query);

    const wb = XLSX.utils.book_new();

    if (mode === 'consolidated') {
      const aoa = [
        ['TET INFORMATION SYSTEM'],
        ['DISTRICT EDUCATIONAL OFFICE MARTHANDAM (Secondary)'],
        [],
        [
          'Sl.No.',
          'Block',
          'UDISE Code',
          'School Name',
          'Cadre',
          'Designation',
          'Name of the Teacher',
          'Mobile No.',
          'TET Passed Status',
          'Applied Status',
          'Remarks',
        ],
      ];
      let sl = 1;
      for (const sc of report.schools) {
        for (const t of sc.teachers) {
          aoa.push([
            sl++,
            sc.block,
            sc.udiseCode,
            sc.name,
            t.cadre,
            t.designation,
            t.name,
            t.mobile || '',
            t.tetPassedStatus || 'Pending',
            t.appliedStatus || (t.tetPassedStatus === 'Not Passed' ? 'Pending' : ''),
            t.tetRemarks || '',
          ]);
        }
      }
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = [
        { wch: 8 },
        { wch: 15 },
        { wch: 14 },
        { wch: 32 },
        { wch: 13 },
        { wch: 18 },
        { wch: 28 },
        { wch: 15 },
        { wch: 18 },
        { wch: 16 },
        { wch: 24 },
      ];
      XLSX.utils.book_append_sheet(wb, ws, 'TET Consolidated');
    } else if (report.isAllSchoolsReport) {
      // All-schools combined TET Information sheet with School Name column and no top school banner
      const aoa = [
        ['TET INFORMATION SYSTEM'],
        ['DISTRICT EDUCATIONAL OFFICE MARTHANDAM (Secondary)'],
        [],
        ['Sl.No.', 'Name of the Teacher', 'Mobile No.', 'TET Passed Status', 'Applied Status', 'School Name'],
      ];
      let sl = 1;
      for (const sc of report.schools) {
        for (const t of sc.teachers) {
          aoa.push([
            sl++,
            t.name,
            t.mobile || '',
            t.tetPassedStatus || '',
            t.appliedStatus || '',
            sc.name,
          ]);
        }
      }
      if (sl === 1) {
        aoa.push(['', 'No matching teachers', '', '', '', '']);
      }
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
      ];
      ws['!cols'] = [{ wch: 9 }, { wch: 32 }, { wch: 16 }, { wch: 20 }, { wch: 18 }, { wch: 34 }];
      XLSX.utils.book_append_sheet(wb, ws, 'TET Information');
    } else {
      // TET Information Format stacked per school (single school or block proforma)
      const aoa = [
        ['TET INFORMATION SYSTEM'],
        ['DISTRICT EDUCATIONAL OFFICE MARTHANDAM (Secondary)'],
        [],
      ];
      for (const sc of report.schools) {
        aoa.push([`School Name : ${sc.name}`]);
        aoa.push(['Sl.No.', 'Name of the Teacher', 'Mobile No.', 'TET Passed Status', 'Applied Status']);
        if (sc.teachers.length === 0) {
          aoa.push(['', 'No matching teachers', '', '', '']);
        } else {
          for (const t of sc.teachers) {
            aoa.push([
              t.slNo,
              t.name,
              t.mobile || '',
              t.tetPassedStatus || '',
              t.appliedStatus || '',
            ]);
          }
        }
        aoa.push([]);
      }
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 4 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 4 } },
      ];
      ws['!cols'] = [{ wch: 9 }, { wch: 34 }, { wch: 16 }, { wch: 20 }, { wch: 18 }];
      XLSX.utils.book_append_sheet(wb, ws, 'TET Information');
    }

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const fname =
      report.schools.length === 1
        ? `TET_Info_${report.schools[0].name.replace(/[^a-zA-Z0-9]+/g, '_')}.xlsx`
        : `TET_Information_Marthandam_${mode}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fname}"`);
    res.send(buffer);
  });

  app.post('/api/admin/upload-consolidate', requireRole('admin'), upload.single('file'), async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select an Excel (.xlsx) file.' });
    }
    const mode = req.body?.mode === 'replace' ? 'replace' : 'merge';
    try {
      const parsed = parseConsolidateWorkbook(req.file.buffer);
      if (parsed.teachers.length === 0) {
        return res.status(400).json({
          error: 'No teacher records were found in the uploaded workbook. Verify sheet names (HSS HM, HS HM, PG, BT, SEC GRADE, SPL TEACHER).',
        });
      }
      const stats = await importParsedConsolidate(db, parsed, {
        mode,
        actorUsername: req.user.username,
        actorRole: 'admin',
      });
      res.json({ ok: true, ...stats });
    } catch (err) {
      res.status(400).json({ error: `Failed to parse Excel workbook: ${err.message}` });
    }
  });
  app.use((error, _req, res, next) => {
    if (!(error instanceof multer.MulterError) || error.code !== 'LIMIT_FILE_SIZE') return next(error);
    res.status(413).json({ error: `Excel files must be ${uploadLimitMb} MB or smaller.` });
  });

  app.use((error, _req, res, _next) => {
    console.error('Unhandled API error:', error);
    if (res.headersSent) return;
    res.status(500).json({ error: error?.message || 'Internal server error' });
  });

  return app;
}
