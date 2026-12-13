import { INITIAL_KM_STATE } from '../data/seedData.js';
import { DRIVE_FOLDERS_CONFIG, isAppsScriptDevUrl } from '../utils/driveAlbums.js';
import { testAppsScriptConnection } from '../utils/googleWorkspace.js';
import { generateAppsScriptCode, validateAppsScriptUrl } from '../utils/kmLogic.js';
import { generatePureHtmlGoogleSitesPage } from '../utils/pureHtmlExport.js';
import { buildAppUrl, buildGoogleSitesMenuCatalog } from '../utils/urlParams.js';
import { escapeHtml, safeUrl } from './dom.js';
import { iconSvg } from './icons.js';

let gsBannerOverride = '';
let gsAvatarOverride = '';
let gsShowCodePreview = false;
let gsShowSplitCodePreview = false;
let gsNotice = '';
let gsError = '';
let gsSplitTarget = 'page:home';
let gsSplitEmbedOnly = true;
let gsSplitDirFilter = 'all';
let gsSplitSearch = '';
let gsDirectoryFilter = 'all';
let gsParamTarget = 'page:home';
let gsParamTab = 'part1';
let gsParamEmbed = true;
let gsParamIncludeApi = false;
let gsParamBaseUrl = '';
let gsApiBuilderInput = '';
let gsApiTesting = false;
let gsApiTestResult = null;
let gsShowApiInstallGuide = true;

function resolveAppsScriptBuilderInput(rawValue) {
  const trimmed = String(rawValue || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      url: '',
      error: 'กรุณากรอก Deployment ID (เช่น AKfycb...) หรือ Web App URL ที่ลงท้ายด้วย /exec',
    };
  }
  if (/^[a-zA-Z0-9_-]{20,180}$/.test(trimmed)) {
    return validateAppsScriptUrl(`https://script.google.com/macros/s/${trimmed}/exec`);
  }
  if (isAppsScriptDevUrl(trimmed)) {
    return {
      valid: false,
      url: trimmed,
      error:
        'ลิงก์นี้เป็นโหมดทดสอบ (/dev) ซึ่งเรียกใช้งานจากภายนอกไม่ได้ กรุณากด Deploy → Web app (Anyone) แล้วคัดลอกลิงก์ที่ลงท้าย /exec มาวางแทน',
    };
  }
  return validateAppsScriptUrl(trimmed);
}

function downloadTextFile(fileName, content, mimeType = 'text/html;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function legacyCopyFallback(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.className = 'sr-only';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(ta);
  return ok;
}

function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function truncateDiagramText(value, maxLen = 28) {
  const clean = String(value ?? '').trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

function buildMenuStructureSvg(enrichedCatalog, categories, profile) {
  const coreByCategory = new Map();
  enrichedCatalog
    .filter((item) => item.kind === 'page')
    .forEach((item) => {
      const catName = item.realCategoryLabel || 'หน้าหลักและภาพรวม';
      if (!coreByCategory.has(catName)) coreByCategory.set(catName, []);
      coreByCategory.get(catName).push(item);
    });

  const sortedCategories = (Array.isArray(categories) ? categories : [])
    .slice()
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const groups = [];
  for (const [catTitle, items] of coreByCategory.entries()) {
    groups.push({ title: catTitle, kindLabel: 'ส่วนหลักของเว็บ', items });
  }
  sortedCategories.forEach((cat) => {
    const items = enrichedCatalog.filter(
      (item) => item.kind === 'topic' && item.domainId === cat.id
    );
    groups.push({ title: cat.title, kindLabel: 'หมวดหัวข้อ KM', items });
  });

  const SVG_W = 1200;
  const LEFT_X = 24;
  const COL_W = 374;
  const COL_GAP = 15;
  const ROOT_X = 180;
  const ROOT_W = 840;
  const ROOT_Y = 20;
  const ROOT_H = 68;
  const ROW_START_Y = 122;
  const ROW_GAP = 28;
  const CARD_HEADER_H = 64;
  const ITEM_H = 34;
  const ITEM_GAP = 6;

  const rowLayouts = [];
  let cursorY = ROW_START_Y;
  for (let i = 0; i < groups.length; i += 3) {
    const slice = groups.slice(i, i + 3);
    const maxItems = Math.max(1, ...slice.map((g) => g.items.length));
    const cardH = CARD_HEADER_H + 10 + maxItems * (ITEM_H + ITEM_GAP) + 8;
    rowLayouts.push({ y: cursorY, cardH, groups: slice, startIdx: i });
    cursorY += cardH + ROW_GAP;
  }

  const legendY = cursorY + 2;
  const totalHeight = legendY + 56;
  const teacherName = profile?.fullName || 'นางสาวพัชรา ทาเอื้อ';
  const schoolName = profile?.schoolName || 'โรงเรียนนครสวรรค์';

  const connectors = [];
  if (rowLayouts.length > 0) {
    const firstRow = rowLayouts[0];
    const barY = ROOT_Y + ROOT_H + 18;
    connectors.push(
      `<line x1="${SVG_W / 2}" y1="${ROOT_Y + ROOT_H}" x2="${SVG_W / 2}" y2="${barY}" stroke="#9A5DAE" stroke-width="2.5" />`
    );
    const firstColsCount = firstRow.groups.length;
    const minCenterX = LEFT_X + COL_W / 2;
    const maxCenterX = LEFT_X + (firstColsCount - 1) * (COL_W + COL_GAP) + COL_W / 2;
    if (firstColsCount > 1) {
      connectors.push(
        `<line x1="${minCenterX}" y1="${barY}" x2="${maxCenterX}" y2="${barY}" stroke="#9A5DAE" stroke-width="2.5" />`
      );
    }
    firstRow.groups.forEach((_, colIdx) => {
      const cx = LEFT_X + colIdx * (COL_W + COL_GAP) + COL_W / 2;
      connectors.push(
        `<line x1="${cx}" y1="${barY}" x2="${cx}" y2="${firstRow.y}" stroke="#9A5DAE" stroke-width="2.5" />`
      );
    });

    if (rowLayouts.length > 1) {
      const lastRow = rowLayouts[rowLayouts.length - 1];
      const spineEndBarY = lastRow.y - 14;
      connectors.push(
        `<line x1="${SVG_W / 2}" y1="${barY}" x2="${SVG_W / 2}" y2="${spineEndBarY}" stroke="#B98CCA" stroke-width="2" stroke-dasharray="5 4" />`
      );
      rowLayouts.slice(1).forEach((row) => {
        const rBarY = row.y - 14;
        const rCols = row.groups.length;
        const rMinX = LEFT_X + COL_W / 2;
        const rMaxX = LEFT_X + (rCols - 1) * (COL_W + COL_GAP) + COL_W / 2;
        if (rCols > 1) {
          connectors.push(
            `<line x1="${rMinX}" y1="${rBarY}" x2="${rMaxX}" y2="${rBarY}" stroke="#B98CCA" stroke-width="2" />`
          );
        }
        row.groups.forEach((_, colIdx) => {
          const cx = LEFT_X + colIdx * (COL_W + COL_GAP) + COL_W / 2;
          connectors.push(
            `<line x1="${cx}" y1="${rBarY}" x2="${cx}" y2="${row.y}" stroke="#B98CCA" stroke-width="2" />`
          );
        });
      });
    }
  }

  const cardsSvg = rowLayouts
    .map((row) =>
      row.groups
        .map((group, colIdx) => {
          const globalIdx = row.startIdx + colIdx;
          const cardX = LEFT_X + colIdx * (COL_W + COL_GAP);
          const cardY = row.y;
          const items = group.items || [];
          const treeX = cardX + 20;
          const itemX = cardX + 34;
          const itemW = COL_W - 48;

          const lastItemMidY =
            items.length > 0
              ? cardY + CARD_HEADER_H + 10 + (items.length - 1) * (ITEM_H + ITEM_GAP) + ITEM_H / 2
              : cardY + CARD_HEADER_H + 10;

          const itemsSvg =
            items.length === 0
              ? `<text x="${cardX + COL_W / 2}" y="${cardY + CARD_HEADER_H + 34}" text-anchor="middle" font-size="11.5" fill="#71717A" font-family="Tahoma, sans-serif">ยังไม่มีเมนูย่อยในหมวดนี้</text>`
              : `<line x1="${treeX}" y1="${cardY + CARD_HEADER_H}" x2="${treeX}" y2="${lastItemMidY}" stroke="#C4A1D3" stroke-width="2" />` +
                items
                  .map((it, idx) => {
                    const iy = cardY + CARD_HEADER_H + 10 + idx * (ITEM_H + ITEM_GAP);
                    const midY = iy + ITEM_H / 2;
                    return `<g>
                      <line x1="${treeX}" y1="${midY}" x2="${itemX}" y2="${midY}" stroke="#C4A1D3" stroke-width="2" />
                      <circle cx="${treeX}" cy="${midY}" r="3" fill="#742B90" />
                      <rect x="${itemX}" y="${iy}" width="${itemW}" height="${ITEM_H}" rx="8" fill="#FAF6FB" stroke="#D5B9E1" stroke-width="1.2" />
                      <rect x="${itemX + 7}" y="${iy + 7}" width="24" height="20" rx="5" fill="#EDE0F4" />
                      <text x="${itemX + 19}" y="${iy + 21}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#531D69" font-family="monospace">${String(idx + 1).padStart(2, '0')}</text>
                      <text x="${itemX + 38}" y="${iy + 21}" font-size="11.5" font-weight="600" fill="#1F2937" font-family="Tahoma, sans-serif">${escapeXml(truncateDiagramText(it.label, 27))}</text>
                      <rect x="${itemX + itemW - 62}" y="${iy + 8}" width="55" height="18" rx="5" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="1" />
                      <text x="${itemX + itemW - 34.5}" y="${iy + 20.5}" text-anchor="middle" font-size="9" font-weight="700" fill="#047857" font-family="Tahoma, sans-serif">Embed</text>
                    </g>`;
                  })
                  .join('');

          return `<g>
            <rect x="${cardX}" y="${cardY}" width="${COL_W}" height="${row.cardH}" rx="14" fill="#FFFFFF" stroke="#B98CCA" stroke-width="1.5" />
            <rect x="${cardX}" y="${cardY}" width="${COL_W}" height="${CARD_HEADER_H}" rx="14" fill="#742B90" />
            <rect x="${cardX}" y="${cardY + CARD_HEADER_H - 14}" width="${COL_W}" height="14" fill="#742B90" />
            <rect x="${cardX + 12}" y="${cardY + 10}" width="74" height="20" rx="6" fill="#FBBF24" />
            <text x="${cardX + 49}" y="${cardY + 24}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#2A0F35" font-family="Tahoma, sans-serif">หมวดที่ ${globalIdx + 1}</text>
            <text x="${cardX + 94}" y="${cardY + 24}" font-size="10.5" font-weight="600" fill="#FDE68A" font-family="Tahoma, sans-serif">${escapeXml(group.kindLabel)}</text>
            <rect x="${cardX + COL_W - 88}" y="${cardY + 10}" width="76" height="20" rx="6" fill="#531D69" />
            <text x="${cardX + COL_W - 50}" y="${cardY + 24}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#FFFFFF" font-family="Tahoma, sans-serif">${items.length} เมนูย่อย</text>
            <text x="${cardX + 14}" y="${cardY + 50}" font-size="13" font-weight="700" fill="#FFFFFF" font-family="Tahoma, sans-serif">${escapeXml(truncateDiagramText(group.title, 34))}</text>
            ${itemsSvg}
          </g>`;
        })
        .join('')
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_W} ${totalHeight}" width="${SVG_W}" height="${totalHeight}" role="img" aria-label="แผนผังโครงสร้างหมวดหมู่หลักและเมนูย่อยสำหรับ Google Sites">
    <defs>
      <linearGradient id="gsRootGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#531D69" />
        <stop offset="50%" stop-color="#742B90" />
        <stop offset="100%" stop-color="#9A5DAE" />
      </linearGradient>
    </defs>
    <rect width="${SVG_W}" height="${totalHeight}" rx="16" fill="#FAF6FB" />
    ${connectors.join('')}
    <g>
      <rect x="${ROOT_X}" y="${ROOT_Y}" width="${ROOT_W}" height="${ROOT_H}" rx="14" fill="url(#gsRootGrad)" stroke="#FBBF24" stroke-width="2" />
      <text x="${SVG_W / 2}" y="${ROOT_Y + 28}" text-anchor="middle" font-size="17" font-weight="700" fill="#FFFFFF" font-family="Tahoma, sans-serif">โครงสร้างหมวดหมู่หลักและเมนูย่อย · Google Sites (${escapeXml(teacherName)} · ${escapeXml(schoolName)})</text>
      <text x="${SVG_W / 2}" y="${ROOT_Y + 50}" text-anchor="middle" font-size="12" font-weight="600" fill="#FDE68A" font-family="Tahoma, sans-serif">${groups.length} หมวดหมู่หลัก (New menu section) → ${enrichedCatalog.length} เมนูย่อย (Add subpage + วางโค้ด HTML แยกหน้า ไม่ต้องเขียนพารามิเตอร์)</text>
    </g>
    ${cardsSvg}
    <g>
      <rect x="24" y="${legendY}" width="${SVG_W - 48}" height="38" rx="10" fill="#FFFFFF" stroke="#D5B9E1" stroke-width="1.2" />
      <rect x="42" y="${legendY + 10}" width="18" height="18" rx="4" fill="#742B90" />
      <text x="68" y="${legendY + 23}" font-size="11.5" font-weight="700" fill="#431853" font-family="Tahoma, sans-serif">หมวดหมู่หลัก = ส่วนเมนูใหม่ (New menu section)</text>
      <rect x="400" y="${legendY + 10}" width="18" height="18" rx="4" fill="#FAF6FB" stroke="#D5B9E1" stroke-width="1.2" />
      <text x="426" y="${legendY + 23}" font-size="11.5" font-weight="700" fill="#1F2937" font-family="Tahoma, sans-serif">เมนูย่อย = หน้าย่อย (Add subpage) วาง Embed Code แยกหน้า</text>
      <rect x="845" y="${legendY + 10}" width="54" height="18" rx="4" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="1" />
      <text x="872" y="${legendY + 23}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#047857" font-family="Tahoma, sans-serif">Embed</text>
      <text x="907" y="${legendY + 23}" font-size="11.5" font-weight="700" fill="#047857" font-family="Tahoma, sans-serif">คัดลอกใส่ได้ทันที ไม่ต้องเขียนพารามิเตอร์</text>
    </g>
  </svg>`;
}

export function mountGoogleSitesExportView(container, actions) {
  const initial = actions.getState();
  let driveFolderIdInput = initial.sync.driveFolderId || INITIAL_KM_STATE.sync.driveFolderId;
  let scriptUrlInput = initial.sync.appsScriptUrl || '';

  const buildHtmlOutput = (embedMode, extraOptions = {}) => {
    const latest = actions.getState();
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return generatePureHtmlGoogleSitesPage(latest, {
      appsScriptUrl: scriptUrlInput.trim(),
      assetBaseUrl: origin,
      bannerUrlOverride: gsBannerOverride.trim() || undefined,
      avatarUrlOverride: gsAvatarOverride.trim() || undefined,
      embedMode,
      ...extraOptions,
    });
  };

  const buildHtmlForMenuEntry = (entry, embedOnly = gsSplitEmbedOnly) => {
    return buildHtmlOutput(embedOnly ? 'embed-only' : 'google-sites', {
      embedOnly,
      initialPage: entry.page || '',
      initialTopic: entry.topic || '',
      initialTab: entry.tab || '',
    });
  };

  const computeUrlForOptions = ({ page = '', topic = '', tab = '' }) => {
    const fallbackOrigin =
      typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://example.com/';
    const rawBase = gsParamBaseUrl.trim() || fallbackOrigin;
    const validScript = validateAppsScriptUrl(scriptUrlInput.trim());
    const canAttachApi = validScript.valid && !isAppsScriptDevUrl(validScript.url);
    return buildAppUrl({
      baseUrl: rawBase,
      page: topic ? '' : page,
      topic,
      tab: page === 'drive-docs-images' ? tab : '',
      embed: gsParamEmbed,
      api: gsParamIncludeApi && canAttachApi ? validScript.url : '',
    });
  };

  const computeParamUrl = () => {
    const isTopic = gsParamTarget.startsWith('topic:');
    const targetVal = gsParamTarget.replace(/^(page|topic):/, '');
    return computeUrlForOptions({
      page: isTopic ? '' : targetVal,
      topic: isTopic ? targetVal : '',
      tab: targetVal === 'drive-docs-images' ? gsParamTab : '',
    });
  };

  const copyTextSafely = async (text, noticeMsg, toastMsg) => {
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      copied = legacyCopyFallback(text);
    }
    if (copied) {
      gsError = '';
      gsNotice = noticeMsg;
      actions.showToast(toastMsg);
    } else {
      gsNotice = '';
      gsError = 'ไม่สามารถคัดลอกอัตโนมัติได้ กรุณากดดูตัวอย่างโค้ดหรือดาวน์โหลดไฟล์แทน';
      actions.showToast('คัดลอกไปยังคลิปบอร์ดไม่สำเร็จ');
    }
    render();
  };

  const render = () => {
    const state = actions.getState();
    const scriptCheck = validateAppsScriptUrl(scriptUrlInput);
    const catalog = buildGoogleSitesMenuCatalog(state.topics);
    const selectedSplitEntry =
      catalog.find((item) => item.key === gsSplitTarget) || catalog[0];

    const htmlCode = buildHtmlOutput('google-sites');
    const byteSizeKb = Math.round(new Blob([htmlCode]).size / 1024);

    const splitHtmlCode = buildHtmlForMenuEntry(selectedSplitEntry, gsSplitEmbedOnly);
    const splitByteSizeKb = Math.round(new Blob([splitHtmlCode]).size / 1024);
    const splitFileName = `km-${selectedSplitEntry.fileSlug}.html`;
    const splitTestUrl = safeUrl(
      buildAppUrl({
        baseUrl: typeof window !== 'undefined' ? `${window.location.origin}/` : '',
        page: selectedSplitEntry.page,
        topic: selectedSplitEntry.topic,
        tab: selectedSplitEntry.tab,
        embed: gsSplitEmbedOnly,
      }),
      '#'
    );

    const appsScriptCode = generateAppsScriptCode(driveFolderIdInput || state.sync.driveFolderId);
    const activeFolderId = (driveFolderIdInput || state.sync.driveFolderId || INITIAL_KM_STATE.sync.driveFolderId).trim();
    const isCurrentDevApi = isAppsScriptDevUrl(scriptUrlInput);
    const isReadyExecApi = scriptCheck.valid && !isCurrentDevApi;
    const activeExecApiUrl = isReadyExecApi ? scriptCheck.url : '';
    const apiEndpointSep = activeExecApiUrl.includes('?') ? '&' : '?';
    const apiPingUrl = activeExecApiUrl
      ? `${activeExecApiUrl}${apiEndpointSep}mode=ping&folderId=${encodeURIComponent(activeFolderId)}`
      : '';
    const apiAlbumsUrl = activeExecApiUrl
      ? `${activeExecApiUrl}${apiEndpointSep}action=getAlbums&folderId=${encodeURIComponent(activeFolderId)}`
      : '';
    const defaultSystemApiUrl = DRIVE_FOLDERS_CONFIG.apiUrl;
    const defaultOrigin =
      typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://example.com/';
    const builtParamUrl = computeParamUrl();
    const safeOpenParamUrl = safeUrl(builtParamUrl, '#');
    const isHttpWarn = /^http:\/\//i.test(builtParamUrl);
    const isBadSchemeWarn = Boolean(builtParamUrl) && !/^https?:\/\//i.test(builtParamUrl);
    const hasParamWarn = isHttpWarn || isBadSchemeWarn;

    const catMap = new Map((state.categories || []).map((c) => [c.id, c]));
    const topicMap = new Map((state.topics || []).map((t) => [t.id, t]));
    const enrichedCatalog = catalog.map((item) => {
      if (item.kind === 'topic') {
        const tp = topicMap.get(item.topic);
        const cat = tp ? catMap.get(tp.domainId) : null;
        return {
          ...item,
          domainId: tp?.domainId || 'topics',
          realCategoryLabel: cat?.title || item.categoryLabel,
          indicatorCode: tp?.indicatorCode || '',
        };
      }
      return {
        ...item,
        domainId: 'core',
        realCategoryLabel: item.categoryLabel,
        indicatorCode: '',
      };
    });

    const coreCatalog = enrichedCatalog.filter((item) => item.kind === 'page');
    const topicCatalog = enrichedCatalog.filter((item) => item.kind === 'topic');
    const filteredCatalog =
      gsDirectoryFilter === 'core'
        ? coreCatalog
        : gsDirectoryFilter === 'topics'
          ? topicCatalog
          : enrichedCatalog;

    const getSplitFilteredRows = () => {
      const q = gsSplitSearch.trim().toLowerCase();
      return enrichedCatalog.filter((item) => {
        if (gsSplitDirFilter === 'core' && item.kind !== 'page') return false;
        if (
          gsSplitDirFilter !== 'all' &&
          gsSplitDirFilter !== 'core' &&
          item.domainId !== gsSplitDirFilter
        ) {
          return false;
        }
        if (!q) return true;
        const haystack = `${item.label} ${item.realCategoryLabel} ${item.indicatorCode} km-${item.fileSlug}.html`.toLowerCase();
        return haystack.includes(q);
      });
    };

    const buildSplitDirectoryRowsHtml = (rows) => {
      if (!rows.length) {
        return `<tr><td colspan="4" class="px-4 py-6 text-center text-xs text-zinc-500">ไม่พบชื่อเมนูหรือหมวดหมู่ที่ตรงกับคำค้นหา</td></tr>`;
      }
      return rows
        .map((item, idx) => {
          const isSelected = item.key === gsSplitTarget;
          const fileName = `km-${item.fileSlug}.html`;
          return `<tr class="border-b border-zinc-100 transition-colors ${
            isSelected ? 'bg-[#F6EFF9]' : 'hover:bg-[#FAF6FB]/70'
          }">
            <td class="px-3 py-2.5 text-center font-mono text-xs text-zinc-500 tabular-nums">${String(idx + 1).padStart(2, '0')}</td>
            <td class="px-3 py-2.5">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-xs font-bold text-black">${escapeHtml(item.label)}</span>
                ${
                  isSelected
                    ? '<span class="rounded bg-[#742B90] px-1.5 py-0.5 text-[10px] font-bold text-white">กำลังเลือก</span>'
                    : ''
                }
              </div>
              <div class="mt-0.5 text-[11px] font-medium text-[#531D69]">หมวดหมู่: ${escapeHtml(item.realCategoryLabel)}${
                item.indicatorCode ? ` · ตัวชี้วัด ${escapeHtml(item.indicatorCode)}` : ''
              }</div>
            </td>
            <td class="px-3 py-2.5">
              <div class="text-xs font-semibold text-black">ตั้งชื่อหน้าเว็บ: <span class="text-[#742B90]">${escapeHtml(item.label)}</span></div>
              <div class="mt-0.5 text-[11px] text-zinc-600">จัดไว้ใต้หมวด: <span class="font-medium text-zinc-800">${escapeHtml(item.realCategoryLabel)}</span> · ไฟล์ <code class="font-mono text-[#742B90]">${escapeHtml(fileName)}</code></div>
              <div class="mt-0.5 text-[10px] font-semibold text-emerald-700">ฝังโค้ดแยกหน้าโดยตรง (ไม่ต้องเขียนพารามิเตอร์)</div>
            </td>
            <td class="px-3 py-2.5 text-right whitespace-nowrap">
              <div class="inline-flex flex-wrap items-center justify-end gap-1.5">
                <button type="button" data-split-row-copy-html="${escapeHtml(item.key)}" class="inline-flex items-center gap-1 rounded-lg bg-[#742B90] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#581E6E] whitespace-nowrap shrink-0">
                  ${iconSvg('code', 'h-3 w-3')}
                  <span>คัดลอกโค้ด HTML</span>
                </button>
                <button type="button" data-split-row-preview-html="${escapeHtml(item.key)}" class="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-black hover:bg-zinc-50 whitespace-nowrap shrink-0">
                  ${iconSvg('file-text', 'h-3 w-3')}
                  <span>ดูโค้ด</span>
                </button>
                <button type="button" data-split-row-dl-html="${escapeHtml(item.key)}" class="inline-flex items-center gap-1 rounded-lg border border-[#D5B9E1] bg-[#FAF6FB] px-2.5 py-1.5 text-[11px] font-semibold text-[#431853] hover:bg-[#F0E4F5] whitespace-nowrap shrink-0">
                  ${iconSvg('download', 'h-3 w-3')}
                  <span>โหลด .html</span>
                </button>
              </div>
            </td>
          </tr>`;
        })
        .join('');
    };

    const splitFilteredRows = getSplitFilteredRows();
    const splitFilterButtonsHtml = [
      { id: 'all', label: `ทั้งหมด (${enrichedCatalog.length})` },
      { id: 'core', label: `หน้าหลัก & ครู (${coreCatalog.length})` },
      ...(state.categories || []).map((cat, idx) => {
        const count = topicCatalog.filter((t) => t.domainId === cat.id).length;
        return {
          id: cat.id,
          label: `หมวด ${idx + 1}: ${cat.title} (${count})`,
        };
      }),
    ]
      .map(
        (tab) =>
          `<button type="button" data-split-dir-filter="${escapeHtml(tab.id)}" class="rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
            gsSplitDirFilter === tab.id
              ? 'bg-[#742B90] text-white shadow-xs'
              : 'text-[#431853] hover:bg-white'
          }">${escapeHtml(tab.label)}</button>`
      )
      .join('');

    const menuStructureSvg = buildMenuStructureSvg(
      enrichedCatalog,
      state.categories,
      state.profile
    );
    const menuStructureImgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(menuStructureSvg)}`;

    const menuOptGroupsHtml = `
      <optgroup label="หน้าหลัก ข้อมูลครู และคลังไฟล์ (${coreCatalog.length} หน้า)">
        ${coreCatalog
          .map(
            (item) =>
              `<option value="${escapeHtml(item.key)}" ${
                gsSplitTarget === item.key ? 'selected' : ''
              }>${escapeHtml(item.label)} (${escapeHtml(item.realCategoryLabel)})</option>`
          )
          .join('')}
      </optgroup>
      <optgroup label="หัวข้อ KM รายหมวด (${topicCatalog.length} เมนู)">
        ${topicCatalog
          .map(
            (item) =>
              `<option value="${escapeHtml(item.key)}" ${
                gsSplitTarget === item.key ? 'selected' : ''
              }>${escapeHtml(item.label)} — ${escapeHtml(item.realCategoryLabel)}</option>`
          )
          .join('')}
      </optgroup>`;

    const directoryRowsHtml = filteredCatalog
      .map((item, idx) => {
        const paramUrl = computeUrlForOptions({
          page: item.page,
          topic: item.topic,
          tab: item.tab,
        });
        const queryOnly = buildAppUrl({
          page: item.page,
          topic: item.topic,
          tab: item.tab,
          embed: gsParamEmbed,
        });
        return `<tr class="border-b border-zinc-100 hover:bg-[#FAF6FB]/60">
          <td class="px-3 py-2.5 text-center font-mono text-xs text-zinc-500 tabular-nums">${String(idx + 1).padStart(2, '0')}</td>
          <td class="px-3 py-2.5">
            <div class="text-xs font-bold text-black">${escapeHtml(item.label)}</div>
            <div class="text-[11px] text-zinc-500">${escapeHtml(item.categoryLabel)}</div>
          </td>
          <td class="px-3 py-2.5">
            <div class="font-mono text-[11px] font-semibold text-[#742B90]">${escapeHtml(queryOnly || '?embed=1')}</div>
            <div class="max-w-xs truncate font-mono text-[11px] text-zinc-500" title="${escapeHtml(paramUrl)}">${escapeHtml(paramUrl)}</div>
          </td>
          <td class="px-3 py-2.5 text-right whitespace-nowrap">
            <div class="inline-flex flex-wrap items-center justify-end gap-1.5">
              <button type="button" data-row-copy-url="${escapeHtml(item.key)}" class="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-black hover:bg-zinc-50 whitespace-nowrap shrink-0">
                ${iconSvg('link', 'h-3 w-3')}
                <span>คัดลอกลิงก์</span>
              </button>
              <button type="button" data-row-copy-html="${escapeHtml(item.key)}" class="inline-flex items-center gap-1 rounded-lg bg-[#742B90] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#581E6E] whitespace-nowrap shrink-0">
                ${iconSvg('code', 'h-3 w-3')}
                <span>คัดลอก Embed HTML</span>
              </button>
              <button type="button" data-row-dl-html="${escapeHtml(item.key)}" class="inline-flex items-center gap-1 rounded-lg border border-[#D5B9E1] bg-[#FAF6FB] px-2.5 py-1.5 text-[11px] font-semibold text-[#431853] hover:bg-[#F0E4F5] whitespace-nowrap shrink-0">
                ${iconSvg('download', 'h-3 w-3')}
                <span>โหลด .html</span>
              </button>
            </div>
          </td>
        </tr>`;
      })
      .join('');

    container.innerHTML = `<div class="space-y-6">
      <header class="overflow-hidden rounded-2xl border-[1.5px] border-[#B98CCA] bg-white shadow-[0_4px_20px_-2px_rgba(116,43,144,0.08)]">
        <div class="flex flex-col justify-between gap-4 bg-gradient-to-r from-[#531D69] via-[#742B90] to-[#9A5DAE] px-5 py-5 text-white sm:px-6 lg:flex-row lg:items-center">
          <div>
            <div class="text-xs font-semibold text-[#FDE68A]">PURE HTML5 EXPORT · GOOGLE SITES &amp; GOOGLE DRIVE</div>
            <h1 class="mt-1 font-display text-lg font-bold tracking-tight text-white sm:text-2xl">ส่งออกระบบเป็น Pure HTML5 เพื่อนำขึ้น Google Sites</h1>
            <p class="mt-1 text-xs text-purple-100">สร้างโค้ด HTML แบบทั้งระบบหรือแบบแยกหน้าเนื้อหาแต่ละเมนู พร้อมลิงก์พารามิเตอร์สำหรับนำไปวางใน Google Sites ได้โดยตรง</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/km-google-sites.html"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25 whitespace-nowrap shrink-0"
            >
              ${iconSvg('external-link', 'h-3.5 w-3.5 text-[#FDE68A]')}
              <span>เปิดดูตัวอย่าง Pure HTML</span>
            </a>
            <button type="button" id="gs-download-html-btn" class="inline-flex items-center gap-1.5 rounded-lg bg-[#FBBF24] px-4 py-2 text-xs font-bold text-[#2A0F35] hover:bg-[#F59E0B] whitespace-nowrap shrink-0 shadow-sm">
              ${iconSvg('download', 'h-4 w-4')}
              <span>ดาวน์โหลดทั้งระบบ (${byteSizeKb} KB)</span>
            </button>
          </div>
        </div>
      </header>

      ${gsNotice ? `<div role="status" class="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">${escapeHtml(gsNotice)}</div>` : ''}
      ${gsError ? `<div role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">${escapeHtml(gsError)}</div>` : ''}

      <section class="overflow-hidden rounded-2xl border border-[#D5B9E1] bg-white shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#742B90] to-[#9A5DAE] px-4 py-3 text-white">
          <div>
            <h2 class="m-0 flex items-center gap-2 font-display text-sm font-bold text-white">
              ${iconSvg('save', 'h-4 w-4 text-[#FDE68A]')}
              <span>1. ตั้งค่า Google Drive และลิงก์รูปภาพก่อนส่งออก HTML</span>
            </h2>
            <p class="mt-0.5 text-[11px] text-purple-100">ไฟล์ HTML ที่ส่งออกจะบรรจุข้อมูลทั้งหมดในไฟล์เดียว พร้อมลิงก์คลังไฟล์ Google Drive และสามารถแก้ไขข้อมูลเพิ่มเติมได้ในเบราว์เซอร์ของผู้ใช้งาน</p>
          </div>
          <button type="button" id="gs-save-cfg-btn" class="inline-flex items-center gap-1.5 rounded-lg bg-[#FBBF24] px-3.5 py-1.5 text-xs font-bold text-[#2A0F35] hover:bg-[#F59E0B] whitespace-nowrap shrink-0">
            ${iconSvg('save', 'h-3.5 w-3.5')}
            <span>บันทึกการตั้งค่า</span>
          </button>
        </div>

        <div class="p-4 sm:p-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label for="gs-drive-folder-input" class="block text-xs font-semibold text-black">Google Drive Folder ID (คลังเอกสารและภาพกิจกรรม)</label>
            <input id="gs-drive-folder-input" type="text" value="${escapeHtml(driveFolderIdInput)}" placeholder="เช่น 1NkaasNsllImra6G4wGQfewpKmbolPP1C" class="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-black" />
            <p class="mt-1 text-[11px] text-zinc-500">ใช้สำหรับลิงก์คลังเอกสาร Google Drive และอัลบั้มภาพกิจกรรมผ่าน Apps Script</p>
          </div>
          <div>
            <label for="gs-script-url-input" class="block text-xs font-semibold text-black">Google Apps Script Web App URL (/exec) (ไม่บังคับ)</label>
            <input id="gs-script-url-input" type="url" value="${escapeHtml(scriptUrlInput)}" placeholder="https://script.google.com/macros/s/.../exec" class="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-black" />
            <p class="mt-1 text-[11px] ${scriptUrlInput.trim() && !scriptCheck.valid ? 'text-red-600' : 'text-zinc-500'}">
              ${scriptUrlInput.trim() && !scriptCheck.valid ? escapeHtml(scriptCheck.error ?? '') : 'ใช้สำหรับโหลดอัลบั้มภาพจาก Google Drive หรือฝังหน้าเว็บผ่าน Apps Script'}
            </p>
          </div>
          <div>
            <label for="gs-banner-url-input" class="block text-xs font-semibold text-black">ลิงก์ภาพแบนเนอร์หัวเว็บ (HTTPS / Google Drive, ไม่บังคับ)</label>
            <input id="gs-banner-url-input" type="url" value="${escapeHtml(gsBannerOverride)}" placeholder="เว้นว่างเพื่อใช้แบนเนอร์ปัจจุบันของระบบ" class="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-black" />
          </div>
          <div>
            <label for="gs-avatar-url-input" class="block text-xs font-semibold text-black">ลิงก์รูปโปรไฟล์ครู (HTTPS / Google Drive, ไม่บังคับ)</label>
            <input id="gs-avatar-url-input" type="url" value="${escapeHtml(gsAvatarOverride)}" placeholder="เว้นว่างเพื่อใช้รูปโปรไฟล์ปัจจุบันของระบบ" class="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-black" />
          </div>
        </div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-[#D5B9E1] bg-white shadow-sm">
        <div class="flex flex-col justify-between gap-2 bg-gradient-to-r from-[#742B90] to-[#9A5DAE] px-4 py-3 text-white sm:flex-row sm:items-center">
          <div>
            <h2 class="m-0 flex items-center gap-2 font-display text-sm font-bold text-white">
              ${iconSvg('layers', 'h-4 w-4 text-[#FDE68A]')}
              <span>2. สารบัญชื่อเมนู/หมวดหมู่ &amp; โค้ด HTML แยกครบทุกหน้าสำหรับ Google Sites (ไม่ต้องเขียนพารามิเตอร์)</span>
            </h2>
            <p class="mt-0.5 text-[11px] text-purple-100">คัดลอกโค้ด HTML ของแต่ละหน้าไปวางใน Google Sites → แทรก → ฝัง → ฝังโค้ด (Embed code) ได้ครบทุกเมนูทันทีโดยไม่ต้องเขียนพารามิเตอร์ต่อท้าย URL</p>
          </div>
          <span class="text-xs font-semibold text-[#FDE68A] tabular-nums shrink-0">${enrichedCatalog.length} หน้าพร้อมฝัง</span>
        </div>

        <div class="p-4 sm:p-5 space-y-5">
          <figure class="overflow-hidden rounded-xl border border-[#D5B9E1] bg-[#FAF6FB] shadow-xs">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6D2F0] bg-white px-3.5 py-2.5">
              <figcaption class="flex items-center gap-2 text-xs font-bold text-[#531D69]">
                ${iconSvg('image', 'h-4 w-4 text-[#742B90]')}
                <span>รูปภาพโครงสร้างหมวดหมู่หลักและเมนูย่อยสำหรับจัดหน้า Google Sites</span>
              </figcaption>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" id="gs-structure-zoom-btn" class="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-black hover:bg-zinc-50 whitespace-nowrap shrink-0">
                  ${iconSvg('maximize-2', 'h-3.5 w-3.5')}
                  <span>ขยายดูภาพใหญ่</span>
                </button>
                <button type="button" id="gs-structure-dl-btn" class="inline-flex items-center gap-1 rounded-lg border border-[#742B90] bg-[#FAF6FB] px-2.5 py-1 text-[11px] font-semibold text-[#742B90] hover:bg-[#F0E4F5] whitespace-nowrap shrink-0">
                  ${iconSvg('download', 'h-3.5 w-3.5')}
                  <span>ดาวน์โหลดภาพ (.svg)</span>
                </button>
              </div>
            </div>
            <div class="p-2.5 sm:p-3">
              <img id="gs-menu-structure-img" src="${escapeHtml(menuStructureImgUrl)}" alt="รูปภาพโครงสร้างหมวดหมู่หลักและเมนูย่อยสำหรับ Google Sites" referrerpolicy="no-referrer" class="w-full h-auto rounded-lg border border-[#E6D2F0] bg-[#FAF6FB]" />
            </div>
          </figure>

          <div class="grid gap-4 lg:grid-cols-12 lg:items-end">
            <div class="lg:col-span-6">
              <label for="gs-split-target" class="block text-xs font-semibold text-black">เลือกเมนูหรือหัวข้อ KM ที่ต้องการสร้างโค้ด HTML แยกหน้า</label>
              <select id="gs-split-target" class="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-black">
                ${menuOptGroupsHtml}
              </select>
            </div>
            <div class="lg:col-span-6 flex flex-wrap items-center gap-2">
              <button type="button" id="gs-split-copy-btn" class="inline-flex items-center gap-1.5 rounded-lg bg-[#742B90] px-4 py-2 text-xs font-semibold text-white hover:bg-[#581E6E] whitespace-nowrap shrink-0">
                ${iconSvg('copy', 'h-3.5 w-3.5')}
                <span>คัดลอกโค้ด Embed HTML เมนูนี้</span>
              </button>
              <button type="button" id="gs-split-download-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-[#742B90] bg-white px-3.5 py-2 text-xs font-semibold text-[#742B90] hover:bg-[#F7F1FA] whitespace-nowrap shrink-0">
                ${iconSvg('download', 'h-3.5 w-3.5')}
                <span>โหลด ${escapeHtml(splitFileName)}</span>
              </button>
              <button type="button" id="gs-split-toggle-preview-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-zinc-50 whitespace-nowrap shrink-0">
                ${iconSvg('file-text', 'h-3.5 w-3.5')}
                <span>${gsShowSplitCodePreview ? 'ซ่อนโค้ดแยกหน้า' : 'ดูตัวอย่างโค้ด'}</span>
              </button>
              <a href="${escapeHtml(splitTestUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 whitespace-nowrap shrink-0">
                ${iconSvg('external-link', 'h-3.5 w-3.5')}
                <span>ดูตัวอย่างหน้า</span>
              </a>
            </div>
          </div>

          <div class="flex flex-col justify-between gap-2 rounded-xl border border-[#D5B9E1] bg-[#FAF6FB] px-3.5 py-2.5 text-xs sm:flex-row sm:items-center">
            <label for="gs-split-embed-only" class="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#431853]">
              <input id="gs-split-embed-only" type="checkbox" ${gsSplitEmbedOnly ? 'checked' : ''} class="h-4 w-4 accent-[#742B90]" />
              <span>ซ่อนแถบนำทางด้านบน เมนูด้านซ้าย และส่วนท้าย (แสดงเฉพาะเนื้อหาของเมนูนี้สำหรับฝัง Google Sites)</span>
            </label>
            <div class="flex flex-wrap items-center gap-2 text-[11px] text-zinc-600 tabular-nums shrink-0">
              <span>เมนู: <strong class="text-black">${escapeHtml(selectedSplitEntry.label)}</strong></span>
              <span aria-hidden="true">·</span>
              <span>ไฟล์: <code class="font-mono text-[#742B90]">${escapeHtml(splitFileName)}</code></span>
              <span aria-hidden="true">·</span>
              <span>ขนาด: <strong class="text-black">${splitByteSizeKb} KB</strong></span>
            </div>
          </div>

          ${
            gsShowSplitCodePreview
              ? `<div id="gs-split-preview-panel" class="space-y-2 rounded-xl border border-[#D5B9E1] bg-zinc-50 p-3.5">
                  <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span class="font-bold text-[#742B90]">ตัวอย่างโค้ด Pure HTML5 แยกหน้า: ${escapeHtml(selectedSplitEntry.label)} (ไม่ต้องเขียนพารามิเตอร์)</span>
                    <span class="font-mono text-[11px] text-zinc-500 tabular-nums">${escapeHtml(splitFileName)} · ${splitByteSizeKb} KB</span>
                  </div>
                  <pre class="max-h-80 overflow-auto rounded-lg border border-zinc-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-zinc-800">${escapeHtml(splitHtmlCode)}</pre>
                </div>`
              : ''
          }

          <div class="rounded-xl border border-[#E6D2F0] bg-[#FAF6FB]/80 p-4 space-y-2">
            <h3 class="m-0 flex items-center gap-2 text-xs font-bold text-[#531D69]">
              ${iconSvg('book-open', 'h-4 w-4 text-[#742B90]')}
              <span>วิธีการตั้งชื่อเมนู/หมวดหมู่ใน Google Sites และวิธีใส่โค้ด HTML แยกหน้า (ไม่ต้องเขียนพารามิเตอร์)</span>
            </h3>
            <ol class="m-0 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-zinc-700">
              <li><strong class="text-black">ตั้งชื่อหมวดหมู่หลัก (แถบเมนูบน/ข้าง):</strong> ใน Google Sites ไปที่แท็บ <span class="font-semibold text-black">หน้าเว็บ (Pages)</span> → กด <span class="font-semibold">+</span> เลือก <span class="font-semibold">ส่วนเมนูใหม่ (New menu section)</span> แล้วตั้งชื่อหมวดหมู่ตามคอลัมน์ <span class="font-semibold text-[#742B90]">หมวดหมู่</span> ในตารางด้านล่าง (เช่น <em>หน้าหลักและภาพรวม</em>, <em>ข้อมูลครูผู้สอน</em>, <em>หลักสูตร โครงการสอน และแผนการจัดการเรียนรู้</em>)</li>
              <li><strong class="text-black">ตั้งชื่อเมนูย่อย / หน้าเว็บ:</strong> กดจุดสามจุดข้างหมวดหมู่ → เลือก <span class="font-semibold">เพิ่มหน้าย่อย (Add subpage)</span> แล้วตั้งชื่อหน้าให้ตรงกับคอลัมน์ <span class="font-semibold text-[#742B90]">ตั้งชื่อหน้าเว็บ</span> (หากชื่อยาวสามารถย่อให้กระชับได้ เช่น <em>แผนฯ ส22107 &amp; ส23105</em>)</li>
              <li><strong class="text-black">วางโค้ด HTML แยกหน้าทันที:</strong> เปิดหน้าที่สร้างไว้ → กด <span class="font-semibold text-black">แทรก (Insert) → ฝัง (Embed) → ฝังโค้ด (Embed code)</span> แล้วกดปุ่ม <span class="font-semibold text-[#742B90]">คัดลอกโค้ด HTML</span> จากตารางด้านล่างมาวางได้ทันที โค้ดแต่ละหน้าจะเปิดตรงหน้านั้นอัตโนมัติโดยไม่ต้องเขียน <code class="font-mono text-[#742B90]">?page=</code> หรือ <code class="font-mono text-[#742B90]">?topic=</code></li>
            </ol>
          </div>

          <div class="space-y-3 border-t border-[#E7D8EF] pt-4">
            <div class="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
              <div>
                <h3 class="text-sm font-bold text-[#431853]">ตารางสารบัญชื่อเมนู / หมวดหมู่ &amp; โค้ด HTML แยกครบทุกหน้า</h3>
                <p class="text-xs text-zinc-600">แสดง <span id="gs-split-dir-count" class="font-bold text-[#742B90] tabular-nums">${splitFilteredRows.length}</span> จาก ${enrichedCatalog.length} หน้า · คัดลอกโค้ด Embed HTML ของแต่ละหน้าได้ทันทีโดยไม่ต้องเขียนพารามิเตอร์</p>
              </div>
              <div class="w-full lg:w-72">
                <label for="gs-split-dir-search" class="sr-only">ค้นหาชื่อเมนูหรือหมวดหมู่</label>
                <input id="gs-split-dir-search" type="search" value="${escapeHtml(gsSplitSearch)}" placeholder="ค้นหาชื่อเมนู หมวดหมู่ หรือชื่อไฟล์..." class="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs text-black placeholder:text-zinc-400" />
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-1 rounded-lg border border-[#E7D8EF] bg-[#FAF6FB] p-1">
              ${splitFilterButtonsHtml}
            </div>

            <div class="overflow-x-auto rounded-xl border border-[#D5B9E1]">
              <table class="w-full border-collapse text-left text-xs">
                <caption class="sr-only">ตารางสารบัญชื่อเมนู หมวดหมู่ วิธีการตั้งชื่อ และโค้ด HTML แยกครบทุกหน้าสำหรับ Google Sites โดยไม่ต้องเขียนพารามิเตอร์</caption>
                <thead>
                  <tr class="border-b border-[#D5B9E1] bg-[#FAF6FB] text-xs font-bold text-[#431853]">
                    <th scope="col" class="w-12 px-3 py-2.5 text-center">#</th>
                    <th scope="col" class="px-3 py-2.5">ชื่อเมนู / หมวดหมู่ในระบบ</th>
                    <th scope="col" class="px-3 py-2.5">การตั้งชื่อเมนูใน Google Sites &amp; ชื่อไฟล์</th>
                    <th scope="col" class="px-3 py-2.5 text-right">โค้ด HTML แยกหน้า (ไม่ต้องเขียนพารามิเตอร์)</th>
                  </tr>
                </thead>
                <tbody id="gs-split-dir-tbody">${buildSplitDirectoryRowsHtml(splitFilteredRows)}</tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <div class="grid gap-5 lg:grid-cols-2">
        <section class="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#D5B9E1] bg-white shadow-sm">
          <div>
            <div class="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#742B90] to-[#9A5DAE] px-4 py-3 text-white">
              <h2 class="m-0 flex items-center gap-2 font-display text-sm font-bold text-white">
                ${iconSvg('code', 'h-4 w-4 text-[#FDE68A]')}
                <span>วิธีที่ 1: วางโค้ด HTML ทั้งระบบลง Google Sites โดยตรง (Embed Code)</span>
              </h2>
            </div>
            <div class="p-4 sm:p-5 space-y-3">
              <p class="text-xs leading-relaxed text-zinc-600">
                เหมาะสำหรับสร้างหน้าเว็บ HTML ทั้งหน้า (พร้อมเมนูนำทางครบทุกหมวด) แล้วนำไปวางใน Google Sites ทันที พร้อมบันทึกการแก้ไขลงในเบราว์เซอร์ได้
              </p>
              <ol class="list-decimal space-y-1.5 pl-4 text-xs text-zinc-700 leading-relaxed">
                <li>กดปุ่ม <span class="font-semibold text-[#742B90]">คัดลอกโค้ด Pure HTML</span> ด้านล่าง</li>
                <li>เปิด <span class="font-semibold text-black">Google Sites</span> → เมนู <span class="font-semibold">แทรก (Insert) → ฝัง (Embed) → ฝังโค้ด (Embed code)</span></li>
                <li>วางโค้ด HTML แล้วกด <span class="font-semibold">ถัดไป → แทรก</span> และปรับขนาดกรอบให้เต็มความกว้างหน้าเว็บ</li>
              </ol>
            </div>
          </div>
          <div class="flex flex-wrap gap-2 border-t border-[#E7D8EF] bg-[#FAF6FB] px-4 py-3">
            <button type="button" id="gs-copy-html-btn" class="inline-flex items-center gap-1.5 rounded-lg bg-[#742B90] px-4 py-2 text-xs font-semibold text-white hover:bg-[#581E6E] whitespace-nowrap shrink-0">
              ${iconSvg('copy', 'h-3.5 w-3.5')}
              <span>คัดลอกโค้ด Pure HTML ทั้งระบบ</span>
            </button>
            <button type="button" id="gs-toggle-preview-code-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-black hover:bg-zinc-50 whitespace-nowrap shrink-0">
              ${iconSvg('file-text', 'h-3.5 w-3.5')}
              <span>${gsShowCodePreview ? 'ซ่อนโค้ด HTML' : 'ดูตัวอย่างโค้ด HTML'}</span>
            </button>
          </div>
        </section>

        <section class="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#D5B9E1] bg-white shadow-sm">
          <div>
            <div class="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#742B90] to-[#9A5DAE] px-4 py-3 text-white">
              <h2 class="m-0 flex items-center gap-2 font-display text-sm font-bold text-white">
                ${iconSvg('folder-sync', 'h-4 w-4 text-[#FDE68A]')}
                <span>วิธีที่ 2: อัปโหลดขึ้น Apps Script (Code.gs + Index.html) แล้วฝัง URL</span>
              </h2>
            </div>
            <div class="p-4 sm:p-5 space-y-3">
              <p class="text-xs leading-relaxed text-zinc-600">
                เหมาะสำหรับการฝังบน Google Sites ด้วย URL พร้อมเชื่อมต่อคลังไฟล์และอัลบั้มภาพจาก Google Drive ผ่าน Google Apps Script
              </p>
              <ol class="list-decimal space-y-1.5 pl-4 text-xs text-zinc-700 leading-relaxed">
                <li>เปิด <span class="font-semibold text-black">script.google.com</span> → สร้างโปรเจกต์ใหม่</li>
                <li>วางโค้ด <span class="font-mono font-semibold text-[#742B90]">Code.gs</span> (รองรับ <span class="font-mono">XFrameOptionsMode.ALLOWALL</span> สำหรับ Google Sites)</li>
                <li>กดปุ่ม <span class="font-semibold">+</span> ข้างคำว่า Files → เลือก <span class="font-semibold">HTML</span> ตั้งชื่อว่า <span class="font-mono font-semibold text-[#742B90]">Index</span> แล้ววางโค้ด <span class="font-mono font-semibold">Index.html</span></li>
                <li>กด <span class="font-semibold">Deploy → New deployment → Web app</span> (Execute as: Me, Who has access: Anyone)</li>
                <li>นำ Web App URL (<span class="font-mono">/exec</span>) ไปวางใน <span class="font-semibold">Google Sites → แทรก → ฝัง → ตาม URL (By URL)</span></li>
              </ol>
            </div>
          </div>
          <div class="flex flex-wrap gap-2 border-t border-[#E7D8EF] bg-[#FAF6FB] px-4 py-3">
            <button type="button" id="gs-copy-codegs-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-[#742B90] bg-white px-3.5 py-2 text-xs font-semibold text-[#742B90] hover:bg-[#F7F1FA] whitespace-nowrap shrink-0">
              ${iconSvg('copy', 'h-3.5 w-3.5')}
              <span>คัดลอกโค้ด Code.gs</span>
            </button>
            <button type="button" id="gs-copy-indexhtml-btn" class="inline-flex items-center gap-1.5 rounded-lg bg-[#742B90] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#581E6E] whitespace-nowrap shrink-0">
              ${iconSvg('copy', 'h-3.5 w-3.5')}
              <span>คัดลอก Index.html</span>
            </button>
            <button type="button" id="gs-download-indexhtml-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-zinc-50 whitespace-nowrap shrink-0">
              ${iconSvg('download', 'h-3.5 w-3.5')}
              <span>โหลด Index.html</span>
            </button>
          </div>
        </section>
      </div>

      <section class="overflow-hidden rounded-2xl border border-[#D5B9E1] bg-white shadow-sm">
        <div class="flex flex-col justify-between gap-2 bg-gradient-to-r from-[#742B90] to-[#9A5DAE] px-4 py-3 text-white sm:flex-row sm:items-center">
          <div>
            <h2 class="m-0 flex items-center gap-2 font-display text-sm font-bold text-white">
              ${iconSvg('globe', 'h-4 w-4 text-[#FDE68A]')}
              <span>3. สร้าง Apps Script API URL (/exec) &amp; ตัวช่วยสร้างลิงก์พารามิเตอร์ (?page / ?topic / ?api= / ?embed=1)</span>
            </h2>
            <p class="mt-0.5 text-[11px] text-purple-100">สร้าง ทดสอบ และติดตั้ง Apps Script Web App API URL พร้อมสร้างลิงก์พารามิเตอร์สำหรับเมนูใน Google Sites</p>
          </div>
          <span class="text-xs font-semibold text-[#FDE68A] self-start sm:self-auto">Apps Script API &amp; Deep-Link Builder</span>
        </div>

        <div class="p-4 sm:p-5 space-y-5">
          <div id="gs-api-creator-panel" class="rounded-xl border border-[#D5B9E1] bg-[#FAF6FB] p-4 space-y-4">
            <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="m-0 flex items-center gap-1.5 text-sm font-bold text-[#431853]">
                  ${iconSvg('sparkles', 'h-4 w-4 text-[#742B90]')}
                  <span>ตัวสร้างและเชื่อมต่อ Apps Script API URL (/exec)</span>
                </h3>
                <span class="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                  isReadyExecApi
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : isCurrentDevApi
                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                      : 'bg-zinc-200 text-zinc-700'
                }">
                  ${
                    isReadyExecApi
                      ? 'พร้อมใช้งาน (/exec)'
                      : isCurrentDevApi
                        ? 'กำลังใช้ลิงก์ทดสอบ (/dev)'
                        : 'ยังไม่ได้ตั้งค่า /exec'
                  }
                </span>
              </div>
              <button type="button" id="gs-toggle-api-guide-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-[#D5B9E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#531D69] hover:bg-[#F3EBF8] self-start sm:self-auto whitespace-nowrap shrink-0">
                ${iconSvg('book-open', 'h-3.5 w-3.5 text-[#742B90]')}
                <span>${gsShowApiInstallGuide ? 'ซ่อนวิธีติดตั้ง Apps Script' : 'ดูวิธีติดตั้ง Apps Script'}</span>
              </button>
            </div>

            ${
              isCurrentDevApi
                ? `<div class="flex flex-col justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 sm:flex-row sm:items-center">
                    <div class="flex items-start gap-2">
                      ${iconSvg('alert-triangle', 'h-4 w-4 shrink-0 text-amber-600 mt-0.5')}
                      <span><strong>ตรวจพบลิงก์โหมดทดสอบ (/dev):</strong> ลิงก์ <code class="font-mono">/dev</code> ใช้ได้เฉพาะผู้เขียนสคริปต์ขณะล็อกอินเท่านั้น ไม่สามารถเรียก API จากภายนอกหรือฝังให้ผู้อื่นดูได้ กรุณา Deploy เป็น <code class="font-mono">/exec</code> หรือกดใช้ API มาตรฐานของระบบ</span>
                    </div>
                  </div>`
                : ''
            }

            <div class="grid gap-3 lg:grid-cols-12 lg:items-end">
              <div class="lg:col-span-6">
                <label for="gs-api-builder-input" class="block text-xs font-semibold text-black">วาง Deployment ID (AKfycb...) หรือ Web App URL ที่ลงท้าย /exec</label>
                <input id="gs-api-builder-input" type="text" value="${escapeHtml(gsApiBuilderInput || activeExecApiUrl)}" placeholder="เช่น AKfycb... หรือ https://script.google.com/macros/s/.../exec" class="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-black" />
              </div>
              <div class="lg:col-span-6 flex flex-wrap items-center gap-2">
                <button type="button" id="gs-build-api-btn" class="inline-flex items-center gap-1.5 rounded-lg bg-[#742B90] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#581E6E] whitespace-nowrap shrink-0">
                  ${iconSvg('check', 'h-3.5 w-3.5')}
                  <span>สร้างและบันทึก API URL</span>
                </button>
                <button type="button" id="gs-use-default-api-btn" class="inline-flex items-center gap-1.5 rounded-lg bg-[#FBBF24] px-3.5 py-2 text-xs font-bold text-[#2A0F35] hover:bg-[#F59E0B] whitespace-nowrap shrink-0">
                  ${iconSvg('sparkles', 'h-3.5 w-3.5')}
                  <span>ใช้ API คลังภาพ/เอกสารของระบบ (/exec)</span>
                </button>
                <button type="button" id="gs-test-api-btn" ${!isReadyExecApi || gsApiTesting ? 'disabled' : ''} class="inline-flex items-center gap-1.5 rounded-lg border border-[#742B90] bg-white px-3 py-2 text-xs font-semibold text-[#742B90] hover:bg-[#F3EBF8] disabled:opacity-50 whitespace-nowrap shrink-0">
                  ${iconSvg('refresh-cw', `h-3.5 w-3.5 ${gsApiTesting ? 'animate-spin' : ''}`)}
                  <span>${gsApiTesting ? 'กำลังทดสอบ...' : 'ทดสอบเชื่อมต่อ API'}</span>
                </button>
              </div>
            </div>

            ${
              gsApiTestResult
                ? `<div class="rounded-lg border px-3.5 py-2 text-xs font-medium ${
                    gsApiTestResult.ok
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-700'
                  }">${escapeHtml(gsApiTestResult.message)}</div>`
                : ''
            }

            ${
              isReadyExecApi
                ? `<div class="space-y-2 rounded-xl border border-[#D5B9E1] bg-white p-3.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <span class="text-xs font-bold text-[#431853]">Apps Script API URLs ที่พร้อมใช้งาน (สร้างจาก /exec ปัจจุบัน)</span>
                      <button type="button" id="gs-apply-api-as-base-btn" class="inline-flex items-center gap-1 rounded-lg border border-[#D5B9E1] bg-[#FAF6FB] px-2.5 py-1 text-[11px] font-semibold text-[#531D69] hover:bg-[#EFE4F5] whitespace-nowrap shrink-0">
                        ${iconSvg('arrow-right', 'h-3 w-3')}
                        <span>ใช้ /exec นี้เป็น Base URL ด้านล่าง</span>
                      </button>
                    </div>
                    <div class="grid gap-2">
                      <div class="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 sm:flex-row sm:items-center">
                        <div class="min-w-0 flex-1">
                          <div class="text-[11px] font-bold text-[#531D69]">1) Web App / API Base URL (/exec)</div>
                          <code class="block break-all font-mono text-[11px] text-black">${escapeHtml(activeExecApiUrl)}</code>
                        </div>
                        <button type="button" data-copy-api-endpoint="exec" class="inline-flex items-center gap-1 rounded-lg bg-[#742B90] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#581E6E] whitespace-nowrap shrink-0 self-start sm:self-auto">
                          ${iconSvg('copy', 'h-3 w-3')}
                          <span>คัดลอก API URL</span>
                        </button>
                      </div>
                      <div class="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 sm:flex-row sm:items-center">
                        <div class="min-w-0 flex-1">
                          <div class="text-[11px] font-bold text-[#531D69]">2) Endpoint ทดสอบสถานะและโฟลเดอร์ Drive (?mode=ping)</div>
                          <code class="block break-all font-mono text-[11px] text-zinc-700">${escapeHtml(apiPingUrl)}</code>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                          <a href="${escapeHtml(safeUrl(apiPingUrl, '#'))}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-black hover:bg-zinc-100 whitespace-nowrap shrink-0">
                            ${iconSvg('external-link', 'h-3 w-3')}
                            <span>เปิดทดสอบ</span>
                          </a>
                          <button type="button" data-copy-api-endpoint="ping" class="inline-flex items-center gap-1 rounded-lg border border-[#742B90] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#742B90] hover:bg-[#FAF6FB] whitespace-nowrap shrink-0">
                            ${iconSvg('copy', 'h-3 w-3')}
                            <span>คัดลอก</span>
                          </button>
                        </div>
                      </div>
                      <div class="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 sm:flex-row sm:items-center">
                        <div class="min-w-0 flex-1">
                          <div class="text-[11px] font-bold text-[#531D69]">3) Endpoint ดึงอัลบั้มภาพกิจกรรม JSON (?action=getAlbums)</div>
                          <code class="block break-all font-mono text-[11px] text-zinc-700">${escapeHtml(apiAlbumsUrl)}</code>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                          <a href="${escapeHtml(safeUrl(apiAlbumsUrl, '#'))}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-black hover:bg-zinc-100 whitespace-nowrap shrink-0">
                            ${iconSvg('external-link', 'h-3 w-3')}
                            <span>เปิดทดสอบ</span>
                          </a>
                          <button type="button" data-copy-api-endpoint="albums" class="inline-flex items-center gap-1 rounded-lg border border-[#742B90] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#742B90] hover:bg-[#FAF6FB] whitespace-nowrap shrink-0">
                            ${iconSvg('copy', 'h-3 w-3')}
                            <span>คัดลอก</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>`
                : `<div class="rounded-lg border border-dashed border-[#D5B9E1] bg-white/80 px-3.5 py-3 text-xs text-zinc-600">
                    เมื่อกรอก Deployment ID หรือ Web App URL (<code class="font-mono text-[#742B90]">/exec</code>) หรือกด <strong class="text-black">ใช้ API คลังภาพ/เอกสารของระบบ (/exec)</strong> ระบบจะสร้าง API URL ทั้งหมดพร้อมปุ่มทดสอบให้อัตโนมัติ
                  </div>`
            }

            ${
              gsShowApiInstallGuide
                ? `<div class="rounded-xl border border-[#D5B9E1] bg-white p-4 space-y-3">
                    <div class="flex flex-col justify-between gap-2 border-b border-[#E7D8EF] pb-2.5 sm:flex-row sm:items-center">
                      <div>
                        <h4 class="m-0 flex items-center gap-1.5 text-xs font-bold text-[#431853]">
                          ${iconSvg('shield-check', 'h-4 w-4 text-[#742B90]')}
                          <span>วิธีการสร้างและติดตั้ง Google Apps Script API URL (/exec) ด้วยตนเอง (6 ขั้นตอน)</span>
                        </h4>
                        <p class="mt-0.5 text-[11px] text-zinc-500">ใช้สำหรับสร้าง API URL ประจำบัญชี Google ของครูผู้สอน เพื่อดึงข้อมูล Google Drive, อัปโหลดไฟล์ และฝังบน Google Sites</p>
                      </div>
                      <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <a href="https://script.google.com" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-black hover:bg-zinc-50 whitespace-nowrap shrink-0">
                          ${iconSvg('external-link', 'h-3 w-3')}
                          <span>เปิด script.google.com</span>
                        </a>
                        <button type="button" id="gs-section3-copy-codegs-btn" class="inline-flex items-center gap-1 rounded-lg border border-[#742B90] bg-[#FAF6FB] px-2.5 py-1.5 text-[11px] font-semibold text-[#742B90] hover:bg-[#EFE4F5] whitespace-nowrap shrink-0">
                          ${iconSvg('copy', 'h-3 w-3')}
                          <span>คัดลอกโค้ด Code.gs</span>
                        </button>
                      </div>
                    </div>
                    <ol class="m-0 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-zinc-700">
                      <li>เปิด <strong class="text-black">https://script.google.com</strong> (ล็อกอินด้วยบัญชี Google ที่เป็นเจ้าของโฟลเดอร์ Drive) แล้วกด <strong class="text-black">โปรเจกต์ใหม่ (New project)</strong></li>
                      <li>ลบโค้ดเดิมในไฟล์ <code class="font-mono font-semibold text-[#742B90]">Code.gs</code> ออกทั้งหมด แล้วกดปุ่ม <strong class="text-[#742B90]">คัดลอกโค้ด Code.gs</strong> ด้านบนมาวางทับ (ค่า <code class="font-mono">DEFAULT_DRIVE_FOLDER_ID</code> ถูกใส่ให้ตรงกับโฟลเดอร์ <code class="font-mono">${escapeHtml(activeFolderId)}</code> แล้ว) จากนั้นกด <strong class="text-black">บันทึก (Ctrl+S)</strong></li>
                      <li><em>(ไม่บังคับ — หากต้องการฝังหน้าเว็บทั้งระบบผ่านลิงก์ Apps Script ด้วย)</em> กดปุ่ม <strong class="text-black">+</strong> ข้างคำว่า Files → เลือก <strong class="text-black">HTML</strong> ตั้งชื่อว่า <code class="font-mono font-semibold text-[#742B90]">Index</code> แล้ววางโค้ดจากปุ่ม <em>คัดลอก Index.html</em> ในวิธีที่ 2</li>
                      <li>กดปุ่ม <strong class="text-black">ทำให้ใช้งานได้ (Deploy) → การทำให้ใช้งานได้รายการใหม่ (New deployment)</strong> → คลิกไอคอนฟันเฟืองเลือกประเภท <strong class="text-black">เว็บแอป (Web app)</strong></li>
                      <li>กำหนดสิทธิ์การเข้าถึงให้ครบทั้ง 2 ช่อง: <strong class="text-black">ดำเนินการในชื่อ (Execute as):</strong> <span class="rounded bg-purple-50 px-1.5 py-0.5 font-semibold text-[#531D69]">ฉัน (Me)</span> และ <strong class="text-black">ผู้ที่มีสิทธิ์เข้าถึง (Who has access):</strong> <span class="rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-900">ทุกคน (Anyone)</span></li>
                      <li>กด <strong class="text-black">ทำให้ใช้งานได้ (Deploy) → ให้สิทธิ์การเข้าถึง (Authorize access)</strong> แล้วยืนยันสิทธิ์ Google Drive → คัดลอก <strong class="text-black">เว็บแอป URL ที่ลงท้ายด้วย <code class="font-mono text-[#742B90]">/exec</code></strong> (ห้ามใช้ลิงก์ <code class="font-mono">/dev</code>) มาวางในช่องด้านบนแล้วกด <strong class="text-[#742B90]">สร้างและบันทึก API URL</strong></li>
                    </ol>
                  </div>`
                : ''
            }
          </div>

          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label for="gs-param-target" class="block text-xs font-semibold text-black">หน้า/หัวข้อปลายทาง</label>
              <select id="gs-param-target" class="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-black">
                <optgroup label="หน้าหลักและข้อมูลครู">
                  <option value="page:home" ${gsParamTarget === 'page:home' ? 'selected' : ''}>หน้าแรก (?page=home)</option>
                  <option value="page:dashboard" ${gsParamTarget === 'page:dashboard' ? 'selected' : ''}>Dashboard (?page=dashboard)</option>
                  <option value="page:dashboard2" ${gsParamTarget === 'page:dashboard2' ? 'selected' : ''}>Dashboard2 (?page=dashboard2)</option>
                  <option value="page:profile-personal" ${gsParamTarget === 'page:profile-personal' ? 'selected' : ''}>ประวัติส่วนตัว (?page=profile-personal)</option>
                  <option value="page:profile-career" ${gsParamTarget === 'page:profile-career' ? 'selected' : ''}>ประวัติการทำงาน (?page=profile-career)</option>
                  <option value="page:profile-subjects" ${gsParamTarget === 'page:profile-subjects' ? 'selected' : ''}>รายวิชาที่สอน (?page=profile-subjects)</option>
                  <option value="page:home-schedule" ${gsParamTarget === 'page:home-schedule' ? 'selected' : ''}>ตารางสอน 2/2569 (?page=home-schedule)</option>
                  <option value="page:home-workload" ${gsParamTarget === 'page:home-workload' ? 'selected' : ''}>ภาระงาน (?page=home-workload)</option>
                  <option value="page:drive-docs-images" ${gsParamTarget === 'page:drive-docs-images' ? 'selected' : ''}>Drive+เอกสาร/ภาพ (?page=drive-docs-images)</option>
                </optgroup>
                <optgroup label="หัวข้อ KM รายหมวด (${state.topics.length} เมนู)">
                  ${state.topics
                    .map(
                      (t) =>
                        `<option value="topic:${escapeHtml(t.id)}" ${
                          gsParamTarget === `topic:${t.id}` ? 'selected' : ''
                        }>${escapeHtml(t.menuTitle)} (?topic=${escapeHtml(t.id)})</option>`
                    )
                    .join('')}
                </optgroup>
              </select>
            </div>

            <div>
              <label for="gs-param-tab" class="block text-xs font-semibold text-black">แท็บย่อย (หน้า Drive+เอกสาร/ภาพ)</label>
              <select id="gs-param-tab" ${
                gsParamTarget !== 'page:drive-docs-images' ? 'disabled' : ''
              } class="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-black disabled:bg-zinc-100 disabled:text-zinc-400">
                <option value="part1" ${gsParamTab === 'part1' ? 'selected' : ''}>ส่วนที่ 1: ทะเบียนเอกสาร (?tab=part1)</option>
                <option value="part2" ${gsParamTab === 'part2' ? 'selected' : ''}>ส่วนที่ 2: คลังภาพหลักฐาน (?tab=part2)</option>
              </select>
            </div>

            <div class="sm:col-span-2">
              <label for="gs-param-base" class="block text-xs font-semibold text-black">Base URL ของเว็บแอปหรือ Apps Script /exec (HTTPS)</label>
              <input id="gs-param-base" type="url" value="${escapeHtml(gsParamBaseUrl)}" placeholder="${escapeHtml(defaultOrigin)}" class="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-black" />
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-5 text-xs">
            <label for="gs-param-embed" class="inline-flex items-center gap-2 font-semibold text-[#431853] cursor-pointer">
              <input id="gs-param-embed" type="checkbox" ${gsParamEmbed ? 'checked' : ''} class="h-4 w-4 accent-[#742B90]" />
              <span>เปิดโหมดฝัง (?embed=1) — ซ่อนเมนูซ้อนและปุ่มผู้ดูแล</span>
            </label>
            <label for="gs-param-api" class="inline-flex items-center gap-2 font-semibold text-[#431853] cursor-pointer">
              <input id="gs-param-api" type="checkbox" ${gsParamIncludeApi && isReadyExecApi ? 'checked' : ''} ${
                !isReadyExecApi ? 'disabled' : ''
              } class="h-4 w-4 accent-[#742B90]" />
              <span class="${!isReadyExecApi ? 'text-zinc-400' : ''}">แนบ Apps Script API URL (?api=...) ${
                !isReadyExecApi ? '(ต้องตั้งค่า URL ที่ลงท้าย /exec ด้านบนก่อน)' : ''
              }</span>
            </label>
          </div>

          <div id="gs-param-box" class="flex flex-col gap-2 rounded-xl border ${
            hasParamWarn ? 'border-red-300 bg-red-50' : 'border-[#D5B9E1] bg-[#FAF6FB]'
          } p-3 sm:flex-row sm:items-center">
            <code id="gs-param-preview" class="flex-1 break-all font-mono text-xs ${
              hasParamWarn ? 'text-red-700' : 'text-[#2A0F35]'
            }">${escapeHtml(builtParamUrl)}</code>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <a id="gs-param-open-link" href="${escapeHtml(safeOpenParamUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-black hover:bg-zinc-50 whitespace-nowrap shrink-0">
                ${iconSvg('external-link', 'h-3.5 w-3.5')}
                <span>เปิดทดสอบ</span>
              </a>
              <button type="button" id="gs-copy-param-url-btn" class="inline-flex items-center gap-1 rounded-lg bg-[#742B90] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#581E6E] whitespace-nowrap shrink-0">
                ${iconSvg('copy', 'h-3.5 w-3.5')}
                <span>คัดลอก URL</span>
              </button>
            </div>
          </div>
          <p id="gs-param-warn" class="text-xs font-semibold text-red-600 ${hasParamWarn ? '' : 'hidden'}">${
            isBadSchemeWarn
              ? 'คำเตือน: รูปแบบ Base URL ต้องขึ้นต้นด้วย https:// เท่านั้น'
              : 'คำเตือน: Base URL กำลังใช้ http:// กรุณาเปลี่ยนเป็น https:// ก่อนนำไปฝังบน Google Sites'
          }</p>

          <div class="border-t border-[#E7D8EF] pt-4 space-y-3">
            <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h3 class="text-sm font-bold text-[#431853]">สารบัญลิงก์พารามิเตอร์ &amp; โค้ด HTML แยกหน้าครบทุกเมนู</h3>
                <p class="text-xs text-zinc-600">คัดลอกลิงก์พารามิเตอร์หรือโค้ด Embed HTML เฉพาะหน้าของแต่ละเมนูได้ในคลิกเดียว</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <div class="inline-flex items-center gap-1 rounded-lg bg-[#FAF6FB] border border-[#E7D8EF] p-1">
                  <button type="button" data-dir-filter="all" class="rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                    gsDirectoryFilter === 'all' ? 'bg-[#742B90] text-white shadow-xs' : 'text-[#431853] hover:bg-white'
                  }">ทั้งหมด (${catalog.length})</button>
                  <button type="button" data-dir-filter="core" class="rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                    gsDirectoryFilter === 'core' ? 'bg-[#742B90] text-white shadow-xs' : 'text-[#431853] hover:bg-white'
                  }">หน้าหลัก &amp; ครู (${coreCatalog.length})</button>
                  <button type="button" data-dir-filter="topics" class="rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                    gsDirectoryFilter === 'topics' ? 'bg-[#742B90] text-white shadow-xs' : 'text-[#431853] hover:bg-white'
                  }">หัวข้อ KM (${topicCatalog.length})</button>
                </div>
                <button type="button" id="gs-copy-all-links-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-[#742B90] bg-white px-3 py-1.5 text-xs font-semibold text-[#742B90] hover:bg-[#F7F1FA] whitespace-nowrap shrink-0">
                  ${iconSvg('copy', 'h-3.5 w-3.5')}
                  <span>คัดลอกลิงก์ทุกเมนู</span>
                </button>
              </div>
            </div>

            <div class="overflow-x-auto rounded-xl border border-[#D5B9E1]">
              <table class="w-full border-collapse text-left text-xs">
                <caption class="sr-only">รายการลิงก์พารามิเตอร์และโค้ด HTML แยกหน้าสำหรับทุกเมนูของ Google Sites</caption>
                <thead>
                  <tr class="border-b border-[#D5B9E1] bg-[#FAF6FB] text-xs font-bold text-[#431853]">
                    <th scope="col" class="w-12 px-3 py-2.5 text-center">#</th>
                    <th scope="col" class="px-3 py-2.5">ชื่อเมนู / หมวดหมู่</th>
                    <th scope="col" class="px-3 py-2.5">ลิงก์พารามิเตอร์</th>
                    <th scope="col" class="px-3 py-2.5 text-right">คัดลอก / ดาวน์โหลดแยกหน้า</th>
                  </tr>
                </thead>
                <tbody>${directoryRowsHtml}</tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      ${
        gsShowCodePreview
          ? `<section class="overflow-hidden rounded-2xl border border-[#D5B9E1] bg-white shadow-sm">
              <div class="flex items-center justify-between bg-gradient-to-r from-[#742B90] to-[#9A5DAE] px-4 py-3 text-white">
                <h2 class="m-0 flex items-center gap-2 font-display text-sm font-bold text-white">
                  ${iconSvg('code', 'h-4 w-4 text-[#FDE68A]')}
                  <span>โค้ด Pure HTML5 (ทั้งระบบไฟล์เดียวสมบูรณ์)</span>
                </h2>
                <span class="font-mono text-xs font-semibold text-[#FDE68A] tabular-nums">${byteSizeKb} KB</span>
              </div>
              <div class="p-4 sm:p-5">
                <pre class="max-h-96 overflow-auto rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] leading-relaxed text-zinc-800">${escapeHtml(htmlCode)}</pre>
              </div>
            </section>`
          : ''
      }
    </div>`;

    const folderEl = container.querySelector('#gs-drive-folder-input');
    const urlEl = container.querySelector('#gs-script-url-input');
    const bannerEl = container.querySelector('#gs-banner-url-input');
    const avatarEl = container.querySelector('#gs-avatar-url-input');

    folderEl?.addEventListener('input', () => {
      driveFolderIdInput = folderEl.value.trim();
    });
    urlEl?.addEventListener('input', () => {
      scriptUrlInput = urlEl.value;
    });
    bannerEl?.addEventListener('input', () => {
      gsBannerOverride = bannerEl.value;
    });
    avatarEl?.addEventListener('input', () => {
      gsAvatarOverride = avatarEl.value;
    });

    container.querySelector('#gs-save-cfg-btn')?.addEventListener('click', () => {
      const cleanScriptUrl = scriptUrlInput.trim();
      if (cleanScriptUrl && !validateAppsScriptUrl(cleanScriptUrl).valid) {
        gsError = validateAppsScriptUrl(cleanScriptUrl).error || 'URL ของ Apps Script ไม่ถูกต้อง';
        gsNotice = '';
        render();
        return;
      }
      gsError = '';
      gsNotice = 'บันทึกการตั้งค่าสำหรับส่งออก HTML และ Google Sites เรียบร้อยแล้ว';
      actions.updateSyncMeta(driveFolderIdInput.trim(), cleanScriptUrl);
    });

    container.querySelector('#gs-download-html-btn')?.addEventListener('click', () => {
      const html = buildHtmlOutput('google-sites');
      downloadTextFile('km-google-sites.html', html);
      gsError = '';
      gsNotice = 'ดาวน์โหลดไฟล์ km-google-sites.html (Pure HTML5) เรียบร้อยแล้ว';
      actions.showToast('ดาวน์โหลดไฟล์ km-google-sites.html แล้ว');
      render();
    });

    container.querySelector('#gs-split-target')?.addEventListener('change', (e) => {
      gsSplitTarget = e.target.value;
      render();
    });
    container.querySelector('#gs-split-embed-only')?.addEventListener('change', (e) => {
      gsSplitEmbedOnly = Boolean(e.target.checked);
      render();
    });
    container.querySelector('#gs-split-copy-btn')?.addEventListener('click', () => {
      const html = buildHtmlForMenuEntry(selectedSplitEntry, gsSplitEmbedOnly);
      void copyTextSafely(
        html,
        `คัดลอกโค้ด Embed HTML เฉพาะหน้า "${selectedSplitEntry.label}" แล้ว นำไปวางใน Google Sites → แทรก → ฝัง → ฝังโค้ด ได้ทันที`,
        `คัดลอกโค้ด HTML เมนู ${selectedSplitEntry.label} แล้ว`
      );
    });
    container.querySelector('#gs-split-download-btn')?.addEventListener('click', () => {
      const html = buildHtmlForMenuEntry(selectedSplitEntry, gsSplitEmbedOnly);
      downloadTextFile(splitFileName, html);
      gsError = '';
      gsNotice = `ดาวน์โหลดไฟล์ ${splitFileName} (${selectedSplitEntry.label}) เรียบร้อยแล้ว`;
      actions.showToast(`ดาวน์โหลด ${splitFileName} แล้ว`);
      render();
    });
    container.querySelector('#gs-split-toggle-preview-btn')?.addEventListener('click', () => {
      gsShowSplitCodePreview = !gsShowSplitCodePreview;
      render();
    });

    container.querySelector('#gs-structure-zoom-btn')?.addEventListener('click', () => {
      if (typeof actions.openLightbox === 'function') {
        actions.openLightbox({
          id: 'gs-menu-structure-diagram',
          name: 'โครงสร้างหมวดหมู่หลักและเมนูย่อยสำหรับ Google Sites',
          kind: 'image',
          url: menuStructureImgUrl,
          caption: 'แผนผังการจัดหมวดหมู่หลัก (New menu section) และเมนูย่อย (Add subpage) พร้อมวางโค้ด HTML แยกหน้าโดยไม่ต้องเขียนพารามิเตอร์',
        });
      }
    });

    container.querySelector('#gs-structure-dl-btn')?.addEventListener('click', () => {
      downloadTextFile(
        'km-google-sites-menu-structure.svg',
        menuStructureSvg,
        'image/svg+xml;charset=utf-8'
      );
      gsError = '';
      gsNotice = 'ดาวน์โหลดรูปภาพโครงสร้างหมวดหมู่หลักและเมนูย่อย (km-google-sites-menu-structure.svg) เรียบร้อยแล้ว';
      actions.showToast('ดาวน์โหลดรูปภาพโครงสร้างเมนูแล้ว');
      render();
    });

    container.querySelectorAll('[data-split-dir-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        gsSplitDirFilter = btn.getAttribute('data-split-dir-filter') || 'all';
        render();
      });
    });

    container.querySelector('#gs-split-dir-search')?.addEventListener('input', (e) => {
      gsSplitSearch = e.target.value;
      const rows = getSplitFilteredRows();
      const tbody = container.querySelector('#gs-split-dir-tbody');
      const countEl = container.querySelector('#gs-split-dir-count');
      if (tbody) tbody.innerHTML = buildSplitDirectoryRowsHtml(rows);
      if (countEl) countEl.textContent = String(rows.length);
    });

    container.querySelector('#gs-split-dir-tbody')?.addEventListener('click', (e) => {
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;

      const copyBtn = target.closest('[data-split-row-copy-html]');
      if (copyBtn) {
        const key = copyBtn.getAttribute('data-split-row-copy-html');
        const entry = enrichedCatalog.find((item) => item.key === key);
        if (!entry) return;
        const html = buildHtmlForMenuEntry(entry, gsSplitEmbedOnly);
        void copyTextSafely(
          html,
          `คัดลอกโค้ด Embed HTML เฉพาะหน้า "${entry.label}" แล้ว (ไม่ต้องเขียนพารามิเตอร์) นำไปวางใน Google Sites → แทรก → ฝัง → ฝังโค้ด ได้ทันที`,
          `คัดลอกโค้ด HTML ${entry.label} แล้ว`
        );
        return;
      }

      const previewBtn = target.closest('[data-split-row-preview-html]');
      if (previewBtn) {
        const key = previewBtn.getAttribute('data-split-row-preview-html');
        const entry = enrichedCatalog.find((item) => item.key === key);
        if (!entry) return;
        gsSplitTarget = entry.key;
        gsShowSplitCodePreview = true;
        render();
        const previewEl = container.querySelector('#gs-split-preview-panel');
        previewEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }

      const dlBtn = target.closest('[data-split-row-dl-html]');
      if (dlBtn) {
        const key = dlBtn.getAttribute('data-split-row-dl-html');
        const entry = enrichedCatalog.find((item) => item.key === key);
        if (!entry) return;
        const fileName = `km-${entry.fileSlug}.html`;
        const html = buildHtmlForMenuEntry(entry, gsSplitEmbedOnly);
        downloadTextFile(fileName, html);
        gsError = '';
        gsNotice = `ดาวน์โหลดไฟล์ ${fileName} (${entry.label}) เรียบร้อยแล้ว`;
        actions.showToast(`ดาวน์โหลด ${fileName} แล้ว`);
        render();
      }
    });

    container.querySelector('#gs-copy-html-btn')?.addEventListener('click', () => {
      const html = buildHtmlOutput('google-sites');
      void copyTextSafely(
        html,
        'คัดลอกโค้ด Pure HTML ทั้งหมดแล้ว นำไปวางใน Google Sites → แทรก → ฝัง → ฝังโค้ด ได้ทันที',
        'คัดลอกโค้ด Pure HTML แล้ว'
      );
    });

    container.querySelector('#gs-copy-codegs-btn')?.addEventListener('click', () => {
      void copyTextSafely(
        appsScriptCode,
        'คัดลอกโค้ด Code.gs (พร้อมรองรับ Google Sites XFrameOptionsMode.ALLOWALL) เรียบร้อยแล้ว',
        'คัดลอกโค้ด Code.gs แล้ว'
      );
    });

    container.querySelector('#gs-copy-indexhtml-btn')?.addEventListener('click', () => {
      const html = buildHtmlOutput('apps-script');
      void copyTextSafely(
        html,
        'คัดลอกโค้ด Index.html สำหรับวางใน Google Apps Script เรียบร้อยแล้ว',
        'คัดลอกโค้ด Index.html แล้ว'
      );
    });

    container.querySelector('#gs-download-indexhtml-btn')?.addEventListener('click', () => {
      const html = buildHtmlOutput('apps-script');
      downloadTextFile('Index.html', html);
      gsError = '';
      gsNotice = 'ดาวน์โหลดไฟล์ Index.html สำหรับ Google Apps Script เรียบร้อยแล้ว';
      actions.showToast('ดาวน์โหลดไฟล์ Index.html แล้ว');
      render();
    });

    container.querySelector('#gs-toggle-preview-code-btn')?.addEventListener('click', () => {
      gsShowCodePreview = !gsShowCodePreview;
      render();
    });

    container.querySelector('#gs-toggle-api-guide-btn')?.addEventListener('click', () => {
      gsShowApiInstallGuide = !gsShowApiInstallGuide;
      render();
    });

    container.querySelector('#gs-api-builder-input')?.addEventListener('input', (e) => {
      gsApiBuilderInput = e.target.value;
    });

    container.querySelector('#gs-build-api-btn')?.addEventListener('click', () => {
      const candidate = (gsApiBuilderInput || activeExecApiUrl || '').trim();
      const checked = resolveAppsScriptBuilderInput(candidate);
      if (!checked.valid) {
        gsError = checked.error || 'รูปแบบ Apps Script API URL ไม่ถูกต้อง';
        gsNotice = '';
        render();
        return;
      }
      gsApiBuilderInput = checked.url;
      gsApiTestResult = null;
      gsParamIncludeApi = true;
      gsError = '';
      gsNotice = `สร้างและบันทึก Apps Script API URL (${checked.url}) เรียบร้อยแล้ว`;
      actions.showToast('สร้างและบันทึก Apps Script API URL แล้ว');
      actions.updateSyncMeta(driveFolderIdInput.trim(), checked.url);
    });

    container.querySelector('#gs-use-default-api-btn')?.addEventListener('click', () => {
      gsApiBuilderInput = defaultSystemApiUrl;
      gsApiTestResult = null;
      gsParamIncludeApi = true;
      gsError = '';
      gsNotice = 'เลือกใช้ Apps Script API URL (/exec) ของระบบเรียบร้อยแล้ว';
      actions.showToast('ตั้งค่า Apps Script API URL (/exec) แล้ว');
      actions.updateSyncMeta(driveFolderIdInput.trim(), defaultSystemApiUrl);
    });

    container.querySelector('#gs-test-api-btn')?.addEventListener('click', async () => {
      if (!activeExecApiUrl || gsApiTesting) return;
      gsApiTesting = true;
      gsApiTestResult = null;
      render();
      try {
        const res = await testAppsScriptConnection(activeExecApiUrl, activeFolderId);
        gsApiTestResult = {
          ok: true,
          message: `เชื่อมต่อ Apps Script API สำเร็จ! โฟลเดอร์ Drive: "${res.folderName || activeFolderId}"`,
        };
        actions.showToast('เชื่อมต่อ Apps Script API สำเร็จ');
      } catch (err) {
        gsApiTestResult = {
          ok: false,
          message:
            err instanceof Error
              ? err.message
              : 'ไม่สามารถเชื่อมต่อ Apps Script API ได้ กรุณาตรวจสอบสิทธิ์ Deploy เป็น Web app (/exec) และ Anyone',
        };
      } finally {
        gsApiTesting = false;
        render();
      }
    });

    container.querySelector('#gs-apply-api-as-base-btn')?.addEventListener('click', () => {
      if (!activeExecApiUrl) return;
      gsParamBaseUrl = activeExecApiUrl;
      gsNotice = 'นำ Apps Script Web App URL (/exec) มาใช้เป็น Base URL สำหรับสร้างลิงก์เมนู Google Sites แล้ว';
      gsError = '';
      actions.showToast('อัปเดต Base URL เป็น Apps Script /exec แล้ว');
      render();
    });

    container.querySelectorAll('[data-copy-api-endpoint]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.getAttribute('data-copy-api-endpoint');
        const map = {
          exec: {
            url: activeExecApiUrl,
            label: 'Apps Script API URL (/exec)',
          },
          ping: {
            url: apiPingUrl,
            label: 'Endpoint ทดสอบ API (?mode=ping)',
          },
          albums: {
            url: apiAlbumsUrl,
            label: 'Endpoint ดึงอัลบั้มภาพ (?action=getAlbums)',
          },
        };
        const target = kind ? map[kind] : null;
        if (!target || !target.url) return;
        void copyTextSafely(
          target.url,
          `คัดลอก ${target.label} เรียบร้อยแล้ว`,
          `คัดลอก ${target.label} แล้ว`
        );
      });
    });

    container.querySelector('#gs-section3-copy-codegs-btn')?.addEventListener('click', () => {
      void copyTextSafely(
        appsScriptCode,
        'คัดลอกโค้ด Code.gs (พร้อมรองรับ Google Sites XFrameOptionsMode.ALLOWALL และ ?mode=ping / ?action=getAlbums) เรียบร้อยแล้ว',
        'คัดลอกโค้ด Code.gs แล้ว'
      );
    });

    container.querySelector('#gs-param-target')?.addEventListener('change', (e) => {
      gsParamTarget = e.target.value;
      render();
    });
    container.querySelector('#gs-param-tab')?.addEventListener('change', (e) => {
      gsParamTab = e.target.value;
      render();
    });
    container.querySelector('#gs-param-base')?.addEventListener('input', (e) => {
      gsParamBaseUrl = e.target.value;
      const boxEl = container.querySelector('#gs-param-box');
      const previewEl = container.querySelector('#gs-param-preview');
      const openEl = container.querySelector('#gs-param-open-link');
      const warnEl = container.querySelector('#gs-param-warn');
      const nextUrl = computeParamUrl();
      const nextSafeOpen = safeUrl(nextUrl, '#');
      const nextHttpWarn = /^http:\/\//i.test(nextUrl);
      const nextBadScheme = Boolean(nextUrl) && !/^https?:\/\//i.test(nextUrl);
      const nextHasWarn = nextHttpWarn || nextBadScheme;
      if (previewEl) {
        previewEl.textContent = nextUrl;
        previewEl.className = `flex-1 break-all font-mono text-xs ${
          nextHasWarn ? 'text-red-700' : 'text-[#2A0F35]'
        }`;
      }
      if (boxEl) {
        boxEl.className = `flex flex-col gap-2 rounded-lg border ${
          nextHasWarn ? 'border-red-300 bg-red-50' : 'border-[#D5B9E1] bg-[#FAF6FB]'
        } p-3 sm:flex-row sm:items-center`;
      }
      if (openEl) openEl.setAttribute('href', nextSafeOpen);
      if (warnEl) {
        warnEl.textContent = nextBadScheme
          ? 'คำเตือน: รูปแบบ Base URL ต้องขึ้นต้นด้วย https:// เท่านั้น'
          : 'คำเตือน: Base URL กำลังใช้ http:// กรุณาเปลี่ยนเป็น https:// ก่อนนำไปฝังบน Google Sites';
        warnEl.classList.toggle('hidden', !nextHasWarn);
      }
    });
    container.querySelector('#gs-param-embed')?.addEventListener('change', (e) => {
      gsParamEmbed = Boolean(e.target.checked);
      render();
    });
    container.querySelector('#gs-param-api')?.addEventListener('change', (e) => {
      gsParamIncludeApi = Boolean(e.target.checked);
      render();
    });
    container.querySelector('#gs-copy-param-url-btn')?.addEventListener('click', () => {
      const nextUrl = computeParamUrl();
      void copyTextSafely(
        nextUrl,
        'คัดลอกลิงก์พารามิเตอร์สำหรับ Google Sites แล้ว',
        'คัดลอกลิงก์พารามิเตอร์แล้ว'
      );
    });

    container.querySelectorAll('[data-dir-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        gsDirectoryFilter = btn.getAttribute('data-dir-filter') || 'all';
        render();
      });
    });

    container.querySelector('#gs-copy-all-links-btn')?.addEventListener('click', () => {
      const lines = filteredCatalog.map((item, idx) => {
        const url = computeUrlForOptions({
          page: item.page,
          topic: item.topic,
          tab: item.tab,
        });
        return `${String(idx + 1).padStart(2, '0')}. ${item.label}\n${url}`;
      });
      void copyTextSafely(
        lines.join('\n\n'),
        `คัดลอกลิงก์พารามิเตอร์ทั้ง ${filteredCatalog.length} เมนูเรียบร้อยแล้ว`,
        `คัดลอกลิงก์ ${filteredCatalog.length} เมนูแล้ว`
      );
    });

    container.querySelectorAll('[data-row-copy-url]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-row-copy-url');
        const entry = catalog.find((item) => item.key === key);
        if (!entry) return;
        const url = computeUrlForOptions({
          page: entry.page,
          topic: entry.topic,
          tab: entry.tab,
        });
        void copyTextSafely(
          url,
          `คัดลอกลิงก์พารามิเตอร์เมนู "${entry.label}" แล้ว`,
          `คัดลอกลิงก์ ${entry.label} แล้ว`
        );
      });
    });

    container.querySelectorAll('[data-row-copy-html]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-row-copy-html');
        const entry = catalog.find((item) => item.key === key);
        if (!entry) return;
        const html = buildHtmlForMenuEntry(entry, gsSplitEmbedOnly);
        void copyTextSafely(
          html,
          `คัดลอกโค้ด Embed HTML เฉพาะหน้า "${entry.label}" แล้ว นำไปวางใน Google Sites → แทรก → ฝัง → ฝังโค้ด ได้ทันที`,
          `คัดลอกโค้ด HTML ${entry.label} แล้ว`
        );
      });
    });

    container.querySelectorAll('[data-row-dl-html]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-row-dl-html');
        const entry = catalog.find((item) => item.key === key);
        if (!entry) return;
        const fileName = `km-${entry.fileSlug}.html`;
        const html = buildHtmlForMenuEntry(entry, gsSplitEmbedOnly);
        downloadTextFile(fileName, html);
        gsError = '';
        gsNotice = `ดาวน์โหลดไฟล์ ${fileName} (${entry.label}) เรียบร้อยแล้ว`;
        actions.showToast(`ดาวน์โหลด ${fileName} แล้ว`);
        render();
      });
    });
  };

  render();
}
