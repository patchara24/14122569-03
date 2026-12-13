import { SCHOOL_LOGO_URL } from '../data/seedData.js';
import { SEARCH_CATEGORIES } from '../utils/searchHelpers.js';
import { iconSvg } from './icons.js';

export function escapeHtml(value) {
  const str = value == null ? '' : String(value);
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function safeUrl(raw, fallback = '') {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/')) return trimmed;
  if (
    /^data:(image\/[a-zA-Z0-9+.-]+|application\/pdf);base64,/i.test(trimmed) ||
    /^data:image\/svg\+xml;charset=utf-8,/i.test(trimmed)
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function schoolLogoHtml(className = 'w-10 h-10') {
  return `<img src="${escapeHtml(SCHOOL_LOGO_URL)}" alt="ตราประจำโรงเรียนนครสวรรค์" data-school-logo="true" class="${escapeHtml(className)} object-contain shrink-0 rounded-md bg-white" />`;
}

export function schoolLogoFallbackSvg(className = 'w-10 h-10') {
  return `<svg viewBox="0 0 64 64" class="${escapeHtml(className)} shrink-0" role="img" aria-label="ตราประจำโรงเรียนนครสวรรค์">
    <rect width="64" height="64" rx="12" fill="#742B90" />
    <circle cx="32" cy="32" r="23" fill="none" stroke="#FFFFFF" stroke-width="2.5" />
    <path d="M32 14 L38 24 L46 24 L40 31 L43 42 L32 36 L21 42 L24 31 L18 24 L26 24 Z" fill="#FFFFFF" />
    <text x="32" y="53" text-anchor="middle" fill="#FFFFFF" font-size="8" font-weight="700" font-family="sans-serif">นว</text>
  </svg>`;
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('ไม่สามารถอ่านไฟล์ได้'));
      }
    };
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ที่เลือกได้'));
    reader.readAsDataURL(file);
  });
}

export function renderConfirmModalHtml(opts) {
  const danger = opts.danger ?? true;
  const confirmLabel = opts.confirmLabel ?? 'ยืนยันดำเนินการ';
  const cancelLabel = opts.cancelLabel ?? 'ยกเลิก';
  return `<div
    id="confirm-dialog-overlay"
    class="km-modal-overlay bg-black/50"
    role="dialog"
    aria-modal="true"
    aria-labelledby="confirm-dialog-title"
  >
    <div class="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
      <div class="flex items-start justify-between gap-4">
        <div class="flex items-start gap-3">
          <div class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            danger ? 'bg-red-50 text-red-700' : 'bg-[#F7F1FA] text-[#742B90]'
          }">
            ${iconSvg('alert-triangle', 'h-5 w-5')}
          </div>
          <div>
            <h2 id="confirm-dialog-title" class="text-base font-bold text-black">
              ${escapeHtml(opts.title)}
            </h2>
            <p class="mt-1.5 text-sm leading-relaxed text-zinc-700">
              ${escapeHtml(opts.description)}
            </p>
          </div>
        </div>
        <button
          type="button"
          data-confirm-cancel="true"
          aria-label="ปิดหน้าต่างยืนยัน"
          class="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-black"
        >
          ${iconSvg('x', 'h-4 w-4')}
        </button>
      </div>
      <div class="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          data-confirm-cancel="true"
          class="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-black hover:bg-zinc-50"
        >
          ${escapeHtml(cancelLabel)}
        </button>
        <button
          type="button"
          data-confirm-ok="true"
          class="rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors ${
            danger ? 'bg-red-600 hover:bg-red-700' : 'bg-[#742B90] hover:bg-[#581E6E]'
          }"
        >
          ${escapeHtml(confirmLabel)}
        </button>
      </div>
    </div>
  </div>`;
}

export function renderLightboxModalHtml(att) {
  const isCanva = att.kind === 'canva';
  const safeHref = safeUrl(att.url);
  const safeEmbed = safeUrl(att.embedUrl || att.url);
  return `<div
    id="lightbox-overlay"
    class="km-modal-overlay bg-black/85"
    role="dialog"
    aria-modal="true"
    aria-labelledby="lightbox-dialog-title"
  >
    <div class="relative max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-xl bg-white">
      <div class="flex items-center justify-between border-b border-zinc-200 px-4 py-3">
        <h2 id="lightbox-dialog-title" class="m-0 flex items-center gap-2 text-sm font-bold text-black">
          ${
            isCanva
              ? iconSvg('palette', 'h-4 w-4 text-[#00C4CC]')
              : iconSvg('image', 'h-4 w-4 text-[#742B90]')
          }
          <span>${escapeHtml(att.name)}</span>
        </h2>
        <div class="flex items-center gap-2">
          ${
            isCanva && safeHref
              ? `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 rounded-lg border border-[#742B90] px-2.5 py-1 text-xs font-semibold text-[#742B90] hover:bg-[#F7F1FA]">
                  <span>เปิดใน Canva</span>
                  ${iconSvg('external-link', 'h-3.5 w-3.5')}
                </a>`
              : ''
          }
          <button
            type="button"
            data-lightbox-close="true"
            aria-label="ปิดภาพขยาย"
            class="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-black"
          >
            ${iconSvg('x', 'h-5 w-5')}
          </button>
        </div>
      </div>
      ${
        isCanva
          ? `<iframe src="${escapeHtml(safeEmbed)}" title="${escapeHtml(att.name)}" allowfullscreen class="h-[70vh] w-full border-0 bg-zinc-50"></iframe>`
          : `<img src="${escapeHtml(safeHref)}" alt="${escapeHtml(att.name)}" class="max-h-[75vh] w-full object-contain bg-zinc-950" />`
      }
      ${
        att.caption
          ? `<div class="px-4 py-3 text-xs text-zinc-700">${escapeHtml(att.caption)}</div>`
          : ''
      }
    </div>
  </div>`;
}

const SEARCH_QUICK_CHIPS = [
  'ส22107',
  'ส23105',
  'PLC',
  'PA',
  'T-SAR',
  'วิจัย',
  'ตารางสอน',
  'Google Drive',
];

export function renderSearchTabsHtml(counts, activeCategory) {
  return SEARCH_CATEGORIES.map((cat) => ({
    ...cat,
    count: counts[cat.id] ?? 0,
  }))
    .map((tab) => {
      const active = activeCategory === tab.id;
      return `<button
        type="button"
        data-search-cat="${escapeHtml(tab.id)}"
        aria-pressed="${active}"
        class="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
          active
            ? 'border-[#742B90] bg-[#742B90] text-white'
            : 'border-[#E7D8EF] bg-white text-[#431853] hover:border-[#B98CCA] hover:bg-[#FAF6FB]'
        }"
      >
        <span>${escapeHtml(tab.label)}</span>
        <span class="rounded px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${
          active ? 'bg-white/20 text-[#FDE68A]' : 'bg-[#F4ECF7] text-[#742B90]'
        }">${tab.count}</span>
      </button>`;
    })
    .join('');
}

export function renderSearchResultsHtml(searchResult, activeIndex = 0) {
  const { query, items } = searchResult;

  const chipsHtml = !query
    ? `<div class="mb-3 rounded-xl border border-[#E7D8EF] bg-[#FAF6FB] p-3">
        <div class="mb-2 text-[11px] font-bold text-[#742B90]">คำค้นหายอดนิยม (คลิกเพื่อค้นหาทันที)</div>
        <div class="flex flex-wrap gap-1.5">
          ${SEARCH_QUICK_CHIPS.map(
            (chip) => `<button
              type="button"
              data-search-chip="${escapeHtml(chip)}"
              class="cursor-pointer rounded-lg border border-[#D5B9E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#431853] transition hover:border-[#742B90] hover:bg-[#F4ECF7] hover:text-[#742B90]"
            >${escapeHtml(chip)}</button>`
          ).join('')}
        </div>
      </div>`
    : '';

  if (items.length === 0) {
    return `${chipsHtml}<div class="rounded-xl border border-dashed border-[#D5B9E1] bg-[#FAF6FB]/60 px-4 py-10 text-center">
      <div class="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#F4ECF7] text-[#742B90]">
        ${iconSvg('search', 'h-5 w-5')}
      </div>
      <p class="m-0 text-sm font-bold text-[#2A0F35]">ไม่พบข้อมูลที่ตรงกับ "${escapeHtml(query)}"</p>
      <p class="mt-1 text-xs text-zinc-500">ลองค้นด้วยคำสั้นลง เช่น ชื่อวิชา (ส22107, ส23105), ตัวชี้วัด, PLC, PA หรือ ตารางสอน</p>
    </div>`;
  }

  const rowsHtml = items
    .map((item, idx) => {
      const isFocused = idx === activeIndex;
      const baseClasses = `group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
        isFocused
          ? 'border-[#742B90] bg-[#F4ECF7] ring-1 ring-[#742B90]/25'
          : 'border-[#E7D8EF] bg-white hover:border-[#B98CCA] hover:bg-[#FAF6FB]'
      }`;

      const inner = `<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D5B9E1] bg-[#FAF6FB] text-[#742B90] group-hover:bg-white">
          ${iconSvg(item.icon || 'file-text', 'h-4 w-4')}
        </span>
        <span class="min-w-0 flex-1">
          <span class="flex flex-wrap items-center gap-1.5">
            <span class="truncate text-xs font-bold text-[#2A0F35] group-hover:text-[#742B90]">${escapeHtml(item.title)}</span>
            ${
              item.badge
                ? `<span class="shrink-0 rounded-md border border-[#D5B9E1] bg-[#F4ECF7] px-1.5 py-0.5 text-[10px] font-bold text-[#742B90]">${escapeHtml(item.badge)}</span>`
                : ''
            }
          </span>
          <span class="mt-0.5 block truncate text-[11px] text-zinc-600">${escapeHtml(item.subtitle)}</span>
        </span>
        <span class="hidden shrink-0 rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 sm:inline-block">${escapeHtml(item.categoryLabel)}</span>
        ${iconSvg(item.actionType === 'pdf' ? 'external-link' : 'arrow-right', 'h-3.5 w-3.5 shrink-0 text-[#814297]')}`;

      if (item.actionType === 'pdf' && item.url) {
        return `<li><a
          href="${escapeHtml(safeUrl(item.url))}"
          target="_blank"
          rel="noopener noreferrer"
          data-search-result-idx="${idx}"
          class="${baseClasses}"
        >${inner}</a></li>`;
      }

      return `<li><button
        type="button"
        data-search-result-idx="${idx}"
        class="cursor-pointer ${baseClasses}"
      >${inner}</button></li>`;
    })
    .join('');

  return `${chipsHtml}<ul class="m-0 list-none space-y-1.5 p-0">${rowsHtml}</ul>`;
}

export function renderSearchModalHtml({ query, category, searchResult, activeIndex = 0 }) {
  return `<div
    id="search-modal-overlay"
    class="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-3 pt-10 backdrop-blur-[1px] sm:p-6 sm:pt-16"
    role="dialog"
    aria-modal="true"
    aria-labelledby="global-search-modal-title"
  >
    <div class="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-[1.5px] border-[#B98CCA] bg-white shadow-2xl">
      <div class="flex items-center gap-2.5 border-b border-[#E7D8EF] bg-gradient-to-r from-[#531D69] via-[#742B90] to-[#9A5DAE] px-4 py-3 text-white">
        ${iconSvg('search', 'h-4 w-4 shrink-0 text-[#FDE68A]')}
        <h2 id="global-search-modal-title" class="m-0 flex-1 font-display text-sm font-bold text-white">
          ค้นหาข้อมูลในระบบ KM ครูพัชรา ทาเอื้อ
        </h2>
        <button
          type="button"
          id="global-search-close"
          aria-label="ปิดหน้าต่างค้นหา"
          class="cursor-pointer rounded-lg bg-white/15 p-1.5 text-white transition hover:bg-white/25"
        >
          ${iconSvg('x', 'h-4 w-4')}
        </button>
      </div>

      <div class="border-b border-[#E7D8EF] bg-[#FAF6FB] p-3">
        <div class="relative flex items-center">
          <span class="pointer-events-none absolute left-3 text-[#742B90]">
            ${iconSvg('search', 'h-4 w-4')}
          </span>
          <input
            id="global-search-input"
            type="search"
            autocomplete="off"
            aria-label="พิมพ์คำค้นหาในระบบ KM"
            value="${escapeHtml(query)}"
            placeholder="พิมพ์คำค้นหา เช่น ชื่อแผนการสอน, ส22107, ส23105, PLC, PA, ตารางสอน, หลักฐาน..."
            class="km-input border-[1.5px] border-[#B98CCA] py-2.5 pl-9 pr-20 text-sm placeholder:text-zinc-400"
          />
          <button
            type="button"
            id="global-search-clear"
            class="${query ? 'inline-flex' : 'hidden'} absolute right-2.5 cursor-pointer items-center gap-1 rounded-lg bg-[#F4ECF7] px-2 py-1 text-[11px] font-bold text-[#742B90] hover:bg-[#E7D8EF]"
          >
            <span>ล้าง</span>
          </button>
        </div>

        <div id="global-search-tabs" class="mt-2.5 flex flex-wrap items-center gap-1.5" role="group" aria-label="หมวดหมู่การค้นหา">
          ${renderSearchTabsHtml(searchResult.counts, category)}
        </div>
      </div>

      <div id="global-search-results" class="flex-1 overflow-y-auto p-3">
        ${renderSearchResultsHtml(searchResult, activeIndex)}
      </div>

      <div class="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7D8EF] bg-[#FAF6FB] px-4 py-2 text-[11px] text-zinc-500">
        <span>ใช้ลูกศร ↑ ↓ เพื่อเลือก · กด Enter เพื่อเปิด · กด Esc เพื่อปิด</span>
        <span id="global-search-count" class="font-semibold text-[#742B90] tabular-nums">พบ ${searchResult.totalFiltered} รายการ</span>
      </div>
    </div>
  </div>`;
}

