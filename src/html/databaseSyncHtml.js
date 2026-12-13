import { INITIAL_KM_STATE } from '../data/seedData.js';
import { generateAppsScriptCode, validateAppsScriptUrl } from '../utils/kmLogic.js';
import {
  deleteDriveFile,
  listDriveKmFiles,
  testAppsScriptConnection,
  uploadFileToDrive,
} from '../utils/googleWorkspace.js';
import { escapeHtml, safeUrl } from './dom.js';
import { iconSvg } from './icons.js';

let wsShowScriptCode = true;
let wsCopiedScript = false;
let wsBusy = false;
let wsNotice = '';
let wsError = '';
let wsDriveFiles = [];

export function mountGoogleWorkspaceSyncView(container, actions) {
  const initial = actions.getState();
  let folderIdInput = initial.sync.driveFolderId;
  let appsScriptUrlInput = initial.sync.appsScriptUrl;
  let wsCopiedUrl = false;

  const render = () => {
    const latestSync = actions.getState().sync;
    const scriptValidation = validateAppsScriptUrl(appsScriptUrlInput);
    const isAppsScriptReady = scriptValidation.valid;
    const appsScriptCode = generateAppsScriptCode(folderIdInput || latestSync.driveFolderId);

    container.innerHTML = `<div class="space-y-6">
      <header class="overflow-hidden rounded-2xl border-[1.5px] border-[#B98CCA] bg-white shadow-[0_4px_20px_-2px_rgba(116,43,144,0.08)]">
        <div class="flex flex-col justify-between gap-4 bg-gradient-to-r from-[#531D69] via-[#742B90] to-[#9A5DAE] px-5 py-5 text-white sm:flex-row sm:items-center sm:px-6">
          <div>
            <div class="text-xs font-semibold text-[#FDE68A]">GOOGLE APPS SCRIPT · DRIVE &amp; DOCS MANAGER</div>
            <h1 class="mt-1 font-display text-lg font-bold tracking-tight text-white sm:text-2xl">การตั้งค่า Google Drive และ Apps Script</h1>
          </div>
          <div class="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-semibold text-white shrink-0">
            <span class="h-2 w-2 rounded-full ${isAppsScriptReady ? 'bg-emerald-400' : 'bg-[#FBBF24]'}"></span>
            <span>${isAppsScriptReady ? 'ตั้งค่า Apps Script URL แล้ว' : 'รอวาง Web App URL'}</span>
          </div>
        </div>
      </header>

      ${wsNotice ? `<div role="status" class="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">${escapeHtml(wsNotice)}</div>` : ''}
      ${wsError ? `<div role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">${escapeHtml(wsError)}</div>` : ''}

      <section class="overflow-hidden rounded-2xl border border-[#D5B9E1] bg-white shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#742B90] to-[#9A5DAE] px-4 py-3 text-white">
          <h2 class="m-0 flex items-center gap-2 font-display text-sm font-bold text-white">
            ${iconSvg('check', 'h-4 w-4 text-[#FDE68A]')}
            <span>สรุปการตั้งค่าการเชื่อมต่อปัจจุบัน</span>
          </h2>
        </div>
        <div class="p-4 sm:p-5">
          <dl class="grid gap-3 text-xs sm:grid-cols-3">
            <div class="rounded-xl border border-[#E7D8EF] bg-[#FAF6FB] p-3">
              <dt class="text-zinc-500">Apps Script Web App</dt>
              <dd class="mt-1 font-semibold ${isAppsScriptReady ? 'text-emerald-700' : 'text-amber-700'}">${
                isAppsScriptReady ? 'พร้อมใช้งาน (เชื่อมต่อ Drive &amp; Docs)' : 'ยังไม่ได้เชื่อมต่อ URL'
              }</dd>
            </div>
            <div class="rounded-xl border border-[#E7D8EF] bg-[#FAF6FB] p-3">
              <dt class="text-zinc-500">Google Drive Folder ID</dt>
              <dd class="mt-1 font-mono text-black truncate" title="${escapeHtml(folderIdInput)}">${escapeHtml(folderIdInput.trim() || 'Drive หลัก (Root)')}</dd>
            </div>
            <div class="rounded-xl border border-[#E7D8EF] bg-[#FAF6FB] p-3">
              <dt class="text-zinc-500">เชื่อมต่อล่าสุด</dt>
              <dd class="mt-1 font-semibold text-black">${escapeHtml(latestSync.lastSyncedAt || 'ยังไม่เคยทดสอบการเชื่อมต่อ')}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-[#D5B9E1] bg-white shadow-sm">
        <div class="flex flex-col justify-between gap-3 bg-gradient-to-r from-[#742B90] to-[#9A5DAE] px-4 py-3 text-white sm:flex-row sm:items-center">
          <div>
            <h2 class="m-0 flex items-center gap-2 font-display text-sm font-bold text-white">
              ${iconSvg('code', 'h-4 w-4 text-[#FDE68A]')}
              <span>ตั้งค่า Google Apps Script Web App สำหรับ Google Drive &amp; Docs</span>
            </h2>
            <p class="mt-0.5 text-[11px] text-purple-100">ทำงานโดยตรงบนบัญชี @nssc.ac.th เพื่อดึงอัลบั้มภาพ อัปโหลดไฟล์ PDF/รูปภาพขึ้น Google Drive และสร้างรายงาน Google Docs</p>
          </div>
          <button type="button" id="ws-toggle-script-btn" class="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-3.5 py-1.5 text-xs font-bold text-[#431853] hover:bg-white shrink-0">
            ${iconSvg('code', 'h-3.5 w-3.5 text-[#742B90]')}
            <span>${wsShowScriptCode ? 'ซ่อนโค้ด Code.gs' : 'ดูโค้ด Code.gs และวิธีติดตั้ง'}</span>
          </button>
        </div>
        <div class="p-4 sm:p-5 space-y-4">

        <div class="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div class="flex-1">
            <label for="apps-script-url-input" class="block text-xs font-semibold text-black">Google Apps Script Web App URL *</label>
            <input id="apps-script-url-input" type="url" value="${escapeHtml(appsScriptUrlInput)}" placeholder="https://script.google.com/macros/s/.../exec" class="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-black" />
            <p id="ws-script-validation-err" class="mt-1 text-xs text-red-600 ${
              appsScriptUrlInput.trim() && !scriptValidation.valid ? '' : 'hidden'
            }">${escapeHtml(scriptValidation.error ?? '')}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" id="ws-copy-url-btn" ${!appsScriptUrlInput.trim() ? 'disabled' : ''} class="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-zinc-50 disabled:opacity-50">
              ${wsCopiedUrl ? iconSvg('check', 'h-3.5 w-3.5 text-emerald-600') : iconSvg('copy', 'h-3.5 w-3.5')}
              <span>${wsCopiedUrl ? 'คัดลอก URL แล้ว' : 'คัดลอก URL'}</span>
            </button>
            <button type="button" id="ws-test-btn" ${!isAppsScriptReady || wsBusy ? 'disabled' : ''} class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#742B90] px-4 py-2 text-xs font-semibold text-white hover:bg-[#581E6E] disabled:opacity-50">
              ${iconSvg('refresh-cw', 'h-3.5 w-3.5')}
              <span>ทดสอบการเชื่อมต่อ Drive</span>
            </button>
          </div>
        </div>

        <div class="pt-2">
          <label for="workspace-drive-folder-id-input" class="block text-xs font-semibold text-black">Google Drive Folder ID (คลังเอกสารและภาพกิจกรรม)</label>
          <input id="workspace-drive-folder-id-input" type="text" value="${escapeHtml(folderIdInput)}" placeholder="เช่น 1NkaasNsllImra6G4wGQfewpKmbolPP1C" class="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-xs text-black" />
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7D8EF] pt-3">
          <span class="text-[11px] text-zinc-600">บันทึกการตั้งค่าเพื่อจัดเก็บในเบราว์เซอร์และใช้สำหรับการอัปโหลด/สร้างไฟล์บน Google Drive &amp; Docs</span>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="ws-reset-settings-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:border-red-400 hover:text-red-700">
              <span>รีเซ็ตการตั้งค่า Apps Script</span>
            </button>
            <button type="button" id="ws-save-settings-btn" class="inline-flex items-center gap-1.5 rounded-lg bg-[#742B90] px-4 py-2 text-xs font-semibold text-white hover:bg-[#581E6E]">
              ${iconSvg('save', 'h-3.5 w-3.5')}
              <span>บันทึกการตั้งค่า Apps Script</span>
            </button>
          </div>
        </div>

        ${
          wsShowScriptCode
            ? `<div id="ws-code-gs-panel" class="rounded-xl border border-[#E7D8EF] bg-[#FAF6FB] p-4 space-y-3">
                <div class="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                  <div class="text-xs text-zinc-700 space-y-1.5">
                    <h3 class="font-bold text-black">วิธีติดตั้ง Code.gs สำหรับ Google Drive &amp; Docs ใน 4 ขั้นตอน</h3>
                    <ol class="list-decimal pl-4 space-y-1 leading-relaxed">
                      <li>เปิดเว็บไซต์ <span class="font-semibold">script.google.com</span> แล้วกดสร้างโปรเจกต์ใหม่</li>
                      <li>ลบโค้ดเดิมทั้งหมดออก แล้ววางโค้ด <span class="font-mono font-semibold">Code.gs</span> ด้านล่างลงไป จากนั้นกด <span class="font-semibold">บันทึก (Ctrl+S)</span></li>
                      <li>กด <span class="font-semibold">ทำให้ใช้งานได้ (Deploy) → การทำให้ใช้งานได้รายการใหม่ (New deployment)</span> เลือกประเภท <span class="font-semibold">เว็บแอป (Web app)</span> แล้วตั้งค่า Execute as: <span class="font-semibold">ฉัน (Me)</span> และ Who has access: <span class="font-semibold">ทุกคน (Anyone)</span></li>
                      <li>คัดลอก <span class="font-semibold">Web App URL (/exec)</span> มาวางในช่องด้านบน กดบันทึก และทดสอบการเชื่อมต่อ Drive</li>
                    </ol>
                  </div>
                  <button type="button" id="ws-copy-script-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-[#742B90] bg-white px-3.5 py-2 text-xs font-semibold text-[#742B90] hover:bg-[#F7F1FA] self-start shrink-0">
                    ${wsCopiedScript ? iconSvg('check', 'h-3.5 w-3.5') : iconSvg('copy', 'h-3.5 w-3.5')}
                    <span>${wsCopiedScript ? 'คัดลอกโค้ดแล้ว' : 'คัดลอกโค้ด Code.gs'}</span>
                  </button>
                </div>
                <pre id="ws-code-gs-pre" class="max-h-80 overflow-auto rounded-lg border border-zinc-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-zinc-800">${escapeHtml(appsScriptCode)}</pre>
              </div>`
            : ''
        }
        </div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-[#D5B9E1] bg-white shadow-sm">
        <div class="flex flex-col justify-between gap-3 bg-gradient-to-r from-[#742B90] to-[#9A5DAE] px-4 py-3 text-white sm:flex-row sm:items-center">
          <h2 class="m-0 flex items-center gap-2 font-display text-sm font-bold text-white">
            ${iconSvg('folder-open', 'h-4 w-4 text-[#FDE68A]')}
            <span>จัดการไฟล์รูปภาพและ PDF บน Google Drive (ผ่าน Apps Script)</span>
          </h2>
          <div class="flex flex-wrap gap-2">
            <button type="button" id="ws-load-drive-btn" ${!isAppsScriptReady || wsBusy ? 'disabled' : ''} class="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/25 disabled:opacity-50">
              ${iconSvg('refresh-cw', 'h-3.5 w-3.5 text-[#FDE68A]')}
              <span>ดึงรายการรูปภาพจาก Drive</span>
            </button>
            <label for="ws-drive-upload-input" class="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold ${
              isAppsScriptReady && !wsBusy
                ? 'cursor-pointer bg-[#FBBF24] text-[#2A0F35] hover:bg-[#F59E0B]'
                : 'cursor-not-allowed bg-white/20 text-white/70'
            }">
              ${iconSvg('cloud-upload', 'h-3.5 w-3.5')}
              <span>อัปโหลดรูปภาพ / PDF</span>
              <input id="ws-drive-upload-input" type="file" accept="image/*,.pdf" ${!isAppsScriptReady || wsBusy ? 'disabled' : ''} class="sr-only" />
            </label>
          </div>
        </div>
        <div class="p-4 sm:p-5 space-y-4">

        ${
          wsDriveFiles.length === 0
            ? `<div class="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-xs text-zinc-500">
                วาง Web App URL ของ Apps Script ด้านบน แล้วกด “ดึงรายการรูปภาพจาก Drive” หรืออัปโหลดไฟล์ใหม่
              </div>`
            : `<div class="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
                ${wsDriveFiles
                  .map(
                    (file) => `<figure class="m-0 overflow-hidden rounded-lg border border-zinc-200 bg-white">
                      ${
                        file.thumbnailLink
                          ? `<img src="${escapeHtml(safeUrl(file.thumbnailLink))}" alt="${escapeHtml(file.name)}" referrerpolicy="no-referrer" class="aspect-[4/3] w-full object-cover bg-zinc-100" />`
                          : `<div class="flex aspect-[4/3] items-center justify-center bg-[#F7F1FA] text-xs font-semibold text-[#742B90]">${escapeHtml(file.mimeType)}</div>`
                      }
                      <figcaption class="flex items-center justify-between gap-2 p-3">
                        <div class="min-w-0">
                          <div class="truncate text-xs font-semibold text-black">${escapeHtml(file.name)}</div>
                          ${
                            safeUrl(file.webViewLink)
                              ? `<a href="${escapeHtml(safeUrl(file.webViewLink))}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-medium text-[#742B90] hover:underline">เปิดใน Drive</a>`
                              : ''
                          }
                        </div>
                        <button type="button" data-ws-del-drive="${escapeHtml(file.id)}" aria-label="ลบไฟล์ ${escapeHtml(file.name)} จาก Google Drive" class="rounded p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600">
                          ${iconSvg('trash-2', 'h-4 w-4')}
                        </button>
                      </figcaption>
                    </figure>`
                  )
                  .join('')}
              </div>`
        }
        </div>
      </section>
    </div>`;

    bindEvents();
  };

  const persistSyncMetaWithoutRerender = () => {
    const latest = actions.getState();
    latest.sync = {
      ...latest.sync,
      driveFolderId: folderIdInput.trim(),
      appsScriptUrl: appsScriptUrlInput.trim(),
    };
    try {
      localStorage.setItem('nssc-km-k3-patchara-v1', JSON.stringify(latest));
    } catch {
      // ignore
    }
  };

  const bindEvents = () => {
    container.querySelector('#ws-toggle-script-btn')?.addEventListener('click', () => {
      wsShowScriptCode = !wsShowScriptCode;
      render();
    });

    container.querySelector('#ws-copy-script-btn')?.addEventListener('click', async () => {
      const code = generateAppsScriptCode(folderIdInput || actions.getState().sync.driveFolderId);
      try {
        await navigator.clipboard.writeText(code);
        wsCopiedScript = true;
        actions.showToast('คัดลอกโค้ด Code.gs เรียบร้อยแล้ว');
        render();
        setTimeout(() => {
          wsCopiedScript = false;
          if (document.body.contains(container)) render();
        }, 2500);
      } catch {
        actions.showToast('ไม่สามารถคัดลอกโค้ดอัตโนมัติได้ กรุณาคัดลอกด้วยตนเอง');
      }
    });

    container.querySelector('#ws-copy-url-btn')?.addEventListener('click', async () => {
      if (!appsScriptUrlInput.trim()) return;
      try {
        await navigator.clipboard.writeText(appsScriptUrlInput.trim());
        wsCopiedUrl = true;
        actions.showToast('คัดลอก Apps Script Web App URL แล้ว');
        render();
        setTimeout(() => {
          wsCopiedUrl = false;
          if (document.body.contains(container)) render();
        }, 2500);
      } catch {
        actions.showToast('ไม่สามารถคัดลอก URL อัตโนมัติได้ กรุณาคัดลอกด้วยตนเอง');
      }
    });

    const urlEl = container.querySelector('#apps-script-url-input');
    const copyUrlBtn = container.querySelector('#ws-copy-url-btn');
    const errEl = container.querySelector('#ws-script-validation-err');
    const testBtn = container.querySelector('#ws-test-btn');

    urlEl?.addEventListener('input', () => {
      appsScriptUrlInput = urlEl.value;
      persistSyncMetaWithoutRerender();
      const v = validateAppsScriptUrl(appsScriptUrlInput);
      if (errEl) {
        if (appsScriptUrlInput.trim() && !v.valid) {
          errEl.textContent = v.error ?? '';
          errEl.classList.remove('hidden');
        } else {
          errEl.classList.add('hidden');
        }
      }
      if (copyUrlBtn) copyUrlBtn.disabled = !appsScriptUrlInput.trim();
      if (testBtn) testBtn.disabled = !v.valid || wsBusy;
    });

    const folderEl = container.querySelector('#workspace-drive-folder-id-input');
    folderEl?.addEventListener('input', () => {
      folderIdInput = folderEl.value;
      persistSyncMetaWithoutRerender();
    });

    container.querySelector('#ws-save-settings-btn')?.addEventListener('click', () => {
      const cleanedUrl = appsScriptUrlInput.trim();
      if (cleanedUrl) {
        const v = validateAppsScriptUrl(cleanedUrl);
        if (!v.valid) {
          wsError = v.error ?? 'รูปแบบ Apps Script Web App URL ไม่ถูกต้อง';
          wsNotice = '';
          render();
          return;
        }
      }
      wsError = '';
      wsNotice = 'บันทึกการตั้งค่า Google Drive และ Apps Script เรียบร้อยแล้ว';
      actions.showToast('บันทึกการตั้งค่า Apps Script เรียบร้อยแล้ว');
      actions.updateSyncMeta(folderIdInput.trim(), cleanedUrl);
    });

    container.querySelector('#ws-reset-settings-btn')?.addEventListener('click', () => {
      actions.openConfirm({
        title: 'ยืนยันการรีเซ็ตการตั้งค่า Apps Script',
        description:
          'ต้องการล้าง Apps Script Web App URL และคืนค่า Google Drive Folder ID เริ่มต้นหรือไม่?',
        confirmLabel: 'รีเซ็ตการตั้งค่า',
        onConfirm: () => {
          folderIdInput = INITIAL_KM_STATE.sync.driveFolderId;
          appsScriptUrlInput = INITIAL_KM_STATE.sync.appsScriptUrl;
          wsError = '';
          wsNotice = 'รีเซ็ตการตั้งค่า Apps Script เป็นค่าเริ่มต้นเรียบร้อยแล้ว';
          actions.updateSyncMeta(
            INITIAL_KM_STATE.sync.driveFolderId,
            INITIAL_KM_STATE.sync.appsScriptUrl,
            ''
          );
        },
      });
    });

    testBtn?.addEventListener('click', async () => {
      wsBusy = true;
      wsError = '';
      wsNotice = '';
      render();
      try {
        const res = await testAppsScriptConnection(
          appsScriptUrlInput,
          folderIdInput.trim() || undefined
        );
        const now = new Date().toLocaleString('th-TH');
        if (res.driveFolderId) {
          folderIdInput = res.driveFolderId;
        }
        wsNotice = `เชื่อมต่อ Google Drive ผ่าน Apps Script สำเร็จ! โฟลเดอร์ "${res.folderName || folderIdInput}"`;
        wsBusy = false;
        actions.updateSyncMeta(
          res.driveFolderId || folderIdInput.trim(),
          appsScriptUrlInput.trim(),
          now
        );
      } catch (err) {
        wsBusy = false;
        wsError = err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ Google Apps Script ได้';
        render();
      }
    });

    container.querySelector('#ws-load-drive-btn')?.addEventListener('click', async () => {
      wsBusy = true;
      wsError = '';
      render();
      try {
        const files = await listDriveKmFiles(
          appsScriptUrlInput,
          folderIdInput.trim() || undefined
        );
        wsDriveFiles = files;
        wsNotice = `โหลดรายการไฟล์ภาพและ PDF จาก Google Drive แล้ว (${files.length} ไฟล์)`;
      } catch (err) {
        wsError = err instanceof Error ? err.message : 'ไม่สามารถดึงรายการไฟล์จาก Google Drive ได้';
      } finally {
        wsBusy = false;
        render();
      }
    });

    const uploadInput = container.querySelector('#ws-drive-upload-input');
    uploadInput?.addEventListener('change', async () => {
      const file = uploadInput.files?.[0];
      if (!file) return;
      wsBusy = true;
      wsError = '';
      render();
      try {
        const uploaded = await uploadFileToDrive(
          appsScriptUrlInput,
          file,
          folderIdInput.trim() || undefined
        );
        wsDriveFiles = [uploaded, ...wsDriveFiles];
        wsNotice = `อัปโหลดไฟล์ "${uploaded.name}" ขึ้น Google Drive ผ่าน Apps Script สำเร็จ`;
      } catch (err) {
        wsError = err instanceof Error ? err.message : 'อัปโหลดไปยัง Google Drive ไม่สำเร็จ';
      } finally {
        wsBusy = false;
        uploadInput.value = '';
        render();
      }
    });

    container.querySelectorAll('[data-ws-del-drive]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = wsDriveFiles.find((f) => f.id === btn.dataset.wsDelDrive);
        if (!target) return;
        actions.openConfirm({
          title: 'ยืนยันการลบไฟล์บน Google Drive',
          description: `ต้องการลบไฟล์ "${target.name}" ออกจาก Google Drive อย่างถาวรหรือไม่?`,
          confirmLabel: 'ลบไฟล์บน Drive',
          onConfirm: async () => {
            wsBusy = true;
            wsError = '';
            render();
            try {
              await deleteDriveFile(appsScriptUrlInput, target.id);
              wsDriveFiles = wsDriveFiles.filter((f) => f.id !== target.id);
              wsNotice = `ลบไฟล์ "${target.name}" ออกจาก Google Drive เรียบร้อยแล้ว`;
            } catch (err) {
              wsError = err instanceof Error ? err.message : 'ลบไฟล์ใน Google Drive ไม่สำเร็จ';
            } finally {
              wsBusy = false;
              render();
            }
          },
        });
      });
    });
  };

  render();
}
