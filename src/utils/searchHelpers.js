import {
  ALL_SYLLABUS_ASSIGNMENTS,
  LESSON_PLANS_S22107,
  LESSON_PLANS_S23105,
  REAL_PDF_DOCUMENTS,
} from '../data/realCurriculumData.js';

export const SEARCH_CATEGORIES = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'topics', label: 'แฟ้มงาน KM' },
  { id: 'curriculum', label: 'แผนฯ & PDF' },
  { id: 'schedule', label: 'ตารางสอน & ภาระงาน' },
  { id: 'pages', label: 'เมนูระบบ' },
];

const CORE_PAGES = [
  {
    id: 'home',
    title: 'หน้าแรก (ภาพรวมระบบ KM)',
    subtitle: 'ตารางสอน ภาระงาน หมวดหมู่งาน 12 เมนู และภาพกิจกรรม',
    keywords: 'home หน้าแรก ภาพรวม ตารางสอน ภาระงาน กิจกรรม',
    navSection: 'home',
    icon: 'home',
    adminOnly: false,
  },
  {
    id: 'dashboard',
    title: 'Dashboard (Integrated Model 12 หมวด)',
    subtitle: 'สรุปความก้าวหน้าหลักฐาน วงจร PDCA+E และตัวชี้วัด PA 3 ด้าน',
    keywords: 'dashboard pdca pa สรุปผล ความก้าวหน้า 12 หมวด',
    navSection: 'dashboard',
    icon: 'layout-dashboard',
    adminOnly: false,
  },
  {
    id: 'dashboard2',
    title: 'Dashboard2 (คลังหลักฐานและรายวิชา)',
    subtitle: 'ตารางตรวจสอบหลักฐานทั้งหมดและข้อมูลรายวิชาที่สอน',
    keywords: 'dashboard2 คลังหลักฐาน เอกสาร ตรวจสอบ',
    navSection: 'dashboard2',
    icon: 'layers',
    adminOnly: false,
  },
  {
    id: 'profile-personal',
    title: 'ประวัติส่วนตัวครูผู้สอน',
    subtitle: 'ข้อมูลส่วนตัว ตำแหน่ง กลุ่มสาระการเรียนรู้ และช่องทางติดต่อ',
    keywords: 'ประวัติส่วนตัว ครู พัชรา ทาเอื้อ นครสวรรค์ profile',
    navSection: 'profile-personal',
    icon: 'user',
    adminOnly: false,
  },
  {
    id: 'profile-career',
    title: 'ประวัติการทำงานและการศึกษา',
    subtitle: 'ลำดับประวัติการปฏิบัติราชการและประสบการณ์สอน',
    keywords: 'ประวัติการทำงาน การศึกษา ประสบการณ์ career',
    navSection: 'profile-career',
    icon: 'briefcase',
    adminOnly: false,
  },
  {
    id: 'profile-subjects',
    title: 'รายวิชาที่สอน (ภาคเรียนที่ 2/2569)',
    subtitle: 'ส22107 เศรษฐศาสตร์ 2 (ม.2), ส23105 ศาสนาฯ 6 (ม.3), ส20232',
    keywords: 'รายวิชาที่สอน ส22107 ส23105 ส20232 เศรษฐศาสตร์ ศาสนา',
    navSection: 'profile-subjects',
    icon: 'book-open',
    adminOnly: false,
  },
  {
    id: 'home-schedule',
    title: 'ตารางสอน ภาคเรียนที่ 2/2569',
    subtitle: 'ตารางสอนรายวัน จันทร์–ศุกร์ คาบ 0–8 และภาพตารางสอนต้นฉบับ',
    keywords: 'ตารางสอน คาบเรียน ห้องเรียน schedule',
    navSection: 'home-schedule',
    icon: 'calendar',
    adminOnly: false,
  },
  {
    id: 'home-workload',
    title: 'ภาระงานครูประจำสัปดาห์',
    subtitle: 'สรุปชั่วโมงสอนและงานสนับสนุนการจัดการเรียนรู้ต่อสัปดาห์',
    keywords: 'ภาระงาน ชั่วโมงสอน workload',
    navSection: 'home-workload',
    icon: 'clipboard-list',
    adminOnly: false,
  },
  {
    id: 'drive-docs-images',
    title: 'Drive + เอกสาร/ภาพกิจกรรม',
    subtitle: 'คลังเอกสารและอัลบั้มภาพกิจกรรมเชื่อมต่อ Google Drive แบบเรียลไทม์',
    keywords: 'google drive เอกสาร ภาพกิจกรรม รูปภาพ อัลบั้ม',
    navSection: 'drive-docs-images',
    icon: 'folder-open',
    adminOnly: false,
  },
  {
    id: 'workspace-sync',
    title: 'ตั้งค่า Google Drive & Apps Script',
    subtitle: 'เชื่อมต่อ Folder ID และ Web App URL สำหรับอัปโหลด/ซิงค์อัตโนมัติ',
    keywords: 'apps script sync เชื่อมต่อ ตั้งค่า folder id',
    navSection: 'workspace-sync',
    icon: 'folder-sync',
    adminOnly: true,
  },
  {
    id: 'google-sites',
    title: 'ส่งขึ้น Google Sites (Pure HTML)',
    subtitle: 'สร้างโค้ด HTML5 สำหรับฝังหน้าเว็บลง Google Sites',
    keywords: 'google sites pure html export ฝังเว็บ',
    navSection: 'google-sites',
    icon: 'globe',
    adminOnly: true,
  },
];

function scoreTextMatch(text, query) {
  const hay = String(text || '').toLowerCase();
  if (!hay) return 0;
  if (hay === query) return 100;
  if (hay.startsWith(query)) return 75;
  if (hay.includes(query)) return 50;
  const tokens = query.split(/\s+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every((tk) => hay.includes(tk))) {
    return 40;
  }
  return 0;
}

function getTopicMatchInfo(topic, query) {
  const checks = [
    { label: 'หัวข้องาน', text: topic.menuTitle, weight: 40 },
    { label: 'รหัสตัวชี้วัด', text: topic.indicatorCode, weight: 35 },
    { label: 'รหัสเมนู', text: topic.id, weight: 30 },
    { label: 'หมวดหมู่', text: topic.domainTitle, weight: 20 },
    { label: 'คำอธิบาย', text: topic.description, weight: 15 },
    { label: 'ผลลัพธ์ผู้เรียน', text: topic.studentOutcomes, weight: 12 },
    { label: 'สะท้อนผล', text: topic.reflection, weight: 10 },
  ];

  let bestScore = 0;
  let matchReason = '';

  for (const item of checks) {
    const s = scoreTextMatch(item.text, query);
    if (s > 0) {
      const total = s + item.weight;
      if (total > bestScore) {
        bestScore = total;
        matchReason = `${item.label}: ${String(item.text || '').slice(0, 70)}`;
      }
    }
  }

  for (const obj of topic.objectives || []) {
    const s = scoreTextMatch(obj, query);
    if (s > 0 && s + 14 > bestScore) {
      bestScore = s + 14;
      matchReason = `วัตถุประสงค์: ${obj.slice(0, 70)}`;
    }
  }

  for (const ev of topic.evidenceRows || []) {
    const s = scoreTextMatch(`${ev.title} ${ev.fileType}`, query);
    if (s > 0 && s + 22 > bestScore) {
      bestScore = s + 22;
      matchReason = `หลักฐาน: ${ev.title}`;
    }
  }

  for (const att of topic.attachments || []) {
    const s = scoreTextMatch(`${att.name} ${att.caption || ''}`, query);
    if (s > 0 && s + 18 > bestScore) {
      bestScore = s + 18;
      matchReason = `ไฟล์แนบ: ${att.name}`;
    }
  }

  return { score: bestScore, matchReason };
}

export function searchKmContent(state, rawQuery, options = {}) {
  const query = String(rawQuery || '').trim().toLowerCase();
  const categoryFilter = options.category || 'all';
  const embedMode = Boolean(options.embedMode);
  const limit = Number.isFinite(options.limit) ? options.limit : 40;

  const results = [];

  // 1. KM Topics
  for (const topic of state?.topics || []) {
    const { score, matchReason } = query
      ? getTopicMatchInfo(topic, query)
      : { score: 20, matchReason: topic.domainTitle };
    if (score > 0) {
      results.push({
        id: `topic-${topic.id}`,
        category: 'topics',
        categoryLabel: 'แฟ้มงาน KM',
        title: topic.menuTitle,
        subtitle: query ? matchReason : `${topic.domainTitle} · ${topic.evidenceRows?.length || 0} หลักฐาน`,
        badge: topic.indicatorCode || topic.status,
        icon: 'file-check-2',
        actionType: 'topic',
        topicId: topic.id,
        score,
      });
    }
  }

  // 2. Real PDF Documents & Lesson Plans & Syllabus Assignments
  for (const doc of REAL_PDF_DOCUMENTS) {
    const text = `${doc.subjectCode} ${doc.subjectName} ${doc.title} ${doc.shortTitle} ${doc.documentType} ${doc.summary}`;
    const score = query ? scoreTextMatch(text, query) : 15;
    if (score > 0) {
      results.push({
        id: `cur-${doc.id}`,
        category: 'curriculum',
        categoryLabel: 'แผนฯ & PDF',
        title: doc.title,
        subtitle: `${doc.documentType} · ${doc.pageCount} หน้า`,
        badge: doc.subjectCode,
        icon: 'file-text',
        actionType: 'pdf',
        url: doc.url,
        score: score + 25,
      });
    }
  }

  const lessonSets = [
    { code: 'S22107', codeTh: 'ส22107', plans: LESSON_PLANS_S22107 },
    { code: 'S23105', codeTh: 'ส23105', plans: LESSON_PLANS_S23105 },
  ];
  for (const set of lessonSets) {
    for (const plan of set.plans) {
      const text = [
        set.codeTh,
        plan.title,
        plan.learningAreaTitle,
        plan.indicatorCode,
        plan.indicatorText,
        plan.coreConcept,
        plan.learningProduct,
        ...(plan.worksheetsAndMedia || []),
        ...(plan.teachingModels || []),
      ].join(' ');
      const score = query ? scoreTextMatch(text, query) : 0;
      if (score > 0) {
        results.push({
          id: `plan-${set.code}-${plan.unitNumber}`,
          category: 'curriculum',
          categoryLabel: 'แผนฯ & PDF',
          title: `แผนที่ ${plan.unitNumber} (${set.codeTh}): ${plan.title}`,
          subtitle: `${plan.indicatorCode || ''} · ${plan.hoursDetail || `${plan.hoursCover} ชม.`}`,
          badge: set.codeTh,
          icon: 'lesson-plan',
          actionType: 'lesson-plan',
          subjectCode: set.code,
          topicId: 'd1-lesson-plan',
          score: score + 18,
        });
      }
    }
  }

  for (const assign of ALL_SYLLABUS_ASSIGNMENTS) {
    const isS23 = String(assign.subjectCode || '').includes('23105');
    const code = isS23 ? 'S23105' : 'S22107';
    const codeTh = isS23 ? 'ส23105' : 'ส22107';
    const subItemsText = Array.isArray(assign.subItems) ? assign.subItems.join(' ') : '';
    const text = `${codeTh} ${assign.subjectName || ''} ${assign.title} ${assign.indicators || ''} ${subItemsText} ${assign.workType || ''}`;
    const score = query ? scoreTextMatch(text, query) : 0;
    if (score > 0) {
      results.push({
        id: `assign-${code}-${assign.no}`,
        category: 'curriculum',
        categoryLabel: 'แผนฯ & PDF',
        title: `ภาระงาน (${codeTh}): ${assign.title}`,
        subtitle: [
          assign.workType ? `งาน${assign.workType}` : 'ภาระงาน',
          assign.indicators,
          assign.dueDate ? `กำหนดส่ง ${assign.dueDate}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
        badge: codeTh,
        icon: 'student-works',
        actionType: 'syllabus',
        subjectCode: code,
        topicId: 'syllabus-s22107-s23105',
        score: score + 12,
      });
    }
  }

  // 3. Schedule, Workload & Taught Subjects
  if (query) {
    for (const sub of state?.profile?.taughtSubjects || []) {
      const text = `${sub.code} ${sub.name} ${sub.gradeLevel} ${sub.semester}`;
      const score = scoreTextMatch(text, query);
      if (score > 0) {
        results.push({
          id: `sub-${sub.id}`,
          category: 'schedule',
          categoryLabel: 'ตารางสอน & ภาระงาน',
          title: `${sub.code} ${sub.name}`,
          subtitle: `${sub.gradeLevel} · ${sub.hoursPerWeek} ชม./สัปดาห์`,
          badge: 'รายวิชาที่สอน',
          icon: 'book-open',
          actionType: 'section',
          navSection: 'profile-subjects',
          score: score + 16,
        });
      }
    }

    for (const wl of state?.workload || []) {
      const text = `${wl.category} ${wl.taskTitle} ${wl.detail}`;
      const score = scoreTextMatch(text, query);
      if (score > 0) {
        results.push({
          id: `wl-${wl.id}`,
          category: 'schedule',
          categoryLabel: 'ตารางสอน & ภาระงาน',
          title: wl.taskTitle,
          subtitle: `${wl.category} · ${wl.hoursPerWeek} ชม./สัปดาห์`,
          badge: 'ภาระงาน',
          icon: 'clipboard-list',
          actionType: 'section',
          navSection: 'home-workload',
          score: score + 14,
        });
      }
    }

    const seenSlots = new Set();
    for (const slot of state?.schedule || []) {
      const text = `${slot.day} คาบ ${slot.period} ${slot.subjectCode} ${slot.subjectName} ${slot.classroom} ${slot.room}`;
      const score = scoreTextMatch(text, query);
      if (score > 0) {
        const slotKey = `${slot.day}-${slot.period}-${slot.subjectCode}`;
        if (seenSlots.has(slotKey)) continue;
        seenSlots.add(slotKey);
        results.push({
          id: `sch-${slotKey}`,
          category: 'schedule',
          categoryLabel: 'ตารางสอน & ภาระงาน',
          title: `วัน${slot.day} คาบ ${slot.period}: ${slot.subjectCode} ${slot.subjectName}`,
          subtitle: [slot.classroom, slot.room, slot.timeRange].filter(Boolean).join(' · '),
          badge: 'ตารางสอน',
          icon: 'calendar',
          actionType: 'section',
          navSection: 'home-schedule',
          score: score + 10,
        });
      }
    }
  }

  // 4. Core Pages
  for (const page of CORE_PAGES) {
    if (embedMode && page.adminOnly) continue;
    const text = `${page.title} ${page.subtitle} ${page.keywords}`;
    const score = query ? scoreTextMatch(text, query) : 10;
    if (score > 0) {
      results.push({
        id: `page-${page.id}`,
        category: 'pages',
        categoryLabel: 'เมนูระบบ',
        title: page.title,
        subtitle: page.subtitle,
        badge: 'เมนูหลัก',
        icon: page.icon,
        actionType: 'section',
        navSection: page.navSection,
        score: score + 20,
      });
    }
  }

  results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'th'));

  const counts = {
    all: results.length,
    topics: results.filter((r) => r.category === 'topics').length,
    curriculum: results.filter((r) => r.category === 'curriculum').length,
    schedule: results.filter((r) => r.category === 'schedule').length,
    pages: results.filter((r) => r.category === 'pages').length,
  };

  const filtered =
    categoryFilter === 'all'
      ? results
      : results.filter((r) => r.category === categoryFilter);

  return {
    query,
    counts,
    items: filtered.slice(0, limit),
    totalFiltered: filtered.length,
  };
}

export function filterHomeTopics(topics, rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return topics;
  return topics.filter((topic) => getTopicMatchInfo(topic, q).score > 0);
}
