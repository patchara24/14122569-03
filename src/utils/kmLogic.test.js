import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  LESSON_PLANS_S23105,
  NSSC_CURRICULUM_FRAMEWORKS,
  REAL_PDF_DOCUMENTS,
  SUPERVISION_EVALUATION,
  SUPERVISION_EVALUATION_S23105,
} from '../data/realCurriculumData.js';
import { INITIAL_KM_STATE } from '../data/seedData.js';
import {
  computeDashboardMetrics,
  filterTopics,
  generateAppsScriptCode,
  generateCategoryIdFromTitle,
  generateMenuIdFromTitle,
  normalizeCanvaUrls,
  upgradePersistedKmState,
  validateAppsScriptUrl,
  validateKmTopic,
} from './kmLogic.js';
import { generatePureHtmlGoogleSitesPage } from './pureHtmlExport.js';

test('computeDashboardMetrics calculates 12 menus across 3 real categories accurately and scales with dynamic categories', () => {
  const metrics = computeDashboardMetrics(INITIAL_KM_STATE);
  assert.equal(metrics.totalMenus, 12);
  assert.equal(metrics.domainStats.length, 3);
  assert.equal(metrics.domainStats[0].title, 'หลักสูตร โครงการสอน และแผนการจัดการเรียนรู้');
  assert.equal(metrics.domainStats[0].menuCount, 4);
  assert.equal(metrics.totalTeachingHours, 22);
  assert.ok(metrics.totalEvidenceRows >= 15);

  const withExtraCategory = {
    ...INITIAL_KM_STATE,
    categories: [
      ...INITIAL_KM_STATE.categories,
      { id: 'cat2', title: 'นวัตกรรมเพิ่มเติม', indicatorsLabel: '2 ตัวชี้วัด', sortOrder: 4 },
    ],
  };
  const updatedMetrics = computeDashboardMetrics(withExtraCategory);
  assert.equal(updatedMetrics.domainStats.length, 4);
  assert.equal(updatedMetrics.domainStats[3].title, 'นวัตกรรมเพิ่มเติม');
  assert.equal(updatedMetrics.domainStats[3].menuCount, 0);
});

test('filterTopics filters by category and search query (including menu_id)', () => {
  const plcOnly = filterTopics(INITIAL_KM_STATE.topics, 'cat-professional', 'PLC และประชุมกลุ่มสาระฯ สังคมศึกษาฯ');
  assert.equal(plcOnly.length, 1);
  assert.equal(plcOnly[0].menuTitle, 'PLC และประชุมกลุ่มสาระฯ สังคมศึกษาฯ');

  const byId = filterTopics(INITIAL_KM_STATE.topics, 'all', 'd1-lesson-plan');
  assert.equal(byId.length, 1);
  assert.equal(byId[0].menuTitle, 'แผนการจัดการเรียนรู้ ส22107 & ส23105 (18 แผน)');

  const all12 = filterTopics(INITIAL_KM_STATE.topics, 'all', '');
  assert.deepEqual(
    all12.map((t) => t.id),
    [
      'syllabus-s22107-s23105',
      'd1-lesson-plan',
      'd1-supervision',
      'd4-curriculum',
      'd2-student-works',
      'd1-media',
      'd2-character',
      'd2-competency',
      'd3-plc',
      'd1-research',
      'd3-pa',
      'd3-tsar',
    ]
  );

  const curriculumTopics = filterTopics(INITIAL_KM_STATE.topics, 'cat-curriculum', '');
  assert.equal(curriculumTopics.length, 4);
});

test('validateKmTopic rejects missing required fields without silent fallback', () => {
  const validResult = validateKmTopic(INITIAL_KM_STATE.topics[0]);
  assert.equal(validResult.valid, true);

  const invalid = {
    ...INITIAL_KM_STATE.topics[0],
    id: '   ',
    menuTitle: '   ',
    academicYear: '',
    objectives: [''],
  };
  const invalidResult = validateKmTopic(invalid);
  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.errors.id);
  assert.ok(invalidResult.errors.menuTitle);
  assert.ok(invalidResult.errors.academicYear);
  assert.ok(invalidResult.errors.objectives);
});

test('generateMenuIdFromTitle & generateCategoryIdFromTitle derive clean unique IDs from Thai/English names', () => {
  assert.equal(
    generateMenuIdFromTitle('คลังสื่อ AI เพื่อการเรียนรู้'),
    'คลังสื่อ-ai-เพื่อการเรียนรู้'
  );
  assert.equal(
    generateMenuIdFromTitle('  จัดการเรียนรู้ (Active Learning)!  '),
    'จัดการเรียนรู้-active-learning'
  );
  assert.equal(
    generateMenuIdFromTitle('จัดการเรียนรู้', ['จัดการเรียนรู้']),
    'จัดการเรียนรู้-2'
  );
  assert.equal(
    generateMenuIdFromTitle('จัดการเรียนรู้', ['จัดการเรียนรู้', 'จัดการเรียนรู้-2']),
    'จัดการเรียนรู้-3'
  );
  assert.equal(generateMenuIdFromTitle('***'), 'menu');
  assert.equal(generateCategoryIdFromTitle('***'), 'cat');
});

test('normalizeCanvaUrls validates and converts Canva design URLs to view and embed URLs', () => {
  const empty = normalizeCanvaUrls('   ');
  assert.equal(empty.valid, false);
  assert.ok(empty.error);

  const nonCanva = normalizeCanvaUrls('https://example.com/design/123');
  assert.equal(nonCanva.valid, false);
  assert.ok(nonCanva.error);

  const editLink = normalizeCanvaUrls('https://www.canva.com/design/DAGAbc12345/xyzToken/edit');
  assert.equal(editLink.valid, true);
  assert.equal(editLink.viewUrl, 'https://www.canva.com/design/DAGAbc12345/xyzToken/view');
  assert.equal(editLink.embedUrl, 'https://www.canva.com/design/DAGAbc12345/xyzToken/view?embed');

  const siteLink = normalizeCanvaUrls('https://patchara-km.my.canva.site/portfolio');
  assert.equal(siteLink.valid, true);
  assert.equal(siteLink.viewUrl, 'https://patchara-km.my.canva.site/portfolio');
});

test('validateAppsScriptUrl enforces https script.google.com macros endpoints and generateAppsScriptCode uses Drive-only integration without Google Sheets', () => {
  assert.equal(validateAppsScriptUrl('').valid, false);
  assert.equal(validateAppsScriptUrl('http://script.google.com/macros/s/abc/exec').valid, false);
  assert.equal(validateAppsScriptUrl('https://evil.example.com/macros/s/abc/exec').valid, false);
  assert.equal(validateAppsScriptUrl('https://script.google.com/home').valid, false);

  const okExec = validateAppsScriptUrl('  https://script.google.com/macros/s/AKfycb123/exec  ');
  assert.equal(okExec.valid, true);
  assert.equal(okExec.url, 'https://script.google.com/macros/s/AKfycb123/exec');

  const code = generateAppsScriptCode('1NkaasNsllImra6G4wGQfewpKmbolPP1C');
  assert.ok(code.includes('DEFAULT_DRIVE_FOLDER_ID'));
  assert.ok(code.includes('1NkaasNsllImra6G4wGQfewpKmbolPP1C'));
  assert.ok(code.includes('DriveApp'));
  assert.ok(code.includes('uploadDriveFile'));
  assert.ok(code.includes('createKmDoc'));
  assert.equal(code.includes('verifyPassword'), false);
  assert.equal(code.includes('setupScriptPassword'), false);
  assert.equal(code.includes('changeScriptPassword'), false);
  assert.ok(code.includes('XFrameOptionsMode.ALLOWALL'));
  assert.ok(code.includes('getAlbums'));
  assert.ok(code.includes('getKmActivityAlbumsFromDrive'));

  assert.equal(code.includes('SpreadsheetApp'), false);
  assert.equal(code.includes('DEFAULT_SPREADSHEET_ID'), false);
  assert.equal(code.includes('pushDatabase'), false);
  assert.equal(code.includes('pullDatabase'), false);
  assert.equal(code.includes('getKmDatabaseFromSheets'), false);
  assert.equal(code.includes('saveKmDatabaseToSheets'), false);
  assert.equal(code.includes('คศ.3'), false);

  let renderedHtml = '';
  const gasSandbox = {
    DriveApp: {},
    ContentService: {
      MimeType: { JSON: 'JSON', JAVASCRIPT: 'JS' },
      createTextOutput: (txt) => ({ setMimeType: () => txt }),
    },
    HtmlService: {
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
      createHtmlOutputFromFile: () => ({
        getContent: () => '<!doctype html><html><HEAD><title>Test</title></HEAD><body>OK</body></html>',
      }),
      createHtmlOutput: (html) => {
        renderedHtml = html;
        return {
          setTitle() { return this; },
          setXFrameOptionsMode() { return this; },
          addMetaTag() { return this; },
          getContent: () => renderedHtml,
        };
      },
    },
  };
  vm.runInNewContext(code, gasSandbox);
  gasSandbox.doGet({
    parameter: {
      page: 'drive-docs-images',
      tab: 'part2',
      folder: '1',
      q: "$&$$$'PA</script>",
      embed: '1',
      api: 'https://script.google.com/macros/s/AKfycbTest/exec',
    },
  });
  assert.ok(renderedHtml.includes('<script id="km-gas-params" type="application/json">'));
  assert.ok(renderedHtml.includes('</head><body>OK</body>'));
  const gasJsonMatch = renderedHtml.match(/<script id="km-gas-params" type="application\/json">([\s\S]*?)<\/script>/);
  assert.ok(gasJsonMatch);
  const parsedGas = JSON.parse(gasJsonMatch[1]);
  assert.equal(parsedGas.page, 'drive-docs-images');
  assert.equal(parsedGas.tab, 'part2');
  assert.equal(parsedGas.folder, '1');
  assert.equal(parsedGas.q, "$&$$$'PA</script>");
  assert.equal(parsedGas.embed, '1');
  assert.equal(parsedGas.api, 'https://script.google.com/macros/s/AKfycbTest/exec');
});

test('generatePureHtmlGoogleSitesPage generates valid standalone HTML5 with localStorage persistence and zero read-only locks or Google Sheets references', () => {
  const html = generatePureHtmlGoogleSitesPage(INITIAL_KM_STATE, {
    assetBaseUrl: '',
  });
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('id="km-seed-json"'));
  assert.ok(html.includes('2569'));
  assert.ok(html.includes('ส22107'));
  assert.ok(html.includes('ส23105'));
  assert.ok(html.includes('Co-5STEPs'));
  assert.ok(html.includes('แผนฯ ส23105'));
  assert.ok(html.includes('localStorage'));
  assert.ok(html.includes('Dashboard'));
  assert.ok(html.includes('Dashboard2'));
  assert.ok(html.includes('drive-docs-images'));
  assert.ok(html.includes('syllabus-s22107-s23105'));
  assert.ok(html.includes('topic-drive-docs-images-section'));
  assert.ok(html.includes('lg:w-[30%]'));
  assert.ok(html.includes('initialFolderParam'));
  assert.ok(html.includes('clearTransientParams'));
  assert.ok(html.includes('initialApiUrl || savedApiUrl'));
  assert.equal(html.includes('isReadOnlyMode'), false);
  assert.equal(html.includes('readOnly'), false);
  assert.equal(html.includes('window.alert'), false);
  assert.equal(html.includes('window.open'), false);
  assert.equal(html.includes('history.replaceState'), false);
  assert.equal(html.includes('/gviz/tq'), false);
  assert.equal(html.includes('SpreadsheetApp'), false);
  assert.equal(html.includes('Google Sheets'), false);
  assert.equal(html.includes('1EwXiDGvnreoiY2iqnNJMNoKOO6fPT6OQFgHp3haDnWU'), false);
  assert.equal(html.includes('คศ.3'), false);
  assert.equal(html.includes('/api/'), false);

  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scriptMatches.length >= 2);
  for (const match of scriptMatches) {
    new vm.Script(match[1]);
  }

  // Semantic HTML5 landmark & JSON script assertions
  assert.ok(html.includes('href="#main-viewport"'));
  assert.ok(html.includes('<main id="main-viewport" tabindex="-1"'));
  assert.ok(html.includes('<header id="top-header"'));
  assert.ok(html.includes('<footer id="app-footer"'));

  const seedMatch = html.match(/<script id="km-seed-json" type="application\/json">([\s\S]*?)<\/script>/);
  assert.ok(seedMatch);
  const parsedSeed = JSON.parse(seedMatch[1]);
  assert.equal(parsedSeed.state.profile.fullName, 'นางสาวพัชรา ทาเอื้อ');
});

test('HTML5 semantics: no block elements inside buttons, no bare clickable img, and accessible tables across templates', () => {
  const indexHtml = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('href="#main-viewport"'));
  assert.ok(indexHtml.includes('<main id="main-viewport" tabindex="-1"'));

  const htmlDir = join(process.cwd(), 'src/html');
  const htmlFiles = readdirSync(htmlDir)
    .filter((f) => f.endsWith('.js'))
    .map((f) => ({ name: 'src/html/' + f, content: readFileSync(join(htmlDir, f), 'utf8') }));

  const pureFiles = ['pureHtmlIcons.js', 'pureHtmlClientRuntime.js', 'pureHtmlViewsRuntime.js', 'pureHtmlTopicRuntime.js']
    .map((f) => ({ name: 'src/utils/' + f, content: readFileSync(join(process.cwd(), 'src/utils/' + f), 'utf8') }));

  const allSources = [
    { name: 'index.html', content: indexHtml },
    ...htmlFiles,
    ...pureFiles,
  ];

  // Reconstruct string-concatenated HTML fragments per file to detect nested block tags inside <button>...</button>
  const badButtonTagRe = /<(div|p|h[1-6]|section|article|a)\b/i;
  for (const src of allSources) {
    const normalized = src.content
      .replace(/['"`]\s*\+\s*['"`]/g, '')
      .replace(/['"`]\s*,\s*['"`]/g, '');
    const buttonMatches = normalized.matchAll(/<button\b[\s\S]*?<\/button>/gi);
    for (const m of buttonMatches) {
      assert.equal(
        badButtonTagRe.test(m[0]),
        false,
        `Found invalid nested tag inside <button> in ${src.name}: ${m[0].slice(0, 140)}`
      );
    }
    assert.equal(
      /<img\b[^>]*data-ddi-open-lb/i.test(src.content),
      false,
      `Found bare clickable <img> in ${src.name}`
    );

    const tableMatches = normalized.matchAll(/<table\b[\s\S]*?<\/table>/gi);
    for (const tm of tableMatches) {
      assert.ok(
        /<caption\b/i.test(tm[0]),
        `Table missing <caption> in ${src.name}: ${tm[0].slice(0, 120)}`
      );
      assert.ok(
        /<th\b[^>]*\bscope=/i.test(tm[0]),
        `Table missing <th scope=...> in ${src.name}: ${tm[0].slice(0, 120)}`
      );
    }
    assert.equal(
      /\sstyle=["']/i.test(normalized),
      false,
      `Found inline style attribute in ${src.name}`
    );
  }
});

test('INITIAL_KM_STATE.profile and curriculum rubrics match verified official PDFs without fabricated credentials', () => {
  assert.equal(INITIAL_KM_STATE.profile.fullName, 'นางสาวพัชรา ทาเอื้อ');
  assert.equal(INITIAL_KM_STATE.profile.position, 'ครู');
  assert.equal(INITIAL_KM_STATE.profile.academicStanding, '');
  assert.equal(INITIAL_KM_STATE.profile.phone, '');
  assert.deepEqual(INITIAL_KM_STATE.profile.education, []);
  assert.equal(INITIAL_KM_STATE.profile.email, 'patchara.t@nssc.ac.th');
  assert.equal(INITIAL_KM_STATE.sync.driveFolderId, '1NkaasNsllImra6G4wGQfewpKmbolPP1C');

  assert.equal(SUPERVISION_EVALUATION.totalScore, 29);
  assert.equal(SUPERVISION_EVALUATION.maxTotalScore, 30);
  assert.equal(SUPERVISION_EVALUATION.qualityScale.length, 3);
  assert.equal(SUPERVISION_EVALUATION.qualityScale[2].label, 'น้อยมาก');
  assert.equal(SUPERVISION_EVALUATION.qualityScale[2].range, '1.00 – 1.49');

  assert.equal(LESSON_PLANS_S23105.length, 10);
  assert.equal(SUPERVISION_EVALUATION_S23105.totalScore, 29);
  assert.equal(REAL_PDF_DOCUMENTS.length, 4);
  assert.equal(
    REAL_PDF_DOCUMENTS.reduce((sum, doc) => sum + doc.pageCount, 0),
    163
  );

  assert.equal(NSSC_CURRICULUM_FRAMEWORKS.desirableTraitRubric10.totalScore, 10);
  assert.ok(NSSC_CURRICULUM_FRAMEWORKS.desirableTraitRubric10.passRange.includes('6 – 10 คะแนน'));
  assert.deepEqual(
    NSSC_CURRICULUM_FRAMEWORKS.desirableTraitRubric10.indicators[0].criteria.map((c) => c.score),
    [4, 3, 2, 1]
  );
});

test('upgradePersistedKmState upgrades pre-S23105 localStorage state while preserving custom topics, attachments, and sync settings', () => {
  const preS23105State = {
    ...INITIAL_KM_STATE,
    profile: {
      ...INITIAL_KM_STATE.profile,
      taughtSubjects: INITIAL_KM_STATE.profile.taughtSubjects.map((sub) =>
        sub.id === 'sub-2'
          ? { ...sub, hoursPerWeek: 6, semester: 'ภาคเรียนที่ 2 / 2569' }
          : sub
      ),
    },
    workload: INITIAL_KM_STATE.workload.map((w) =>
      w.id === 'wl-1'
        ? { ...w, hoursPerWeek: 12, taskTitle: 'ส22107 เศรษฐศาสตร์ 2 จำนวน 12 คาบ' }
        : w
    ),
    topics: [
      ...INITIAL_KM_STATE.topics.map((t) => {
        if (t.id === 'd1-lesson-plan') {
          return {
            ...t,
            menuTitle: 'แผนการจัดการเรียนรู้ (8 แผน)',
            evidenceRows: t.evidenceRows.filter((ev) => ev.id !== 'ev-lp-3' && ev.id !== 'ev-lp-4'),
            attachments: [
              ...t.attachments.filter((a) => a.id !== 'att-lp-2'),
              {
                id: 'att-user-custom',
                name: 'custom-photo.jpg',
                kind: 'image',
                url: 'data:image/png;base64,AAA',
                uploadedAt: '2026-10-25',
                caption: 'ภาพอัปโหลดเอง',
              },
            ],
            workspaceLinks: {
              ...t.workspaceLinks,
              docsUrl: 'https://docs.google.com/document/d/custom123',
            },
          };
        }
        if (t.id === 'd3-tsar') {
          return {
            ...t,
            evidenceRows: t.evidenceRows.filter((ev) => ev.id !== 'ev-tsar-pdf-4'),
            attachments: t.attachments.filter((a) => a.id !== 'att-tsar-4'),
          };
        }
        return t;
      }),
      {
        ...INITIAL_KM_STATE.topics[0],
        id: 'custom-topic-user',
        menuTitle: 'หัวข้อเพิ่มเติมของผู้สอน',
      },
    ],
    sync: {
      driveFolderId: 'custom-folder-id',
      appsScriptUrl: 'https://script.google.com/macros/s/custom/exec',
      lastSyncedAt: '2026-10-25 10:00',
    },
  };

  const upgraded = upgradePersistedKmState(preS23105State, INITIAL_KM_STATE);
  assert.equal(upgraded.seedRevision, 's23105-v1');
  assert.equal(upgraded.sync.driveFolderId, 'custom-folder-id');
  assert.equal(upgraded.sync.appsScriptUrl, 'https://script.google.com/macros/s/custom/exec');
  assert.ok(upgraded.topics.some((t) => t.id === 'custom-topic-user'));

  const upgradedLp = upgraded.topics.find((t) => t.id === 'd1-lesson-plan');
  assert.equal(upgradedLp.menuTitle, 'แผนการจัดการเรียนรู้ ส22107 & ส23105 (18 แผน)');
  assert.ok(upgradedLp.evidenceRows.some((ev) => ev.id === 'ev-lp-3'));
  assert.ok(upgradedLp.evidenceRows.some((ev) => ev.id === 'ev-lp-4'));
  assert.ok(upgradedLp.attachments.some((a) => a.id === 'att-lp-2'));
  assert.ok(upgradedLp.attachments.some((a) => a.id === 'att-user-custom'));
  assert.equal(upgradedLp.workspaceLinks.docsUrl, 'https://docs.google.com/document/d/custom123');

  const upgradedTsar = upgraded.topics.find((t) => t.id === 'd3-tsar');
  assert.ok(upgradedTsar.evidenceRows.some((ev) => ev.id === 'ev-tsar-pdf-4'));
  assert.ok(upgradedTsar.attachments.some((a) => a.id === 'att-tsar-4'));

  const upgradedSub2 = upgraded.profile.taughtSubjects.find((s) => s.id === 'sub-2');
  assert.equal(upgradedSub2.hoursPerWeek, 5);
  const upgradedWl1 = upgraded.workload.find((w) => w.id === 'wl-1');
  assert.equal(upgradedWl1.hoursPerWeek, 17);
});

test('generatePureHtmlGoogleSitesPage supports per-menu embedOnly export for initialTopic and initialPage', () => {
  const topicHtml = generatePureHtmlGoogleSitesPage(INITIAL_KM_STATE, {
    assetBaseUrl: 'https://km.example.com',
    initialTopic: 'd1-lesson-plan',
    embedOnly: true,
    embedMode: 'embed-only',
  });
  assert.ok(topicHtml.includes('<title>แผนการจัดการเรียนรู้ ส22107 &amp; ส23105 (18 แผน)'));
  const topicSeed = JSON.parse(
    topicHtml.match(/<script id="km-seed-json" type="application\/json">([\s\S]*?)<\/script>/)[1]
  );
  assert.equal(topicSeed.config.embedOnly, true);
  assert.equal(topicSeed.config.initialTopic, 'd1-lesson-plan');
  assert.equal(topicSeed.config.initialPage, '');

  const drivePart2Html = generatePureHtmlGoogleSitesPage(INITIAL_KM_STATE, {
    assetBaseUrl: 'https://km.example.com',
    initialPage: 'drive-docs-images',
    initialTab: 'part2',
    embedOnly: true,
  });
  const driveSeed = JSON.parse(
    drivePart2Html.match(/<script id="km-seed-json" type="application\/json">([\s\S]*?)<\/script>/)[1]
  );
  assert.equal(driveSeed.config.embedOnly, true);
  assert.equal(driveSeed.config.initialPage, 'drive-docs-images');
  assert.equal(driveSeed.config.initialTab, 'part2');

  // Execute runtime in VM with minimal DOM to verify it boots directly into the target menu with chrome hidden
  const createEl = (id) => {
    const classes = new Set();
    const attrs = {};
    return {
      id,
      innerHTML: '',
      textContent: '',
      className: '',
      style: {},
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
      },
      setAttribute: (k, v) => { attrs[k] = String(v); },
      getAttribute: (k) => attrs[k] || null,
      addEventListener: () => {},
      querySelector: (sel) => (sel === '#page-content-host' ? createEl('page-content-host') : null),
      querySelectorAll: () => [],
      closest: () => null,
    };
  };

  const runInMockDom = (html) => {
    const seedText = html.match(/<script id="km-seed-json" type="application\/json">([\s\S]*?)<\/script>/)[1];
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    const runtimeCode = scripts[scripts.length - 1][1];
    const elements = {
      'km-seed-json': { textContent: seedText },
      'km-gas-params': { textContent: '{}' },
      'top-header': createEl('top-header'),
      'desktop-sidebar': createEl('desktop-sidebar'),
      'mobile-drawer': createEl('mobile-drawer'),
      'mobile-sidebar-host': createEl('mobile-sidebar-host'),
      'app-footer': createEl('app-footer'),
      'main-viewport': createEl('main-viewport'),
      'modal-root': createEl('modal-root'),
      'toast-root': createEl('toast-root'),
    };
    const hostEl = createEl('page-content-host');
    elements['main-viewport'].querySelector = (sel) => (sel === '#page-content-host' ? hostEl : null);

    const sandbox = {
      window: { location: { search: '', hash: '' }, scrollTo: () => {}, addEventListener: () => {} },
      document: {
        readyState: 'complete',
        getElementById: (id) => elements[id] || null,
        addEventListener: () => {},
        createElement: () => createEl('tmp'),
      },
      URLSearchParams,
      URL,
      localStorage: { getItem: () => null, setItem: () => {} },
      setTimeout,
      clearTimeout,
      fetch: () => Promise.resolve({ ok: false }),
      console,
    };
    sandbox.window.document = sandbox.document;
    vm.runInNewContext(runtimeCode, sandbox);
    return { elements, hostEl };
  };

  const topicBoot = runInMockDom(topicHtml);
  assert.equal(topicBoot.elements['top-header'].classList.contains('hidden'), true);
  assert.equal(topicBoot.elements['desktop-sidebar'].classList.contains('hidden'), true);
  assert.equal(topicBoot.elements['app-footer'].classList.contains('hidden'), true);
  assert.ok(topicBoot.hostEl.innerHTML.includes('แผนการจัดการเรียนรู้'));
  assert.equal(topicBoot.hostEl.innerHTML.includes('แก้ไขบันทึก'), false);

  const careerHtml = generatePureHtmlGoogleSitesPage(INITIAL_KM_STATE, {
    assetBaseUrl: 'https://km.example.com',
    initialPage: 'profile-career',
    embedOnly: true,
  });
  const careerBoot = runInMockDom(careerHtml);
  assert.equal(careerBoot.elements['top-header'].classList.contains('hidden'), true);
  assert.ok(careerBoot.hostEl.innerHTML.includes('ประวัติการทำงาน'));

  const customSplitHtml = generatePureHtmlGoogleSitesPage(INITIAL_KM_STATE, {
    assetBaseUrl: 'https://km.example.com',
    initialPage: 'profile-career',
    embedOnly: true,
    customTitle: 'เมนูประวัติการทำงาน (กำหนดเอง)',
    customLink: 'https://sites.google.com/view/km-patchara/career-custom',
  });
  assert.ok(customSplitHtml.includes('<title>เมนูประวัติการทำงาน (กำหนดเอง) · '));
  const customSeed = JSON.parse(
    customSplitHtml.match(/<script id="km-seed-json" type="application\/json">([\s\S]*?)<\/script>/)[1]
  );
  assert.equal(customSeed.config.customTitle, 'เมนูประวัติการทำงาน (กำหนดเอง)');
  assert.equal(customSeed.config.customLink, 'https://sites.google.com/view/km-patchara/career-custom');
  const customBoot = runInMockDom(customSplitHtml);
  assert.ok(customBoot.elements['main-viewport'].innerHTML.includes('เมนูประวัติการทำงาน (กำหนดเอง)'));
  assert.ok(customBoot.elements['main-viewport'].innerHTML.includes('https://sites.google.com/view/km-patchara/career-custom'));
});
