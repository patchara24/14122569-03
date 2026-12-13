import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_KM_STATE } from '../data/seedData.js';
import { filterHomeTopics, searchKmContent } from './searchHelpers.js';

test('searchKmContent finds KM topics, PDFs, lesson plans, and schedule slots accurately', () => {
  const s22Results = searchKmContent(INITIAL_KM_STATE, 'ส22107');
  assert.ok(s22Results.counts.topics > 0);
  assert.ok(s22Results.counts.curriculum > 0);
  assert.ok(s22Results.counts.schedule > 0);
  assert.ok(s22Results.items.some((item) => item.actionType === 'pdf'));

  const s23Plans = searchKmContent(INITIAL_KM_STATE, 'Co-5STEPs', { category: 'curriculum' });
  assert.ok(s23Plans.items.length > 0);
  assert.ok(s23Plans.items.some((item) => item.actionType === 'lesson-plan' || item.actionType === 'pdf'));

  const s23Assign = searchKmContent(INITIAL_KM_STATE, 'อวมงคล', { category: 'curriculum' });
  const roleplay = s23Assign.items.find((item) => item.actionType === 'syllabus');
  assert.ok(roleplay);
  assert.equal(roleplay.subjectCode, 'S23105');
  assert.ok(roleplay.subtitle.includes('ส 1.1 ม.3/10'));

  const plcResults = searchKmContent(INITIAL_KM_STATE, 'PLC', { category: 'topics' });
  assert.ok(plcResults.items.some((item) => item.topicId === 'd3-plc'));

  const embedPages = searchKmContent(INITIAL_KM_STATE, 'Google Sites', {
    category: 'pages',
    embedMode: true,
  });
  assert.equal(embedPages.items.some((item) => item.navSection === 'google-sites'), false);

  const adminPages = searchKmContent(INITIAL_KM_STATE, 'Google Sites', {
    category: 'pages',
    embedMode: false,
  });
  assert.equal(adminPages.items.some((item) => item.navSection === 'google-sites'), true);
});

test('filterHomeTopics filters KM topics by title, indicator code, and evidence titles', () => {
  assert.equal(filterHomeTopics(INITIAL_KM_STATE.topics, '').length, INITIAL_KM_STATE.topics.length);

  const carMatches = filterHomeTopics(INITIAL_KM_STATE.topics, 'วิจัย');
  assert.ok(carMatches.some((t) => t.id === 'd1-research'));

  const indicatorMatches = filterHomeTopics(INITIAL_KM_STATE.topics, 'ส 3.1');
  assert.ok(indicatorMatches.length >= 1);

  const emptyMatches = filterHomeTopics(INITIAL_KM_STATE.topics, 'ไม่พบคำนี้แน่นอน12345');
  assert.equal(emptyMatches.length, 0);
});
