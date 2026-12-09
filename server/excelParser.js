import XLSX from 'xlsx';

/**
 * Canonical registry of the 63 Government High & Higher Secondary Schools
 * in Marthandam Educational District (Secondary), normalized from the
 * Govt Consolidate Sheet to fix spreadsheet UDISE typos and naming variations.
 */
export const CANONICAL_SCHOOLS = {
  '33300500106': { name: 'GHS VADHYARKONAM', block: 'THUCKALAY', level: 'HS' },
  '33300500308': { name: 'GHSS KALKULAM', block: 'THUCKALAY', level: 'HSS' },
  '33300500310': { name: 'GMHSS THUCKALAY', block: 'THUCKALAY', level: 'HSS' },
  '33300500404': { name: 'GHS MOOLACHI', block: 'THUCKALAY', level: 'HS' },
  '33300500515': { name: 'GHS KUMARAPURAM', block: 'THUCKALAY', level: 'HS' },
  '33300500605': { name: 'GOVT (G) HIGH SCHOOL ERANIEL', block: 'THUCKALAY', level: 'HS' },
  '33300500606': { name: 'GHS PEYANKUZHI', block: 'THUCKALAY', level: 'HS' },
  '33300500607': { name: 'GHSS KANDANVILAI', block: 'THUCKALAY', level: 'HSS' },
  '33300500711': { name: 'GOVT HR SEC SCHOOL THIRUVITHANCODE', block: 'THUCKALAY', level: 'HSS' },
  '33300500712': { name: 'GHSS KANNATTUVILAI', block: 'THUCKALAY', level: 'HSS' },
  '33300500802': { name: 'GHS PERUNCHILAMBU', block: 'THUCKALAY', level: 'HS' },
  '33300600106': { name: 'GHS VILLUNNIKONAM', block: 'THIRUVATTAR', level: 'HS' },
  '33300600114': { name: 'GHS CHERUKOLE', block: 'THIRUVATTAR', level: 'HS' },
  '33300600208': { name: 'GHS POOVANCODE', block: 'THIRUVATTAR', level: 'HS' },
  '33300600307': { name: 'GHS THACHOOR', block: 'THIRUVATTAR', level: 'HS' },
  '33300600408': { name: 'GHS CHERUPPALOOR', block: 'THIRUVATTAR', level: 'HS' },
  '33300600409': { name: 'GHS THIRUVARAMBU', block: 'THIRUVATTAR', level: 'HS' },
  '33300600410': { name: 'GHS THIRUVATTAR', block: 'THIRUVATTAR', level: 'HS' },
  '33300600423': { name: 'GHS KESAVAPURAM', block: 'THIRUVATTAR', level: 'HS' },
  '33300600504': { name: 'GTRHSS PECHIPPARAI', block: 'THIRUVATTAR', level: 'HSS' },
  '33300600604': { name: 'GHS PONMANAI', block: 'THIRUVATTAR', level: 'HS' },
  '33300600605': { name: 'GHS MANGALAM', block: 'THIRUVATTAR', level: 'HS' },
  '33300600606': { name: 'GHSS KULASEKHARAM', block: 'THIRUVATTAR', level: 'HSS' },
  '33300600706': { name: 'GHS VEEYANNOOR', block: 'THIRUVATTAR', level: 'HS' },
  '33300600707': { name: 'GHS ERAVIPUTHOORKADAI', block: 'THIRUVATTAR', level: 'HS' },
  '33300600708': { name: 'GHSS KATTATHURAI', block: 'THIRUVATTAR', level: 'HSS' },
  '33300600803': { name: 'GHS THIRUNANTHIKARAI', block: 'THIRUVATTAR', level: 'HS' },
  '33300600907': { name: 'GHS KOTHAYAR LOWER CAMP', block: 'THIRUVATTAR', level: 'HS' },
  '33300600908': { name: 'GTRHS MANALODAI', block: 'THIRUVATTAR', level: 'HS' },
  '33300700110': { name: 'GHS CHEMMANKALAI', block: 'MELPURAM', level: 'HS' },
  '33300700111': { name: 'GHS MELPURAM', block: 'MELPURAM', level: 'HS' },
  '33300700112': { name: 'GHSS THICKURICHY', block: 'MELPURAM', level: 'HSS' },
  '33300700206': { name: 'GHS KALIYAKKAVILAI', block: 'MELPURAM', level: 'HS' },
  '33300700207': { name: 'GHS MECODE', block: 'MELPURAM', level: 'HS' },
  '33300700225': { name: 'GHSS VILAVANCODE', block: 'MELPURAM', level: 'HSS' },
  '33300700228': { name: 'GOVT (B) HSS MARTHANDAM', block: 'MELPURAM', level: 'HSS' },
  '33300700229': { name: 'GGHSS MARTHANDAM', block: 'MELPURAM', level: 'HSS' },
  '33300700306': { name: 'GHSS PALUKAL', block: 'MELPURAM', level: 'HSS' },
  '33300700419': { name: 'GOVT (BFM) HIGH SCHOOL DEVICODE', block: 'MELPURAM', level: 'HS' },
  '33300700603': { name: 'GMHSS KADAYAL', block: 'MELPURAM', level: 'HSS' },
  '33300700605': { name: 'GTRHSS PATHUKANI', block: 'MELPURAM', level: 'HSS' },
  '33300700711': { name: 'GHS UTHIRAMCODE', block: 'MELPURAM', level: 'HS' },
  '33300700810': { name: 'GHS VELLAMCODE', block: 'MELPURAM', level: 'HS' },
  '33300700811': { name: 'GHSS ARUMANAI', block: 'MELPURAM', level: 'HSS' },
  '33300700902': { name: 'GHS PULIOORSALAI', block: 'MELPURAM', level: 'HS' },
  '33300800105': { name: 'GHSS NALLOOR', block: 'KILLIYOOR', level: 'HSS' },
  '33300800311': { name: 'GHS UDAYAMARTHANDAM', block: 'KILLIYOOR', level: 'HS' },
  '33300800312': { name: 'GHSS MATHICODE', block: 'KILLIYOOR', level: 'HSS' },
  '33300800406': { name: 'GHSS KEEZHKULAM', block: 'KILLIYOOR', level: 'HSS' },
  '33300800417': { name: 'GHS KEEZHKULAM WEST', block: 'KILLIYOOR', level: 'HS' },
  '33300800609': { name: 'GHS KANJIRACODE', block: 'KILLIYOOR', level: 'HS' },
  '33300800610': { name: 'GHS UNNAMALAIKADAI', block: 'KILLIYOOR', level: 'HS' },
  '33300800611': { name: 'GHSS NATTALAM', block: 'KILLIYOOR', level: 'HSS' },
  '33300800705': { name: 'GHSS KARUNGAL', block: 'KILLIYOOR', level: 'HSS' },
  '33300900107': { name: 'GHSS KOLLENCODE', block: 'MUNCHIRAI', level: 'HSS' },
  '33300900208': { name: 'GHSS EZHUDESAPATTU', block: 'MUNCHIRAI', level: 'HSS' },
  '33300900226': { name: 'GOVT ADW HSS KALINGARAJAPURAM', block: 'MUNCHIRAI', level: 'HSS' },
  '33300900307': { name: 'GHS ANANTHAMANGALAM', block: 'MUNCHIRAI', level: 'HS' },
  '33300900308': { name: 'GHSS THENGAPATTANAM', block: 'MUNCHIRAI', level: 'HSS' },
  '33300900408': { name: 'GMHSS MUNCHIRAI', block: 'MUNCHIRAI', level: 'HSS' },
  '33300900607': { name: 'GHS MARAYAPURAM', block: 'MUNCHIRAI', level: 'HS' },
  '33300900705': { name: 'GHS PALKULAM', block: 'MUNCHIRAI', level: 'HS' },
  '33300900706': { name: 'GHS ATHENCODE', block: 'MUNCHIRAI', level: 'HS' },
};

export const TEACHER_SHEETS = ['HSS HM', 'HS HM', 'PG', 'BT', 'SEC GRADE', 'SPL TEACHER'];

function cleanStr(val) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\s+/g, ' ').trim();
}

function resolveUdise(rawUdise, rawSchool) {
  const digits = String(rawUdise ?? '').replace(/[^0-9]/g, '');
  const sc = cleanStr(rawSchool).toUpperCase();

  if (sc.includes('THIRUVITHANCODE')) return '33300500711';
  if (sc.includes('KARUNGAL')) return '33300800705';
  if (sc.includes('MARTHANDAM') && (sc.includes('(B)') || sc.includes('BOYS'))) return '33300700228';
  if (digits === '3330050031' || digits === '33300200310') return '33300500310';
  if (digits === '3300500605') return '33300500605';
  if (digits === '33300500107') return '33300500106';
  if (digits === '33300500307') return '33300500607';
  if (digits === '33300700606') return '33300700605';
  if (digits === '3330090208') return '33300900208';
  if (digits === '33300600') return '33300600307';

  return digits;
}

function cleanMobile(val) {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (!str) return '';
  if (str.includes('@')) {
    const match = str.match(/\d[\d\s]{7,13}\d/);
    str = match ? match[0] : '';
  }
  const tenDigitMatches = str.match(/\b\d{10}\b/g);
  if (tenDigitMatches && tenDigitMatches.length > 1) {
    return tenDigitMatches.join(' / ');
  }
  return str.replace(/\D/g, '');
}

function formatDateParts(dd, mm, yyyy) {
  const d = cleanStr(dd).replace(/[^\d]/g, '');
  const m = cleanStr(mm).replace(/[^\d]/g, '');
  const y = cleanStr(yyyy).replace(/[^\d]/g, '');
  if (!d || !m || !y || y === '0') return '';
  return `${d.padStart(2, '0')}-${m.padStart(2, '0')}-${y}`;
}

export function parseConsolidateWorkbook(filePathOrBuffer) {
  const wb = Buffer.isBuffer(filePathOrBuffer)
    ? XLSX.read(filePathOrBuffer, { type: 'buffer' })
    : XLSX.readFile(filePathOrBuffer);

  const schoolsMap = new Map();
  for (const [udise, meta] of Object.entries(CANONICAL_SCHOOLS)) {
    schoolsMap.set(udise, {
      udiseCode: udise,
      name: meta.name,
      block: meta.block,
      educationDistrict: 'MARTHANDAM',
      schoolType: 'GOVERNMENT',
      level: meta.level,
    });
  }

  const teachers = [];

  for (const sheetName of TEACHER_SHEETS) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });

    for (let idx = 5; idx < rows.length; idx++) {
      const row = rows[idx];
      if (!row || row.every((cell) => cleanStr(cell) === '')) continue;

      const excelRowNum = idx + 1;
      const c0 = cleanStr(row[0]);
      if (c0.toLowerCase() === 'sl no') continue;

      const c1 = cleanStr(row[1]);
      const c2 = cleanStr(row[2]);

      // Handle shifted rows in BT sheet (rows 242..246 where col B is empty and col C has 'MARTHANDAM')
      const off = sheetName === 'BT' && c1 === '' && c2 === 'MARTHANDAM' ? 1 : 0;

      const rawDistrict = cleanStr(row[1 + off]);
      const rawBlock = cleanStr(row[2 + off]).toUpperCase().replace('KILLIYUR', 'KILLIYOOR');
      const rawUdise = row[3 + off];
      const rawSchool = cleanStr(row[4 + off]);
      const rawType = cleanStr(row[5 + off]) || 'GOVERNMENT';
      const name = cleanStr(row[6 + off]);

      if (!name || name.toUpperCase() === 'NIL') continue;

      const sex = cleanStr(row[7 + off]).toUpperCase();
      const designation = cleanStr(row[8 + off]);
      const qualification = cleanStr(row[9 + off]);
      const mainSubject = cleanStr(row[10 + off]);

      let dob = '';
      let dor = '';
      let email = '';
      let mobile = '';
      let remarks = '';

      if (sheetName === 'HSS HM' || sheetName === 'HS HM') {
        dob = formatDateParts(row[13], row[14], row[15]);
        dor = formatDateParts(row[16], row[17], row[18]);
        mobile = cleanMobile(row[28]);
        remarks = cleanStr(row[30]);
      } else if (sheetName === 'PG') {
        dob = formatDateParts(row[14], row[15], row[16]);
        dor = formatDateParts(row[17], row[18], row[19]);
        email = cleanStr(row[29]);
        mobile = cleanMobile(row[30]);
        remarks = cleanStr(row[32]);
      } else if (sheetName === 'BT') {
        dob = formatDateParts(row[14 + off], row[15 + off], row[16 + off]);
        dor = formatDateParts(row[17 + off], row[18 + off], row[19 + off]);
        email = cleanStr(row[32 + off]);
        mobile = cleanMobile(row[33 + off]);
        remarks = cleanStr(row[35 + off]);
      } else if (sheetName === 'SEC GRADE') {
        dob = formatDateParts(row[13], row[14], row[15]);
        dor = formatDateParts(row[16], row[17], row[18]);
        const col31 = cleanStr(row[31]);
        if (col31.includes('@')) {
          email = col31;
          mobile = cleanMobile(row[32]);
        } else {
          mobile = cleanMobile(row[31]);
        }
        remarks = cleanStr(row[33]);
      } else if (sheetName === 'SPL TEACHER') {
        dob = formatDateParts(row[13], row[14], row[15]);
        dor = formatDateParts(row[16], row[17], row[18]);
        email = cleanStr(row[28]);
        mobile = cleanMobile(row[29]);
        remarks = cleanStr(row[31]);
      }

      const udiseCode = resolveUdise(rawUdise, rawSchool);
      if (!udiseCode) continue;

      if (!schoolsMap.has(udiseCode)) {
        const inferredLevel = rawSchool.toUpperCase().includes('HSS') ? 'HSS' : 'HS';
        schoolsMap.set(udiseCode, {
          udiseCode,
          name: rawSchool || `SCHOOL ${udiseCode}`,
          block: rawBlock || 'MARTHANDAM',
          educationDistrict: rawDistrict === 'GOVERNMENT' ? 'MARTHANDAM' : rawDistrict || 'MARTHANDAM',
          schoolType: rawType === 'GOVT' ? 'GOVERNMENT' : rawType,
          level: inferredLevel,
        });
      }

      teachers.push({
        schoolUdise: udiseCode,
        cadre: sheetName,
        sourceSheet: sheetName,
        sourceRow: excelRowNum,
        name,
        sex,
        designation,
        qualification,
        mainSubject,
        mobile,
        email,
        dob,
        dor,
        sheetRemarks: remarks,
      });
    }
  }

  return {
    schools: Array.from(schoolsMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    teachers,
  };
}

