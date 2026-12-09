import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
import { hashPassword, setSessionSecret } from './auth.js';
import { parseConsolidateWorkbook } from './excelParser.js';

function findDefaultExcelPath() {
  const candidates = [
    path.resolve(process.cwd(), 'data', 'govt-consolidate.xlsx'),
    fileURLToPath(new URL('../data/govt-consolidate.xlsx', import.meta.url)),
  ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

export const usernameCollation = { locale: 'en', strength: 2 };

async function ensureIndexSafe(collection, keys, options = {}) {
  try {
    await collection.createIndex(keys, options);
  } catch (err) {
    // Ignore pre-existing index specification conflicts (codes 85/86) on existing Atlas collections
    if (err?.code === 85 || err?.code === 86) return;
    throw err;
  }
}

export async function getDb() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error('Set MONGODB_URI in the server environment or .env file.');
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
    minPoolSize: 0,
  });
  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DB?.trim() || 'tet_information');
    const db = {
      client,
      schools: database.collection('schools'),
      users: database.collection('users'),
      teachers: database.collection('teachers'),
      audit: database.collection('audit_logs'),
      counters: database.collection('counters'),
      settings: database.collection('app_settings'),
      options: {},
    };
    await Promise.all([
      ensureIndexSafe(db.schools, { udise_code: 1 }, { unique: true }),
      ensureIndexSafe(db.schools, { block: 1, name: 1 }),
      ensureIndexSafe(db.users, { username: 1 }, { unique: true, collation: usernameCollation }),
      ensureIndexSafe(db.users, { id: 1 }, { unique: true }),
      ensureIndexSafe(db.users, { school_udise: 1, role: 1 }),
      ensureIndexSafe(db.teachers, { id: 1 }, { unique: true }),
      ensureIndexSafe(db.teachers, { school_udise: 1, cadre: 1 }),
      ensureIndexSafe(db.audit, { id: 1 }, { unique: true }),
    ]);
    return db;
  } catch (error) {
    await client.close().catch(() => {});
    throw error;
  }
}

export async function ensureRuntimeSessionSecret(db) {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) {
    setSessionSecret(envSecret);
    return envSecret;
  }
  const doc = await db.settings.findOneAndUpdate(
    { _id: 'session_secret' },
    {
      $setOnInsert: {
        value: crypto.randomBytes(32).toString('hex'),
        created_at: new Date().toISOString(),
      },
    },
    { upsert: true, returnDocument: 'after' }
  );
  setSessionSecret(doc.value);
  return doc.value;
}

export function transaction(db, work) {
  return db.client.withSession((session) =>
    session.withTransaction(() => work({ ...db, options: { session } }))
  );
}

async function reserveIds(db, collection, count = 1) {
  const counter = await db.counters.findOneAndUpdate(
    { _id: collection },
    { $inc: { value: count } },
    { ...db.options, upsert: true, returnDocument: 'after' }
  );
  return counter.value - count + 1;
}

export async function createTeacher(db, fields) {
  const id = await reserveIds(db, 'teachers');
  await db.teachers.insertOne(teacherDocument({ ...fields, id }), db.options);
  return id;
}

function teacherDocument(fields) {
  return {
    sex: '',
    qualification: '',
    designation: '',
    main_subject: '',
    mobile: '',
    email: '',
    dob: '',
    dor: '',
    sheet_remarks: '',
    tet_passed_status: '',
    applied_status: '',
    tet_paper: '',
    tet_remarks: '',
    is_active: 1,
    is_custom: 0,
    ...fields,
  };
}

export async function logAudit(db, { actorUsername, actorRole, action, schoolUdise = null, details = '' }) {
  const id = await reserveIds(db, 'audit_logs');
  await db.audit.insertOne(
    {
      id,
      actor_username: actorUsername,
      actor_role: actorRole,
      action,
      school_udise: schoolUdise,
      details,
      created_at: new Date().toISOString(),
    },
    db.options
  );
}

async function ensureUser(db, fields) {
  const filter = { username: fields.username };
  const options = { ...db.options, collation: usernameCollation };
  if (await db.users.findOne(filter, options)) return;
  const id = await reserveIds(db, 'users');
  await db.users.updateOne(filter, { $setOnInsert: { id, ...fields } }, { ...options, upsert: true });
}

export async function seedInitialDataIfEmpty(db, { loadWorkbook = true } = {}) {
  const excelPath = findDefaultExcelPath();
  const [adminExists, schoolExists] = await Promise.all([
    db.users.findOne({ username: 'admin' }, { collation: usernameCollation, projection: { _id: 1 } }),
    db.schools.findOne({}, { projection: { _id: 1 } }),
  ]);

  if (adminExists && (!loadWorkbook || !fs.existsSync(excelPath) || schoolExists)) {
    return;
  }

  try {
    await transaction(db, async (tx) => {
      await ensureUser(tx, {
        username: 'admin',
        role: 'admin',
        display_name: 'DEO Marthandam (Secondary)',
        school_udise: null,
        password_hash: hashPassword('deo@2026'),
        created_at: new Date().toISOString(),
      });
      if (loadWorkbook && fs.existsSync(excelPath) && !(await tx.schools.findOne({}, tx.options))) {
        await importWorkbook(tx, parseConsolidateWorkbook(excelPath), {
          mode: 'replace',
          actorUsername: 'system',
          actorRole: 'admin',
        });
      }
    });
  } catch (err) {
    // Handle concurrent cold-start seed race cleanly if another instance already seeded
    const [nowAdmin, nowSchool] = await Promise.all([
      db.users.findOne({ username: 'admin' }, { collation: usernameCollation, projection: { _id: 1 } }),
      db.schools.findOne({}, { projection: { _id: 1 } }),
    ]);
    if (nowAdmin && (!loadWorkbook || !fs.existsSync(excelPath) || nowSchool)) {
      return;
    }
    throw err;
  }
}

export function importParsedConsolidate(db, parsed, options = {}) {
  return transaction(db, (tx) => importWorkbook(tx, parsed, options));
}

async function importWorkbook(db, parsed, { mode = 'merge', actorUsername = 'admin', actorRole = 'admin' }) {
  const now = new Date().toISOString();
  const defaultSchoolPassHash = hashPassword('school@123');

  if (parsed.schools.length) {
    const schoolOps = parsed.schools.map((school) => ({
      updateOne: {
        filter: { udise_code: school.udiseCode },
        update: {
          $set: {
            name: school.name,
            block: school.block,
            education_district: school.educationDistrict,
            school_type: school.schoolType,
            level: school.level,
            updated_at: now,
          },
          $setOnInsert: {
            submission_status: 'PENDING',
            is_locked: 0,
            submitted_at: null,
            submitted_by: null,
          },
        },
        upsert: true,
      },
    }));
    await db.schools.bulkWrite(schoolOps, db.options);

    const existingUsers = await db.users
      .find({}, { ...db.options, projection: { username: 1 } })
      .toArray();
    const existingSet = new Set(existingUsers.map((u) => String(u.username || '').toLowerCase()));
    const missingSchools = parsed.schools.filter((s) => !existingSet.has(s.udiseCode.toLowerCase()));

    if (missingSchools.length) {
      const firstUserId = await reserveIds(db, 'users', missingSchools.length);
      const userOps = missingSchools.map((school, idx) => ({
        updateOne: {
          filter: { username: school.udiseCode },
          update: {
            $setOnInsert: {
              id: firstUserId + idx,
              username: school.udiseCode,
              role: 'school',
              display_name: school.name,
              school_udise: school.udiseCode,
              password_hash: defaultSchoolPassHash,
              created_at: now,
            },
          },
          upsert: true,
          collation: usernameCollation,
        },
      }));
      await db.users.bulkWrite(userOps, db.options);
    }
  }

  if (mode === 'replace') await db.teachers.deleteMany({}, db.options);

  const existing = mode === 'merge' ? await db.teachers.find({}, db.options).sort({ id: 1 }).toArray() : [];
  const teacherKey = (school, cadre, name) => JSON.stringify([school, cadre, name.trim().toUpperCase()]);
  const teachersByKey = new Map();
  for (const teacher of existing) {
    const key = teacherKey(teacher.school_udise, teacher.cadre, teacher.name);
    if (!teachersByKey.has(key)) teachersByKey.set(key, teacher);
  }

  let inserted = 0;
  let updated = 0;
  const firstId = parsed.teachers.length ? await reserveIds(db, 'teachers', parsed.teachers.length) : 0;
  const operations = [];
  for (const teacher of parsed.teachers) {
    const key = teacherKey(teacher.schoolUdise, teacher.cadre, teacher.name);
    const previous = teachersByKey.get(key);
    const metadata = {
      source_row: teacher.sourceRow,
      sex: teacher.sex,
      designation: teacher.designation,
      qualification: teacher.qualification,
      main_subject: teacher.mainSubject,
      email: teacher.email,
      dob: teacher.dob,
      dor: teacher.dor,
      sheet_remarks: teacher.sheetRemarks,
      mobile: previous?.mobile?.trim() ? previous.mobile : teacher.mobile,
      updated_at: now,
    };
    if (previous) {
      operations.push({ updateOne: { filter: { id: previous.id }, update: { $set: metadata } } });
      Object.assign(previous, metadata);
      updated++;
    } else {
      const document = teacherDocument({
        ...metadata,
        id: firstId + inserted,
        school_udise: teacher.schoolUdise,
        cadre: teacher.cadre,
        source_sheet: teacher.sourceSheet,
        name: teacher.name,
        updated_by: actorUsername,
      });
      operations.push({ insertOne: { document: { ...document } } });
      if (mode === 'merge') teachersByKey.set(key, document);
      inserted++;
    }
  }
  if (operations.length) await db.teachers.bulkWrite(operations, db.options);
  await logAudit(db, {
    actorUsername,
    actorRole,
    action: `CONSOLIDATE_IMPORT_${mode.toUpperCase()}`,
    details: `Schools: ${parsed.schools.length}, Inserted: ${inserted}, Updated: ${updated}`,
  });
  return { schoolsCount: parsed.schools.length, inserted, updated };
}

export async function refreshSchoolSubmissionProgress(db, udiseCode) {
  const updated = await db.teachers.findOne(
    { school_udise: udiseCode, is_active: 1, tet_passed_status: { $ne: '' } },
    { ...db.options, projection: { _id: 1 } }
  );
  await db.schools.updateOne(
    { udise_code: udiseCode, submission_status: { $ne: 'SUBMITTED' } },
    { $set: { submission_status: updated ? 'IN_PROGRESS' : 'PENDING', updated_at: new Date().toISOString() } },
    db.options
  );
}

export const CADRE_ORDER = {
  'HSS HM': 1,
  'HS HM': 2,
  PG: 3,
  BT: 4,
  'SEC GRADE': 5,
  'SPL TEACHER': 6,
};

export function sortTeachers(rows) {
  return [...rows].sort((a, b) => {
    const ca = CADRE_ORDER[a.cadre] ?? 99;
    const cb = CADRE_ORDER[b.cadre] ?? 99;
    if (ca !== cb) return ca - cb;
    if (a.source_row !== b.source_row) return a.source_row - b.source_row;
    return a.id - b.id;
  });
}

export function computeTeacherStats(teachers) {
  const active = teachers.filter((t) => t.is_active === 1);
  const totalActive = active.length;
  const passed = active.filter((t) => t.tet_passed_status === 'Passed').length;
  const notPassed = active.filter((t) => t.tet_passed_status === 'Not Passed').length;
  const exempted = active.filter((t) => t.tet_passed_status === 'Exempted').length;
  const pendingTet = active.filter((t) => !t.tet_passed_status).length;
  const applied = active.filter((t) => t.applied_status === 'Applied').length;
  const notApplied = active.filter((t) => t.applied_status === 'Not Applied').length;
  const notPassedApplied = active.filter(
    (t) => t.tet_passed_status === 'Not Passed' && t.applied_status === 'Applied'
  ).length;
  const notPassedNotApplied = active.filter(
    (t) => t.tet_passed_status === 'Not Passed' && t.applied_status === 'Not Applied'
  ).length;
  const notPassedPendingApplied = active.filter(
    (t) => t.tet_passed_status === 'Not Passed' && !t.applied_status
  ).length;
  const completedCount = active.filter(
    (t) =>
      t.tet_passed_status !== '' &&
      (t.tet_passed_status !== 'Not Passed' || (t.applied_status === 'Applied' || t.applied_status === 'Not Applied'))
  ).length;
  const missingMobile = active.filter((t) => !t.mobile || t.mobile.trim() === '').length;

  return {
    totalActive,
    totalAll: teachers.length,
    inactiveCount: teachers.length - totalActive,
    passed,
    notPassed,
    exempted,
    pendingTet,
    applied,
    notApplied,
    notPassedApplied,
    notPassedNotApplied,
    notPassedPendingApplied,
    completedCount,
    missingMobile,
  };
}
