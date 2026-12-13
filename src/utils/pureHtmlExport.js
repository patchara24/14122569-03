import {
  ALL_SYLLABUS_ASSIGNMENTS,
  LESSON_PLANS_S22107,
  LESSON_PLANS_S23105,
  NSSC_CURRICULUM_FRAMEWORKS,
  OFFICIAL_APPROVAL_MEMO,
  OFFICIAL_APPROVAL_MEMO_S23105,
  REAL_PDF_DOCUMENTS,
  SUPERVISION_EVALUATION,
  SUPERVISION_EVALUATION_S23105,
  SYLLABUS_S22107,
  SYLLABUS_S23105,
} from '../data/realCurriculumData.js';
import { SCHOOL_LOGO_URL } from '../data/seedData.js';
import { DRIVE_FOLDERS_CONFIG } from './driveAlbums.js';
import { buildPureHtmlClientRuntimeJs } from './pureHtmlClientRuntime.js';
import {
  buildPureHtmlShellDocument,
  resolveAssetUrl,
  safeJsonForHtmlScript,
} from './pureHtmlIcons.js';

export function generatePureHtmlGoogleSitesPage(sourceState, options = {}) {
  const assetBaseUrl = String(options.assetBaseUrl ?? '').trim();
  const appsScriptUrl = String(options.appsScriptUrl ?? sourceState.sync.appsScriptUrl ?? '').trim();

  const homeBannerUrl =
    String(options.bannerUrlOverride ?? '').trim() ||
    resolveAssetUrl('/assets/aistudio/Nakhonsawan_Teacher_Banner_29300ee6.png', assetBaseUrl) ||
    resolveAssetUrl(sourceState.headerBannerUrl, assetBaseUrl);

  const dashboardBannerUrl =
    String(options.bannerUrlOverride ?? '').trim() ||
    resolveAssetUrl(sourceState.headerBannerUrl, assetBaseUrl);

  const avatarUrl =
    String(options.avatarUrlOverride ?? '').trim() ||
    resolveAssetUrl(sourceState.profile.avatarUrl, assetBaseUrl);

  const schoolLogoUrl = resolveAssetUrl(SCHOOL_LOGO_URL, assetBaseUrl);

  const normalizedTopics = sourceState.topics.map((topic) => ({
    ...topic,
    attachments: topic.attachments.map((att) => ({
      ...att,
      url: resolveAssetUrl(att.url, assetBaseUrl),
      embedUrl: att.embedUrl ? resolveAssetUrl(att.embedUrl, assetBaseUrl) : undefined,
    })),
  }));

  const resolvedPdfDocuments = REAL_PDF_DOCUMENTS.map((doc) => ({
    ...doc,
    url: resolveAssetUrl(doc.url, assetBaseUrl),
  }));

  const cleanSeedState = {
    ...sourceState,
    headerBannerUrl: dashboardBannerUrl,
    homeBannerUrl,
    schoolLogoUrl,
    pdfDocuments: resolvedPdfDocuments,
    scheduleReferenceUrl: resolveAssetUrl(sourceState.scheduleReferenceUrl, assetBaseUrl),
    profile: {
      ...sourceState.profile,
      avatarUrl,
    },
    topics: normalizedTopics,
    sync: {
      ...sourceState.sync,
      appsScriptUrl,
    },
  };

  const curriculumBundle = {
    pdfDocuments: resolvedPdfDocuments,
    syllabusS22107: {
      ...SYLLABUS_S22107,
      pdfUrl: resolveAssetUrl(SYLLABUS_S22107.pdfUrl, assetBaseUrl),
    },
    syllabusS23105: {
      ...SYLLABUS_S23105,
      pdfUrl: resolveAssetUrl(SYLLABUS_S23105.pdfUrl, assetBaseUrl),
      planPdfUrl: resolveAssetUrl(SYLLABUS_S23105.planPdfUrl, assetBaseUrl),
    },
    lessonPlansS22107: LESSON_PLANS_S22107,
    lessonPlansS23105: LESSON_PLANS_S23105,
    supervision: SUPERVISION_EVALUATION,
    supervisionS23105: SUPERVISION_EVALUATION_S23105,
    frameworks: NSSC_CURRICULUM_FRAMEWORKS,
    officialMemo: OFFICIAL_APPROVAL_MEMO,
    officialMemoS23105: OFFICIAL_APPROVAL_MEMO_S23105,
    allAssignments: ALL_SYLLABUS_ASSIGNMENTS,
  };

  const initialPage = String(options.initialPage ?? '').trim();
  const initialTopic = String(options.initialTopic ?? '').trim();
  const initialTab = String(options.initialTab ?? '').trim();
  const embedOnly = Boolean(options.embedOnly || options.embedMode === 'embed-only');
  const customTitle = String(options.customTitle ?? '').trim();
  const customLink = String(options.customLink ?? '').trim();

  const pageLabelMap = {
    home: 'หน้าแรก',
    dashboard: 'Dashboard ภาพรวม KM',
    dashboard2: 'Dashboard2 ความเชื่อมโยง PDCA',
    'profile-personal': 'ประวัติส่วนตัว',
    'profile-career': 'ประวัติการทำงาน',
    'profile-subjects': 'รายวิชาที่สอน',
    'home-schedule': 'ตารางสอน 2/2569',
    'home-workload': 'ภาระงาน',
    'drive-docs-images':
      initialTab === 'part2'
        ? 'Drive+เอกสาร/ภาพ (คลังภาพหลักฐาน)'
        : 'Drive+เอกสาร/ภาพ (ทะเบียนเอกสาร)',
  };
  const matchedTopic = initialTopic
    ? normalizedTopics.find((t) => t.id === initialTopic)
    : null;
  const baseLabel = matchedTopic
    ? matchedTopic.menuTitle
    : pageLabelMap[initialPage] || '';
  const targetLabel = customTitle || baseLabel;

  const pageTitle = targetLabel
    ? `${targetLabel} · KM ${sourceState.profile.fullName} · ${sourceState.profile.schoolName}`
    : `KM ${sourceState.profile.fullName} · ${sourceState.profile.schoolName}`;
  const pageDescription = targetLabel
    ? `${targetLabel}${customLink ? ` (${customLink})` : ''} — ระบบจัดการความรู้ (KM) ${sourceState.profile.fullName} ${sourceState.profile.schoolName}`
    : `ระบบจัดการความรู้ (KM) ${sourceState.profile.fullName} ${sourceState.profile.schoolName} ภาคเรียนที่ 2 ปีการศึกษา 2569`;

  const seedJson = safeJsonForHtmlScript({
    state: cleanSeedState,
    config: {
      appsScriptUrl,
      embedMode: options.embedMode ?? 'google-sites',
      embedOnly,
      initialPage,
      initialTopic,
      initialTab,
      customTitle,
      customLink,
    },
    curriculum: curriculumBundle,
    driveFolders: DRIVE_FOLDERS_CONFIG,
    activityAlbums: Array.isArray(options.activityAlbums) ? options.activityAlbums : [],
    folderSubalbums: options.folderSubalbums && typeof options.folderSubalbums === 'object' ? options.folderSubalbums : {},
  });

  const clientScript = buildPureHtmlClientRuntimeJs();
  return buildPureHtmlShellDocument(pageTitle, pageDescription, seedJson, clientScript);
}
