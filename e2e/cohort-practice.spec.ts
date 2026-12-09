import {test, expect, type Page, type Locator} from '@playwright/test';
import {academicRecords, tenant, user, type Row} from './support/syntheticAcademicRecords';
import {dismissConsent, inspectLayouts} from './support/layoutEvidence';

test.use({actionTimeout: 15_000, navigationTimeout: 30_000});
test.describe.configure({retries: 0});

const uuid = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
const moduleId = uuid(101), syllabusId = uuid(201), objectiveId = uuid(301);
const learners = [
  {id: uuid(11), plan: uuid(501), name: 'Aisha Khan'},
  {id: uuid(12), plan: uuid(502), name: 'Hamza Ali'},
  {id: uuid(13), plan: uuid(503), name: 'Bilal Ahmed'},
];
const guidedActivity = 'Use fraction strips to explain why three sixths equal one half. Draw both fractions and justify each step before checking without hints.';
const reinforcementActivity = 'Draw one whole split into four equal pieces. Shade two pieces, explain why this is one half, and then show the same relationship with sixths.';
const diagnosticTask = 'Explain equivalent fractions using a diagram, then solve one new example independently.';
const diagnostics = [
  '29 November: Aisha explained equal parts correctly but needed one prompt to connect equivalent denominators in the class diagnostic.',
  '29 November: Hamza counted shaded parts correctly but did not yet distinguish the denominator from the numerator in the class diagnostic.',
];

function learningTables(): Record<string, Row[]> {
  return {
    modules: [{id: moduleId, tenant_id: tenant, lecturer_id: user.id, title: 'Mathematics — fractions and reasoning', status: 'active'}],
    unipathway_learning_plans: learners.map(learner => ({id: learner.plan, module_id: moduleId,
      student_id: learner.id, goal: `Explain equivalent fractions using evidence and reasoning: ${learner.name}.`, created_by: user.id})),
    unipathway_learning_tasks: [],
    unipathway_learning_attempts: [],
    unipathway_exam_syllabuses: [{id: syllabusId, tenant_id: tenant, module_id: moduleId,
      awarding_body: 'Centre-reviewed tuition curriculum', examination: 'Class 9 practice', subject: 'Mathematics',
      specification_version: '2026.1', course_delivery_status: 'approved_for_tuition',
      curriculum_reviewed_by: uuid(99), curriculum_reviewed_at: '2026-11-28T09:00:00Z'}],
    unipathway_syllabus_objectives: [{id: objectiveId, tenant_id: tenant, syllabus_id: syllabusId,
      objective_code: 'M1', topic: 'Equivalent fractions', objective_text: 'Explain equivalent fractions using diagrams and justified numerical reasoning.',
      display_order: 1, requires_supervised_practical: false}],
  };
}

async function startPreparation(page: Page, typeFirstDiagnostic=false): Promise<Locator> {
  await page.clock.setFixedTime(new Date('2026-11-29T12:00:00Z'));
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.setViewportSize({width: 390, height: 1000});
  await page.goto(`/lecturer/learning-plans?module=${moduleId}`);
  await dismissConsent(page);
  const desk = page.getByRole('region', {name: 'Cohort practice preparation', exact: true});
  await expect(desk).toBeVisible();
  await desk.getByRole('button', {name: 'Prepare cohort practice', exact: true}).click();
  await desk.getByRole('combobox', {name: 'Practice module', exact: true}).selectOption(moduleId);
  await desk.getByRole('button', {name: 'Choose reviewed objective', exact: true}).click();
  await desk.getByRole('button', {name: 'M1 — Equivalent fractions Mathematics · 2026.1', exact: true}).click();
  await desk.getByRole('button', {name: 'Use objective for individual practice', exact: true}).click();
  for (const [index, learner] of learners.slice(0, 2).entries()) {
    await desk.getByRole('checkbox', {name: `Select ${learner.name}`, exact: true}).check();
    await desk.getByRole('combobox', {name: `Practice approach for ${learner.name}`, exact: true}).selectOption(index ? 'reinforcement' : 'guided');
    await desk.getByRole('combobox', {name: `Observed starting point for ${learner.name}`, exact: true}).selectOption(index ? 'needs_support' : 'with_hints');
    const task = desk.getByLabel(`Task or question presented for ${learner.name}`, {exact: true});
    const response = desk.getByLabel(`Learner response / demonstrated work for ${learner.name}`, {exact: true});
    if (typeFirstDiagnostic && index === 0) {
      await task.pressSequentially('What is two plus two?');
      await task.press('Enter');
      await task.pressSequentially('Give a number.');
      await expect(task).toHaveValue('What is two plus two?\nGive a number.');
      await response.pressSequentially('4');
      await expect(response).toHaveValue('4');
    } else {
      await task.fill(diagnosticTask);
      await response.fill(diagnostics[index]);
    }
  }
  await desk.getByLabel('Guided application activity', {exact: true}).fill(guidedActivity);
  await desk.getByLabel('Reinforcement activity', {exact: true}).fill(reinforcementActivity);
  return desk;
}

function recordTask(tables: Record<string, Row[]>, body: Row) {
  tables.unipathway_learning_tasks.push({id: body.p_id, plan_id: body.p_plan,
    skill: body.p_skill, baseline: body.p_baseline, diagnostic_evidence: body.p_diagnostic,
    instruction: body.p_instruction, created_by: user.id, position: 1, created_at: '2026-11-29T12:00:00Z'});
}

const runtimeErrors = new WeakMap<Page, string[]>();
test.beforeEach(({page}) => {
  const errors: string[] = [];
  runtimeErrors.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
});
test.afterEach(({page}) => {
  expect(runtimeErrors.get(page) || [], 'Cohort preparation must not raise unhandled browser errors').toEqual([]);
});

test('a reviewed teaching group keeps individual diagnostics and recovers partial assignment without duplicates', async ({context, page}, info) => {
  test.setTimeout(180_000);
  const tables = learningTables(), originalPlans = structuredClone(tables.unipathway_learning_plans);
  const fixture = await academicRecords(context, 'lecturer', tables);
  fixture.rpc.set('get_unipathway_tuition_roster', () => ({body: learners.map(learner => ({
    module_id: moduleId, module_title: 'Mathematics — fractions and reasoning', student_id: learner.id, student_name: learner.name,
  }))}));
  let hiddenReceipt = '';
  let allowReceipt = false;
  fixture.overrides.set('unipathway_learning_tasks', request => {
    if (!allowReceipt && hiddenReceipt && request.params.get('id') === `eq.${hiddenReceipt}`) {
      return {status: 503, body: {message: 'Synthetic readback unavailable after persisted task'}};
    }
  });
  fixture.rpc.set('add_unipathway_learning_task', request => {
    const body = request.body!;
    recordTask(tables, body);
    if (body.p_plan === learners[1].plan) {
      hiddenReceipt = String(body.p_id);
      return {body: null};
    }
    return {body: body.p_id};
  });
  const desk = await startPreparation(page, true);
  const taskWrites = () => fixture.requests.filter(request => request.name === 'add_unipathway_learning_task');
  expect(taskWrites()).toHaveLength(0);
  await expect(desk.getByRole('checkbox', {name: 'Select Bilal Ahmed', exact: true})).not.toBeChecked();
  await page.screenshot({path: info.outputPath('cohort-diagnostic-editor-390.png'), fullPage: true, animations: 'disabled'});
  await desk.getByRole('button', {name: 'Review individual assignments', exact: true}).click();
  const review = desk.getByRole('region', {name: 'Review cohort assignments', exact: true});
  await expect(review).toBeVisible();
  await expect(review.getByRole('heading', {name: 'Review individual assignments', exact: true})).toBeFocused();
  await expect(review.getByRole('article', {name: 'Assignment for Aisha Khan'}).getByText('4',{exact:true})).toBeVisible();
  await expect(review).toContainText(diagnostics[1]);
  await expect(review).toContainText(guidedActivity);
  await expect(review).toContainText(reinforcementActivity);
  await expect(review).toContainText('Aisha Khan');
  await expect(review).toContainText('Hamza Ali');
  await expect(review).not.toContainText('Bilal Ahmed');
  expect(taskWrites()).toHaveLength(0);
  await inspectLayouts(page, info, 'cohort-reviewed-assignments');
  await page.setViewportSize({width: 360, height: 1000});
  const enlargedConfirm = review.getByRole('button', {name: 'Confirm and assign practice', exact: true});
  await enlargedConfirm.scrollIntoViewIfNeeded();
  await expect(enlargedConfirm).toBeInViewport();
  const touchTarget = await enlargedConfirm.boundingBox();
  expect(touchTarget?.height).toBeGreaterThanOrEqual(44);
  expect(touchTarget?.width).toBeGreaterThanOrEqual(44);
  await page.screenshot({path: info.outputPath('cohort-review-actions-dark-200-percent-text-360.png'), animations: 'disabled'});
  await page.evaluate(() => {document.documentElement.style.fontSize = ''; document.documentElement.classList.remove('dark');});
  await page.setViewportSize({width: 390, height: 1000});
  const confirm = review.getByRole('button', {name: 'Confirm and assign practice', exact: true});
  await confirm.click();
  const resume = review.getByRole('button', {name: 'Resume remaining assignments', exact: true});
  await expect(resume).toBeEnabled();
  expect(taskWrites()).toHaveLength(2);
  await expect(desk.getByRole('heading', {name: 'All individual assignments confirmed', exact: true})).toHaveCount(0);
  await expect(page.getByRole('button', {name: 'Refresh learning plans', exact: true})).toBeDisabled();
  await expect(page.getByRole('combobox', {name: 'Learning plan', exact: true})).toBeDisabled();
  await expect(review.getByRole('button', {name: 'Back to editing', exact: true})).toHaveCount(0);
  await page.screenshot({path: info.outputPath('cohort-partial-receipt-390.png'), fullPage: true, animations: 'disabled'});
  const requestsBeforeResume = structuredClone(taskWrites().map(request => request.body));
  allowReceipt = true;
  await resume.click();
  await expect(desk.getByRole('heading', {name: 'All individual assignments confirmed', exact: true})).toBeVisible();
  expect(taskWrites().map(request => request.body)).toEqual(requestsBeforeResume);
  expect(tables.unipathway_learning_tasks).toHaveLength(2);
  expect(new Set(tables.unipathway_learning_tasks.map(row => row.id)).size).toBe(2);
  expect(tables.unipathway_learning_tasks.some(row => row.plan_id === learners[2].plan)).toBe(false);
  expect(tables.unipathway_learning_plans).toEqual(originalPlans);
  for (const [index, learner] of learners.slice(0, 2).entries()) {
    const row = tables.unipathway_learning_tasks.find(task => task.plan_id === learner.plan)!;
    expect(row.diagnostic_evidence).toContain(index ? diagnosticTask : 'What is two plus two?\nGive a number.');
    expect(row.diagnostic_evidence).toContain('Learner response / demonstrated work:\n'+(index ? diagnostics[index] : '4')+'\n');
    expect(row.instruction).toContain(index ? reinforcementActivity : guidedActivity);
    expect(row.instruction).toContain(`Objective reference: ${objectiveId}`);
    expect(row.instruction).toContain(index ? 'Practice approach: Reinforcement' : 'Practice approach: Guided application');
    expect(row.created_by).toBe(user.id);
  }
  const mutationNames = fixture.requests.filter(request => request.method === 'POST' && request.pathname.includes('/rpc/')).map(request => request.name);
  expect(mutationNames.filter(name => !['add_unipathway_learning_task', 'ensure_my_account', 'get_unipathway_tuition_roster'].includes(name))).toEqual([]);
  expect(fixture.requests.filter(request => request.method !== 'GET' && request.name.includes('assessment'))).toEqual([]);
  await desk.getByRole('button', {name: 'Finish confirmed batch', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Refresh learning plans', exact: true})).toBeEnabled();
  await expect(page.getByRole('combobox', {name: 'Learning plan', exact: true})).toBeEnabled();
});

test('a changed reviewed objective stops a frozen group assignment before any task is sent', async ({context, page}) => {
  const tables = learningTables();
  const fixture = await academicRecords(context, 'lecturer', tables);
  fixture.rpc.set('get_unipathway_tuition_roster', () => ({body: learners.map(learner => ({
    module_id: moduleId, module_title: 'Mathematics — fractions and reasoning', student_id: learner.id, student_name: learner.name,
  }))}));
  fixture.rpc.set('add_unipathway_learning_task', request => {recordTask(tables, request.body!); return {body: request.body!.p_id};});
  const desk = await startPreparation(page);
  await desk.getByRole('button', {name: 'Review individual assignments', exact: true}).click();
  tables.unipathway_syllabus_objectives[0].objective_text = 'Updated objective: explain fraction equivalence using a fresh set of teacher-reviewed activities.';
  const review = desk.getByRole('region', {name: 'Review cohort assignments', exact: true});
  await review.getByRole('button', {name: 'Confirm and assign practice', exact: true}).click();
  await expect(review.getByRole('button', {name: 'Resume remaining assignments', exact: true})).toBeEnabled();
  await expect(desk.getByRole('heading', {name: 'All individual assignments confirmed', exact: true})).toHaveCount(0);
  expect(fixture.requests.filter(request => request.name === 'add_unipathway_learning_task')).toEqual([]);
  expect(tables.unipathway_learning_tasks).toEqual([]);
});

test('a source change after the first confirmed assignment leaves the remaining learner unassigned', async ({context, page}) => {
  const tables = learningTables(), originalPlans = structuredClone(tables.unipathway_learning_plans);
  const fixture = await academicRecords(context, 'lecturer', tables);
  fixture.rpc.set('get_unipathway_tuition_roster', () => ({body: learners.map(learner => ({
    module_id: moduleId, module_title: 'Mathematics — fractions and reasoning', student_id: learner.id, student_name: learner.name,
  }))}));
  fixture.rpc.set('add_unipathway_learning_task', request => {
    recordTask(tables, request.body!);
    tables.unipathway_syllabus_objectives[0].objective_text = 'Revised objective: verify fraction equivalence using a newly reviewed class diagnostic and independent follow-up.';
    return {body: request.body!.p_id};
  });
  const desk = await startPreparation(page);
  await desk.getByRole('button', {name: 'Review individual assignments', exact: true}).click();
  const review = desk.getByRole('region', {name: 'Review cohort assignments', exact: true});
  await review.getByRole('button', {name: 'Confirm and assign practice', exact: true}).click();
  await expect(review.getByRole('button', {name: 'Resume remaining assignments', exact: true})).toBeEnabled();
  await expect(review).toContainText('1 of 2 assignments confirmed');
  await expect(desk.getByRole('heading', {name: 'All individual assignments confirmed', exact: true})).toHaveCount(0);
  expect(fixture.requests.filter(request => request.name === 'add_unipathway_learning_task')).toHaveLength(1);
  expect(tables.unipathway_learning_tasks).toHaveLength(1);
  expect(tables.unipathway_learning_tasks[0].plan_id).toBe(learners[0].plan);
  expect(tables.unipathway_learning_plans).toEqual(originalPlans);
  await review.getByRole('button', {name: 'Finish confirmed assignments only', exact: true}).click();
  const partialConfirmation = review.getByRole('group', {name: 'Finish confirmed assignments only', exact: true});
  await expect(partialConfirmation).toContainText('The remaining 1 learner has no activity sent from the unresolved requests.');
  await expect(partialConfirmation).toContainText('sends nothing further');
  await partialConfirmation.getByRole('button', {name: 'Finish 1 confirmed assignment', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Refresh learning plans', exact: true})).toBeEnabled();
  await expect(page.getByRole('combobox', {name: 'Learning plan', exact: true})).toBeEnabled();
  expect(fixture.requests.filter(request => request.name === 'add_unipathway_learning_task')).toHaveLength(1);
  expect(tables.unipathway_learning_tasks).toHaveLength(1);
  expect(tables.unipathway_learning_tasks.some(row => row.plan_id === learners[1].plan)).toBe(false);
  expect(tables.unipathway_learning_tasks.some(row => row.plan_id === learners[2].plan)).toBe(false);
  expect(tables.unipathway_learning_plans).toEqual(originalPlans);
});
