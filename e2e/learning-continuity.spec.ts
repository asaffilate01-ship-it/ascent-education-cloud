import {test, expect, type Page, type Locator, type BrowserContext} from '@playwright/test';
import {academicRecords, tenant, user, type Row} from './support/syntheticAcademicRecords';
import {dismissConsent, inspectLayouts} from './support/layoutEvidence';

test.use({actionTimeout: 15_000, navigationTimeout: 30_000});
test.describe.configure({retries: 0});

const uuid = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
const moduleId = uuid(101), planId = uuid(201), taskId = uuid(301), secondTaskId = uuid(302);
const tutorId = uuid(11), learnerId = uuid(12), oldAttempt = uuid(401), reviewedAttempt = uuid(402), pendingAttempt = uuid(403);
const skill = 'Explain equivalent fractions';
const oldAnswer = 'I drew six equal parts and shaded three. I first needed a hint to compare their size with one half.';
const latestAnswer = 'Without hints I drew three sixths and one half on equal wholes, then explained why their values are equal.';
const oldFeedback = 'The diagram uses equal parts. Practise explaining why changing the denominator requires changing the numerator too.';
const latestFeedback = 'You justified both equivalent fractions independently. Next, explain the same relationship using a different denominator.';
const freshAnswer = 'I compared four eighths with one half, using equal-sized wholes, and explained how dividing both numbers by four preserves the value.';
const submittedAt = '2026-11-30T10:00:00Z';

async function learningRecords(context: BrowserContext, role: string, tables: Record<string, Row[]>) {
  const fixture = await academicRecords(context, role, tables);
  // The fixed academic date can be ahead of the host clock that prepared the
  // initial synthetic session. Keep that entirely local token refresh explicit.
  const expires = Math.floor(Date.parse(submittedAt) / 1000) + 86400;
  const token = Buffer.from(JSON.stringify({alg: 'HS256', typ: 'JWT'})).toString('base64') + '.' +
    Buffer.from(JSON.stringify({sub: user.id, role: 'authenticated', exp: expires})).toString('base64') + '.synthetic';
  fixture.overrides.set('token', request => request.pathname === '/auth/v1/token' ? {body: {
    access_token: token, refresh_token: 'synthetic', token_type: 'bearer',
    expires_at: expires, expires_in: 86400, user,
  }} : undefined);
  return fixture;
}

function learningTables(teacher = false): Record<string, Row[]> {
  return {
    modules: [{id: moduleId, tenant_id: tenant, lecturer_id: teacher ? user.id : tutorId,
      title: 'Mathematics — fractions and reasoning', status: 'active'}],
    unipathway_learning_plans: [{id: planId, module_id: moduleId, student_id: teacher ? learnerId : user.id,
      goal: 'Explain equivalent fractions with diagrams, examples and independent reasoning.', created_by: teacher ? user.id : tutorId}],
    unipathway_learning_tasks: [{id: taskId, plan_id: planId, position: 1, skill, baseline: 'with_hints',
      diagnostic_evidence: 'The learner compared equal parts correctly but needed a prompt to explain equivalent denominators.',
      instruction: 'Use a fresh example to explain equivalent fractions. Draw equal wholes and justify each step before comparing with previous work.'},
    {id: secondTaskId, plan_id: planId, position: 2, skill: 'Compare a different pair of fractions', baseline: 'not_assessed',
      diagnostic_evidence: 'A different pair of fractions is available for a separate tutor-led diagnostic.',
      instruction: 'Explain whether two thirds and four sixths are equivalent. Show a labelled diagram and your reasoning.'}],
    unipathway_learning_attempts: [
      {id: oldAttempt, task_id: taskId, response: oldAnswer, help_requested: false,
        submitted_at: '2026-11-14T08:00:00Z', outcome: 'with_hints', feedback: oldFeedback,
        reviewed_by: teacher ? user.id : tutorId, reviewed_at: '2026-11-14T09:00:00Z'},
      {id: reviewedAttempt, task_id: taskId, response: latestAnswer, help_requested: false,
        submitted_at: '2026-11-21T08:00:00Z', outcome: 'independent', feedback: latestFeedback,
        reviewed_by: teacher ? user.id : tutorId, reviewed_at: '2026-11-21T09:00:00Z'},
    ],
  };
}

async function openPractice(page: Page, teacher = false): Promise<Locator> {
  await page.clock.setFixedTime(new Date(submittedAt));
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.setViewportSize({width: 390, height: 1000});
  await page.goto(`/${teacher ? 'lecturer/learning-plans' : 'student/learning-plan'}?module=${moduleId}&plan=${planId}&task=${taskId}`);
  await dismissConsent(page);
  // Reopen the exact saved address without the cookie dialog owning focus.
  await page.reload();
  const activity = page.locator(`#learning-activity-${taskId}`);
  await expect(activity.getByRole('heading', {name: `1. ${skill}`, exact: true})).toBeVisible();
  await expect(page.getByRole('combobox', {name: 'Learning plan', exact: true})).toHaveValue(planId);
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe(`learning-activity-${taskId}`);
  expect(new URL(page.url()).searchParams.get('task')).toBe(taskId);
  return activity;
}

async function expectLocked(page: Page, activity: Locator) {
  await expect(page.getByRole('button', {name: 'Refresh learning plans', exact: true})).toBeDisabled();
  await expect(page.getByRole('combobox', {name: 'Learning plan', exact: true})).toBeDisabled();
  for (const action of await page.getByRole('button', {name: /Open practice record for/}).all()) {
    await expect(action).toBeDisabled();
  }
  await expect(activity.getByRole('button', {name: 'Check recorded status', exact: true})).toBeEnabled();
  await expect(activity.getByRole('button', {name: 'Retry same request', exact: true})).toBeEnabled();
  await expect(page.getByRole('status', {name: 'Learning save receipt', exact: true})).toHaveCount(0);
}

async function expectReadableControls(region: Locator) {
  const clipped = await region.evaluate(root => Array.from(root.querySelectorAll('button, summary, label')).flatMap(element => {
    const box = element.getBoundingClientRect();
    if (!box.width || !box.height) return [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const issues: string[] = [];
    while (walker.nextNode()) {
      const text = walker.currentNode;
      if (!text.textContent?.trim()) continue;
      const parent = text.parentElement;
      if (!parent || parent.closest('.sr-only') || getComputedStyle(parent).visibility === 'hidden') continue;
      const range = document.createRange(); range.selectNodeContents(text);
      for (const rect of range.getClientRects()) {
        if (rect.width && (rect.left < box.left - 1 || rect.right > box.right + 1)) issues.push(text.textContent.trim());
      }
    }
    return issues;
  }));
  expect(clipped, 'Visible control text must remain within its actual touch target').toEqual([]);
}

const runtimeErrors = new WeakMap<Page, string[]>();
test.beforeEach(({page}) => {
  const errors: string[] = [];
  runtimeErrors.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
});
test.afterEach(({page}) => {
  expect(runtimeErrors.get(page) || [], 'Learning continuity must not raise unhandled browser errors').toEqual([]);
});

test('the exact learner activity separates latest feedback from earlier answers and keeps evidence readable across devices', async ({context, page}, info) => {
  test.setTimeout(150_000);
  const tables = learningTables();
  const fixture = await learningRecords(context, 'student', tables);
  fixture.rpc.set('get_unipathway_learning_share_options', () => ({body: []}));
  const activity = await openPractice(page);
  const evidence = activity.getByRole('region', {name: `Practice evidence for ${skill}`, exact: true});
  await expect(evidence.getByRole('heading', {name: 'Latest tutor feedback', exact: true})).toBeVisible();
  await expect(evidence.getByText(latestFeedback, {exact: true}).first()).toBeVisible();
  await expect(evidence.getByText(oldAnswer, {exact: true})).toBeHidden();
  await expect(evidence.getByText(latestAnswer, {exact: true})).toBeHidden();
  const facts = evidence.getByRole('region', {name: 'Reviewed practice history', exact: true});
  await expect(facts.locator('dd')).toHaveText(['2', '1']);
  await expect(facts).toContainText('Repeated practice recorded');
  await expect(facts).toContainText('They do not measure retention or curriculum mastery.');
  await expect(evidence).toContainText('Pakistan time');
  const latestTime = evidence.locator('time[datetime="2026-11-21T09:00:00.000Z"]').first();
  await expect(latestTime).toBeVisible();
  await expect(latestTime).toContainText(/2:00\s?pm|14:00/i);
  await inspectLayouts(page, info, 'learner-practice-evidence');
  await page.setViewportSize({width: 360, height: 1000});
  await expectReadableControls(activity);
  const history = evidence.locator('summary').filter({hasText: 'Previous work and tutor reviews'});
  await history.focus();
  await history.press('Enter');
  await expect(evidence.getByText(oldAnswer, {exact: true})).toBeVisible();
  await expect(evidence.getByText(latestAnswer, {exact: true})).toBeVisible();
  await expectReadableControls(evidence);
  await page.screenshot({path: info.outputPath('learner-history-keyboard-dark-200-percent-text-360.png'), fullPage: true, animations: 'disabled'});
  await history.press('Enter');
  await expect(evidence.getByText(oldAnswer, {exact: true})).toBeHidden();
  expect(fixture.requests.filter(request => request.method === 'POST' && request.pathname.includes('/rpc/') &&
    !['ensure_my_account', 'get_unipathway_learning_share_options'].includes(request.name))).toEqual([]);
  expect(fixture.requests.filter(request => request.name === 'unipathway_learning_plans').every(request =>
    request.params.get('student_id') === `eq.${user.id}` && request.params.get('module_id') === `in.(${moduleId})`)).toBe(true);
});

test('a learner confirms a persisted uncertain attempt with a read-only status check and no duplicate submission', async ({context, page}, info) => {
  test.setTimeout(150_000);
  const tables = learningTables();
  const fixture = await learningRecords(context, 'student', tables);
  fixture.rpc.set('get_unipathway_learning_share_options', () => ({body: []}));
  let receipt = '', visible = false;
  fixture.overrides.set('unipathway_learning_attempts', request => {
    if (receipt && request.params.get('id') === `eq.${receipt}` && !visible) {
      return {status: 503, body: {message: 'Synthetic interruption after stored learner attempt'}};
    }
  });
  fixture.rpc.set('submit_unipathway_learning_attempt', request => {
    receipt = String(request.body!.p_id);
    tables.unipathway_learning_attempts.push({id: receipt, task_id: request.body!.p_task,
      response: request.body!.p_response, help_requested: request.body!.p_help, submitted_at: submittedAt,
      outcome: null, feedback: null, reviewed_by: null, reviewed_at: null});
    return {body: null};
  });
  const activity = await openPractice(page);
  const input = activity.getByRole('textbox', {name: 'Your working and explanation', exact: true});
  await input.fill(freshAnswer);
  await activity.getByRole('checkbox', {name: 'I need tutor help', exact: true}).check();
  await activity.getByRole('button', {name: 'Send work or request help', exact: true}).click();
  const recovery = activity.getByRole('region', {name: 'Unconfirmed learning save', exact: true});
  await expect(recovery).toBeVisible();
  await expect(input).toHaveValue(freshAnswer);
  await expect(input).toBeDisabled();
  await expect(activity.getByRole('checkbox', {name: 'I need tutor help', exact: true})).toBeDisabled();
  await expectLocked(page, activity);
  await inspectLayouts(page, info, 'learner-attempt-recovery');
  await page.setViewportSize({width: 360, height: 1000});
  await expectReadableControls(recovery);
  await recovery.getByRole('button', {name: 'Check recorded status', exact: true}).scrollIntoViewIfNeeded();
  await page.screenshot({path: info.outputPath('learner-recovery-actions-dark-200-percent-text-360.png'), animations: 'disabled'});
  visible = true;
  const beforeCheck = fixture.requests.length;
  await recovery.getByRole('button', {name: 'Check recorded status', exact: true}).click();
  const saved = page.getByRole('status', {name: 'Learning save receipt', exact: true});
  await expect(saved).toContainText('Learning save confirmed');
  await expect(saved).toContainText(receipt);
  await expect(page.getByRole('button', {name: 'Refresh learning plans', exact: true})).toBeEnabled();
  await expect(activity.getByRole('textbox', {name: 'Your working and explanation', exact: true})).toHaveCount(0);
  await expect(activity.getByRole('region', {name: `Practice evidence for ${skill}`, exact: true})).toContainText(freshAnswer);
  expect(fixture.requests.filter(request => request.name === 'submit_unipathway_learning_attempt')).toHaveLength(1);
  expect(fixture.requests.slice(beforeCheck).filter(request => request.name === 'submit_unipathway_learning_attempt')).toEqual([]);
  expect(tables.unipathway_learning_attempts.filter(attempt => attempt.id === receipt)).toHaveLength(1);
  const checks = fixture.requests.slice(beforeCheck).filter(request => request.name === 'unipathway_learning_attempts' && request.params.get('id') === `eq.${receipt}`);
  expect(checks.length).toBeGreaterThan(0);
  expect(checks.every(request => request.method === 'GET' && request.params.get('task_id') === `eq.${taskId}`)).toBe(true);
});

test('missing or mismatched receipts retain the frozen learner request until an identical retry is verified', async ({context, page}) => {
  const tables = learningTables();
  const fixture = await learningRecords(context, 'student', tables);
  fixture.rpc.set('get_unipathway_learning_share_options', () => ({body: []}));
  let receipt = '', writes = 0, mismatch = false;
  fixture.overrides.set('unipathway_learning_attempts', request => {
    if (mismatch && receipt && request.params.get('id') === `eq.${receipt}`) {
      return {body: [{id: receipt, task_id: secondTaskId, response: 'A different request must never confirm this work.',
        help_requested: false, submitted_at: submittedAt, outcome: null, feedback: null, reviewed_by: null, reviewed_at: null}]};
    }
  });
  fixture.rpc.set('submit_unipathway_learning_attempt', request => {
    receipt = String(request.body!.p_id);
    if (++writes === 1) return {status: 503, body: {message: 'Synthetic interruption before confirmed write'}};
    tables.unipathway_learning_attempts.push({id: receipt, task_id: request.body!.p_task,
      response: request.body!.p_response, help_requested: request.body!.p_help, submitted_at: submittedAt,
      outcome: null, feedback: null, reviewed_by: null, reviewed_at: null});
    return {body: receipt};
  });
  const activity = await openPractice(page);
  const input = activity.getByRole('textbox', {name: 'Your working and explanation', exact: true});
  await input.fill(freshAnswer);
  await activity.getByRole('button', {name: 'Send work or request help', exact: true}).click();
  const recovery = activity.getByRole('region', {name: 'Unconfirmed learning save', exact: true});
  await expect(recovery).toBeVisible();
  await expectLocked(page, activity);
  await recovery.getByRole('button', {name: 'Check recorded status', exact: true}).click();
  await expect(recovery).toContainText('No matching receipt is visible yet');
  expect(writes).toBe(1);
  mismatch = true;
  await recovery.getByRole('button', {name: 'Check recorded status', exact: true}).click();
  await expect(recovery).toContainText(/do(?:es)? not match/);
  await expectLocked(page, activity);
  await expect(input).toHaveValue(freshAnswer);
  expect(writes).toBe(1);
  mismatch = false;
  await recovery.getByRole('button', {name: 'Retry same request', exact: true}).click();
  await expect(page.getByRole('status', {name: 'Learning save receipt', exact: true})).toContainText(receipt);
  const requests = fixture.requests.filter(request => request.name === 'submit_unipathway_learning_attempt');
  expect(requests).toHaveLength(2);
  expect(requests[1].body).toEqual(requests[0].body);
  expect(requests[0].body).toMatchObject({p_task: taskId, p_response: freshAnswer, p_help: false});
  expect(tables.unipathway_learning_attempts.filter(attempt => attempt.id === receipt)).toHaveLength(1);
});

test('the tutor compares current work with prior evidence and confirms an immutable review through matching readback', async ({context, page}, info) => {
  test.setTimeout(150_000);
  const tables = learningTables(true);
  tables.unipathway_learning_attempts.push({id: pendingAttempt, task_id: taskId, response: freshAnswer,
    help_requested: false, submitted_at: '2026-11-30T09:00:00Z', outcome: null, feedback: null,
    reviewed_by: null, reviewed_at: null});
  const fixture = await learningRecords(context, 'lecturer', tables);
  fixture.rpc.set('get_unipathway_tuition_roster', () => ({body: [{module_id: moduleId,
    module_title: 'Mathematics — fractions and reasoning', student_id: learnerId, student_name: 'Aisha Khan'}]}));
  let reviewSent = false, visible = false;
  const feedback = 'The learner explained a different denominator independently and justified the equal-sized whole. Continue with a fresh application at the next review.';
  fixture.overrides.set('unipathway_learning_attempts', request => {
    if (reviewSent && request.params.get('id') === `eq.${pendingAttempt}` && !visible) {
      return {status: 503, body: {message: 'Synthetic review receipt temporarily unavailable'}};
    }
  });
  fixture.rpc.set('review_unipathway_learning_attempt', request => {
    reviewSent = true;
    const attempt = tables.unipathway_learning_attempts.find(row => row.id === request.body!.p_attempt)!;
    Object.assign(attempt, {outcome: request.body!.p_outcome, feedback: request.body!.p_feedback,
      reviewed_by: user.id, reviewed_at: submittedAt});
    return {body: null};
  });
  const activity = await openPractice(page, true);
  const evidence = activity.getByRole('region', {name: `Practice evidence for ${skill}`, exact: true});
  await expect(evidence.getByText(freshAnswer, {exact: true})).toBeVisible();
  await expect(evidence.getByText(latestAnswer, {exact: true}).first()).toBeVisible();
  await expect(evidence.getByText(latestFeedback, {exact: true}).first()).toBeVisible();
  await expect(evidence).toContainText('Pakistan time');
  const outcome = activity.getByRole('combobox', {name: 'Observed understanding', exact: true});
  const notes = activity.getByRole('textbox', {name: 'Evidence observed and next steps for the learner', exact: true});
  await outcome.selectOption('independent');
  await notes.fill(feedback);
  await inspectLayouts(page, info, 'tutor-practice-comparison');
  await page.setViewportSize({width: 360, height: 1000});
  await expectReadableControls(activity);
  await expect(outcome).toHaveValue('independent');
  await expect(notes).toHaveValue(feedback);
  await activity.getByRole('button', {name: 'Confirm teaching review', exact: true}).scrollIntoViewIfNeeded();
  await page.screenshot({path: info.outputPath('tutor-review-actions-dark-200-percent-text-360.png'), animations: 'disabled'});
  await activity.getByRole('button', {name: 'Confirm teaching review', exact: true}).click();
  const recovery = activity.getByRole('region', {name: 'Unconfirmed learning save', exact: true});
  await expect(recovery).toBeVisible();
  await expect(outcome).toBeDisabled();
  await expect(notes).toHaveValue(feedback);
  await expect(notes).toBeDisabled();
  await expectLocked(page, activity);
  visible = true;
  await recovery.getByRole('button', {name: 'Check recorded status', exact: true}).click();
  const receipt = page.getByRole('status', {name: 'Learning save receipt', exact: true});
  await expect(receipt).toContainText('Learning save confirmed');
  await expect(receipt).toContainText(pendingAttempt);
  await expect(activity.getByRole('button', {name: 'Confirm teaching review', exact: true})).toHaveCount(0);
  await expect(activity.getByText(feedback, {exact: true}).first()).toBeVisible();
  const reviews = fixture.requests.filter(request => request.name === 'review_unipathway_learning_attempt');
  expect(reviews).toHaveLength(1);
  expect(reviews[0].body).toEqual({p_attempt: pendingAttempt, p_outcome: 'independent', p_feedback: feedback});
  expect(fixture.requests.filter(request => request.name === 'submit_unipathway_learning_attempt' ||
    request.name === 'add_unipathway_learning_task')).toEqual([]);
});
