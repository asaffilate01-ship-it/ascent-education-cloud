/** Original preparation resources; not an approved or externally accredited syllabus. */
export type WebExampleKind = 'html' | 'css' | 'javascript' | 'workflow';
type SessionInput = {
 title:string; objective:string; explanation:string; kind:WebExampleKind; example:string;
 observation:string; practice:readonly [string,string]; tutorReview:string;
};
export const webWeeks = [
 'Local workflow and meaningful HTML','Accessible content and forms','CSS foundations',
 'Responsive layout','JavaScript foundations','DOM interactions and validation',
 'Testing, privacy and version control','Build and review a small portfolio project'
] as const;
const lessons: SessionInput[] = [
 {
 title:'A local page and the browser',objective:'Explain the roles of HTML, CSS, JavaScript and the browser without publishing a website.',
 explanation:'A browser reads HTML into a document tree, applies CSS and runs JavaScript when it is present. A local file lets you practise without uploading anything. Save a blank file as index.html in a fictional library project folder, open it in a browser and inspect the heading.',
 kind:'html',example:`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Practice library</title></head>
<body><main><h1>Practice library</h1><p>Explore the reading room.</p></main></body></html>`,
 observation:'The browser tab says Practice library and the page has one main heading followed by a paragraph.',
 practice:['Change the title and heading independently, reload, and record where each change appears.','Create a second local page with the same document structure and explain why the language and viewport settings matter.'],
 tutorReview:'Check the learner opened the local file, not a public service. Ask them to distinguish the document title from its visible main heading and identify the main landmark.'
 },
 {
 title:'Headings and meaningful sections',objective:'Structure an information page using landmarks, ordered headings and meaningful content.',
 explanation:'Semantic elements communicate the purpose of content, not just its appearance. A main landmark contains the primary page information; a section with a heading groups a related topic. Use heading levels to describe hierarchy rather than choosing them for visual size.',
 kind:'html',example:`<header><p>Practice library</p></header>
<main>
  <h1>Reading room</h1>
  <section><h2>Opening hours</h2><p>Monday: 10–12</p></section>
  <section><h2>Borrowing</h2><p>Return items after seven days.</p></section>
</main><footer><p>Fictional exercise</p></footer>`,
 observation:'A heading outline contains Reading room and its two related subtopics. Header, main and footer form distinct landmarks.',
 practice:['Add a Study spaces section containing a heading, paragraph and short list of three fictional facilities.','Inspect the accessibility tree and repair a deliberately skipped heading level, then describe the difference.'],
 tutorReview:'Require a logical heading outline and one main landmark; visual style must not determine heading level. Ask why a generic div alone conveys less semantic information.'
 },
 {
 title:'Links, lists and local navigation',objective:'Build descriptive navigation and lists using local links that can be followed by keyboard.',
 explanation:'Anchors move the reader to another resource or document location; buttons activate an operation. Link text should describe its destination outside surrounding prose. A fragment references an element id on the same page; an unordered list organises related destinations.',
 kind:'html',example:`<nav aria-label="Library sections">
<ul><li><a href="#hours">Opening hours</a></li>
<li><a href="#borrowing">Borrowing rules</a></li></ul></nav>
<main><h1>Library guide</h1>
<section id="hours"><h2>Opening hours</h2><p>10–12</p></section>
<section id="borrowing"><h2>Borrowing rules</h2><p>Seven days.</p></section></main>`,
 observation:'Both links jump to the corresponding sections. The destinations have unique IDs and meaningful link names.',
 practice:['Add a third section and its descriptive link, then navigate to all three links using Tab and Enter.','Change one fragment to an incorrect ID, observe the broken navigation, and repair it without introducing duplicate IDs.'],
 tutorReview:'Verify every target exists once and the learner uses anchors rather than buttons for navigation. Observe focus order and require a plain-language description of the broken fragment.'
 },
 {
 title:'Images, text alternatives and captions',objective:'Choose appropriate text alternatives and captions for meaningful or decorative images.',
 explanation:'An image alternative communicates its relevant purpose when the image is unavailable or cannot be seen. A caption adds context for everyone. Describe information relevant to the task; a decorative image uses an empty alt so it does not introduce redundant speech.',
 kind:'html',example:`<figure>
  <img src="reading-room.png" alt="Two study desks beside a window">
  <figcaption>Example room arrangement for the exercise.</figcaption>
</figure>
<img src="decorative-rule.png" alt="">`,
 observation:'With locally created placeholder files, the image has a descriptive alternative, its visible caption supplies context, and the decorative image has an empty alternative.',
 practice:['Draw a fictional two-desk arrangement in a local image file and write a purpose-specific alternative of your own.','Remove the image file temporarily and check what remains understandable, then restore it and inspect the decorative alternative.'],
 tutorReview:'Check use of learner-created files, no copied or real learner imagery. Ensure alt is concise and conveys the visual purpose; decorative content must not be announced.'
 },
 {
 title:'Tables for actual data',objective:'Create a simple accessible table with a caption and column headers.',
 explanation:'Tables represent relationships between values, rather than providing page layout. A caption names the data set and header cells identify what each value means. For a straightforward table, scope attributes explicitly associate column and row headings with their values.',
 kind:'html',example:`<table>
 <caption>Example reading room capacity</caption>
 <thead><tr><th scope="col">Room</th><th scope="col">Seats</th></tr></thead>
 <tbody><tr><th scope="row">A</th><td>8</td></tr>
 <tr><th scope="row">B</th><td>12</td></tr></tbody>
</table>`,
 observation:'The table identifies rooms A and B and capacities of 8 and 12; the caption and header semantics identify each value.',
 practice:['Add Room C with six seats and calculate the fictional total separately, without using a table for layout.','Inspect the table in browser accessibility tools and explain which row and column describe the value 12.'],
 tutorReview:'Check caption, proper header elements, scope and data accuracy. The calculated total after adding six is 26; no actual room register should be used.'
 },
 {
 title:'Labelled forms without live submission',objective:'Associate labels and hints with form controls and use native validity feedback.',
 explanation:'A clear label lets users understand the expected input before typing and supplies an accessible name. Use input types where appropriate and add helpful descriptions. A browser required attribute checks presence, but never proves ownership or replaces server validation.',
 kind:'html',example:`<form>
 <label for="topic">Practice topic</label>
 <input id="topic" name="topic" required maxlength="60" aria-describedby="hint">
 <p id="hint">Use a fictional topic, not your personal details.</p>
 <button type="button" onclick="this.form.reportValidity()">Check topic</button>
</form>`,
 observation:'Checking an empty topic shows native required-field feedback. Filling a fictional topic satisfies the presence check; nothing is submitted.',
 practice:['Add a labelled select with three fictional categories and check the accessible name of each control.','Try an empty value and a valid topic, explain why browser validation is insufficient for a real application, and record both outcomes.'],
 tutorReview:'Observe label association, visible hint and validation. Explain that the button is intentionally not a submit action; no real name, email, payment or data delivery is required.'
 },
 {
 title:'Selectors, declarations and the cascade',objective:'Predict which CSS declaration wins in a small example and explain why.',
 explanation:'Selectors match elements; declarations define a property and its value. When rules compete, the browser considers cascade origin, importance, specificity and source order. Here rules have the same origin and importance, so a class selector is more specific than an element selector.',
 kind:'css',example:`/* Place in a style element or local stylesheet. */
p { color: navy; }
.notice { color: darkgreen; }
/* HTML: <p class="notice">Fictional notice</p> */`,
 observation:'A paragraph with class notice is dark green; an ordinary paragraph stays navy.',
 practice:['Create two paragraphs and apply the notice class to just one, then use computed styles to identify the winning declaration.','Add a second rule with the same class specificity later in the stylesheet, predict its effect, and confirm by inspection.'],
 tutorReview:'Ask for a specific explanation of selector specificity and order, not merely the final colour. Avoid important declarations as the default means of overriding a rule.'
 },
 {
 title:'Box sizing and spacing',objective:'Calculate a box width and prevent unintended overflow using border-box sizing.',
 explanation:'Content, padding, border and margin are different parts of the layout. Under content-box, declared width refers to content and padding/border add to it. Border-box includes padding and borders in the specified width. Margins remain outside the box.',
 kind:'css',example:`.card { box-sizing: border-box; width: 240px;
  max-width: 100%; padding: 16px; border: 2px solid;
}
/* HTML: <div class="card">Reading activity</div> */`,
 observation:'With at least 240 pixels available the outer border width is 240 pixels and content width is 204 pixels.',
 practice:['Remove border-box and calculate the new outer width before verifying it using browser developer tools.','Put the card in a 200-pixel-wide parent and explain how max-width and border-box help prevent its own overflow.'],
 tutorReview:'Expected original content width is 240 − 32 − 4 = 204; content-box with enough available space is 276 outer pixels. Check the learner measures the border box, not the margin.'
 },
 {
 title:'Readable typography and focus styles',objective:'Apply relative text sizing, readable line height and visible keyboard focus.',
 explanation:'Readable pages need clear hierarchy and adequate spacing; relative font sizing respects the user’s preferred default. A visible keyboard focus indicator explains where input will act. Keep native focus or replace it with an obvious high-contrast indicator; do not rely solely on colour for meaning.',
 kind:'css',example:`main { font: 1rem/1.6 system-ui, sans-serif; max-width: 65ch; }
h1 { font-size: 1.75rem; line-height: 1.2; }
a:focus-visible, button:focus-visible {
  outline: 3px solid #173a6a; outline-offset: 3px;
}`,
 observation:'Text wraps within a readable line length. On a light background, keyboard-focused links and buttons have a dark visible outline.',
 practice:['Apply the styles to a short fictional guide, zoom to 200 percent, and check that text remains readable without clipping.','Tab through two links and a button, compare visible focus against a light background, and document any contrast or clipping problem.'],
 tutorReview:'Check 200 percent zoom and focus visibility, not just colour codes. Actual contrast depends on adjacent colours; do not declare conformance without measurement and interaction checks.'
 },
 {
 title:'Flexible rows that wrap',objective:'Use flexbox gap and wrapping to keep variable-length actions usable on narrow screens.',
 explanation:'Flexbox arranges elements along a main axis. With wrapping enabled, items move to another row when available width is insufficient. Gap provides consistent separation without fragile margins. Long labels still need wrapping, so avoid fixed-width buttons that can clip text.',
 kind:'css',example:`.actions { display: flex; flex-wrap: wrap; gap: 0.75rem; }
.actions > button { min-height: 44px; max-width: 100%; white-space: normal; }
/* HTML: <div class="actions"><button>Read guide</button>
<button>View reading-room instructions</button></div> */`,
 observation:'On a wide screen actions can share a row; on a narrow screen they wrap without clipping the longer label.',
 practice:['Create three task buttons and inspect them at 360 and 768 CSS pixels, allowing longer translations to wrap.','Turn wrapping off to observe the overflow risk, then restore it and show why a consistent gap is more robust.'],
 tutorReview:'Verify controls remain reachable at both widths and via keyboard. The minimum height is a design target, not proof of accessibility by itself.'
 },
 {
 title:'Responsive grids for content cards',objective:'Build a card grid that adapts from one column to multiple columns without horizontal scrolling.',
 explanation:'CSS Grid defines two-dimensional tracks. An auto-fit template uses available width and collapses unused tracks; minmax establishes a sensible minimum and flexible maximum. Using min(100%, ...) prevents the chosen minimum from exceeding a narrow parent.',
 kind:'css',example:`.cards { display: grid; gap: 1rem;
 grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); }
.cards > article { min-width: 0; overflow-wrap: anywhere; border: 1px solid; padding: 1rem; }
/* Put three article elements inside a div with class="cards". */`,
 observation:'Cards form a single column when space is limited and distribute into more columns as width permits.',
 practice:['Add three cards of unequal text lengths and inspect their layout at 360, 768 and 1440 CSS pixels.','Insert an unusually long fictional identifier into a card, then explain why minimum sizing and wrapping avoid page overflow.'],
 tutorReview:'Check all three widths, keyboard order and long content. The number of columns depends on available container width, so require observation rather than a predetermined count.'
 },
 {
 title:'Mobile-first media queries',objective:'Change a layout only where additional space makes it useful, while preserving logical reading order.',
 explanation:'Start with a narrow layout that works without a media query; enhance at a point where the content has room. The viewport meta setting is important on mobile. Breakpoints should respond to content rather than assuming a particular device or brand.',
 kind:'css',example:`.workspace { display: grid; gap: 1rem; grid-template-columns: 1fr; }
@media (min-width: 48rem) {
 .workspace { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
}
/* Inside workspace, add main content first, then an aside. */`,
 observation:'Below 48rem the layout stacks. At or above 48rem it has two tracks while document order remains unchanged.',
 practice:['Build a guide with a related-note aside, verify stacked and two-column layouts, and check keyboard reading order.','At 200 percent zoom test the layout again and document whether any text or interactive element becomes inaccessible.'],
 tutorReview:'Confirm logical DOM order and no fixed-width overflow. Learner should distinguish viewport width from physical device width and explain that zoom can change the effective layout.'
 },
 {
 title:'Values, variables and explicit conversion',objective:'Use const and let appropriately and convert a numeric string before arithmetic.',
 explanation:'JavaScript values have types. Text concatenation differs from addition; a form input usually supplies text even when it contains digits. Convert explicitly and check for finite numbers before using them. A const binding cannot be reassigned, although an object it refers to can still change.',
 kind:'javascript',example:`const seatsText = "12";
const seats = Number(seatsText);
const reserved = 5;
console.log(seats - reserved);
console.log(Number.isFinite(Number("not a number")));`,
 observation:'7\nfalse',
 practice:['Calculate available places from fictional values represented as strings and numbers, then compare the result with string concatenation.','Check the result of converting an invalid string and an empty string; explain why empty input needs a separate presence check.'],
 tutorReview:'Expect seven and false; Number of empty text is zero, which is why presence checking is necessary. Distinguish const binding from object immutability.'
 },
 {
 title:'Conditions and boundary cases',objective:'Write conditional rules with explicit treatment of equality and invalid input.',
 explanation:'A condition chooses a branch according to a boolean result. Boundary values often expose errors such as treating the last available place as unavailable. Validate the data before comparing it, and make the rule precise so the code matches a clear requirement.',
 kind:'javascript',example:`function roomState(capacity, reserved) {
 if (!Number.isInteger(capacity) || !Number.isInteger(reserved) ||
     capacity < 0 || reserved < 0 || reserved > capacity) return "Invalid";
 return capacity === reserved ? "Full" : "Places available";
}
console.log(roomState(10, 9));
console.log(roomState(10, 10));
console.log(roomState(10, 11));`,
 observation:'Places available\nFull\nInvalid',
 practice:['Test a zero-capacity room and an invalid negative reservation, recording actual and expected results.','Add a rule for remaining places without changing the invalid-input condition; explain how you would test the equality boundary.'],
 tutorReview:'Check 10/9, 10/10, 10/11 plus zero and negative cases. The sample is fictional client logic, not production booking or actual capacity enforcement.'
 },
 {
 title:'Arrays, functions and derived information',objective:'Use filter and reduce to derive data without changing the original array.',
 explanation:'An array stores ordered values. A filter produces a new array of items satisfying a condition; reduce accumulates a result. Keep calculation separate from display so a small function can be tested independently. Never infer an actual student entitlement from a client-only derived count.',
 kind:'javascript',example:`const rooms = [{name:"A", seats:8}, {name:"B", seats:12}, {name:"C", seats:6}];
const larger = rooms.filter(room => room.seats >= 8);
console.log(larger.map(room => room.name).join(", "));
console.log(rooms.reduce((sum, room) => sum + room.seats, 0));
console.log(rooms.length);`,
 observation:'A, B\n26\n3',
 practice:['Select fictional rooms with at least ten seats and compute their total, leaving the original array unchanged.','Test filtering an empty array and explain why reduce starts with zero for a sum.'],
 tutorReview:'Expected ten-seat subset is room B with total 12. For an empty array the initialized reduction is zero; original length stays three.'
 },
 {
 title:'DOM selection and safe text',objective:'Update visible text through a DOM reference without interpreting user text as HTML.',
 explanation:'The document object model represents the page as nodes. Update a textContent property when rendering arbitrary text instead of treating it as markup. The example uses a known element ID and fixed local data. In a larger script, handle a missing reference before using it.',
 kind:'html',example:`<p id="message">Waiting</p>
<button type="button" id="show">Show sample</button>
<script>
const msg = document.getElementById("message");
document.getElementById("show").addEventListener("click", () => {
  msg.textContent = "<example> is plain text";
});
</script>`,
 observation:'Activating Show sample displays the literal text <example> is plain text, rather than creating an example element.',
 practice:['Change the example string to include angle brackets and verify that the output remains literal text.','Add a second known element showing a fictional status, and explain why arbitrary text must not be assigned to innerHTML.'],
 tutorReview:'Check keyboard activation works as well as pointer activation; inspect that no example element is created. Explain safe output encoding and avoid introducing an HTML injection demonstration on a real site.'
 },
 {
 title:'Events and accessible status messages',objective:'Use a button event and a polite live region to communicate a meaningful change.',
 explanation:'DOM events connect a user action to application logic. A native button supports keyboard activation by default. A status region allows assistive technology to announce updated text, avoiding the need to move focus after every small change. Keep feedback factual and local.',
 kind:'html',example:`<button type="button" id="check">Check draft</button>
<p id="status" role="status">Not checked</p>
<script>
document.getElementById("check").addEventListener("click", () => {
 document.getElementById("status").textContent = "Local draft checked";
});
</script>`,
 observation:'The status changes to Local draft checked when the button is activated; focus can remain on the button.',
 practice:['Add a reset button that restores the initial state and verify both controls with Tab and Enter.','Modify the example to show a truthful failure status for a simulated missing item and describe why a visual-only colour change is insufficient.'],
 tutorReview:'Check keyboard activation, visible status and focus retention. A live region does not prove a particular screen reader announcement; verify with actual assistive technology where available.'
 },
 {
 title:'Local form validation and recovery',objective:'Validate a fictional text field, explain errors and retain input for correction.',
 explanation:'Native validation helps with required fields, but custom domain rules also need explicit handling. Reject whitespace-only values, provide a useful correction message and do not discard entered input on failure. The example prevents navigation and never sends learner data to a service.',
 kind:'html',example:`<form id="draft">
 <label for="name">Fictional activity title</label>
 <input id="name" required maxlength="30">
 <button>Check</button><p id="feedback" role="status"></p>
</form>
<script>
document.getElementById("draft").addEventListener("submit", event => {
 event.preventDefault();
 const title = document.getElementById("name").value.trim();
 document.getElementById("feedback").textContent =
  title ? "Title ready for local review" : "Enter a non-empty title";
});
</script>`,
 observation:'A whitespace-only title receives a correction message; an ordinary fictional title gets local-review feedback. There is no network submission.',
 practice:['Try empty, whitespace-only and valid inputs; record which check catches each and verify entered text is retained.','Add a concise help message for the length limit and explain what would need server-side validation in a real service.'],
 tutorReview:'Test native required validation with empty input and custom trimmed validation with spaces. Confirm no network call, no real data and no misleading claim of an accepted server save.'
 },
 {
 title:'Exact checks and boundary-driven testing',objective:'Describe expected behavior before testing and detect an incorrect result with a small assertion.',
 explanation:'A useful regression test states a requirement and confirms a known result. Include ordinary, boundary and invalid cases. A failed assertion must fail the test instead of being hidden by a successful message. Test small pure functions before adding user-interface interactions.',
 kind:'javascript',example:`const remaining = (total, used) =>
 Number.isInteger(total) && Number.isInteger(used) && total >= used && used >= 0
 ? total - used : null;
const cases = [[10,4,6],[10,10,0],[10,11,null]];
for (const [total, used, expected] of cases) {
 if (remaining(total,used) !== expected) throw Error("Mismatch");
}
console.log("3 checks passed");`,
 observation:'3 checks passed',
 practice:['Add a negative-input case and a fractional-input case, documenting why both should return null.','Temporarily change the expected ordinary-case value, observe the test failure, then restore the correct value and rerun.'],
 tutorReview:'Verify new cases reject non-integers and negative used values. An intentionally wrong expectation must cause a failure; review the exact fix rather than bypassing the assertion.'
 },
 {
 title:'Privacy-aware static prototypes',objective:'Identify what a static prototype can and cannot prove about authentication and storage.',
 explanation:'A local prototype can test navigation, layout and client validation. It does not authenticate users, enforce access control or guarantee durable storage. Use invented values, avoid secrets or account identifiers, and never present a local success state as production confirmation.',
 kind:'workflow',example:`Review record
Input: fictional Room A / 8 seats
Action: change a local label
Expected: label changes in this browser
Server receipt: none
Privacy review: no personal data or network requests`,
 observation:'The evidence describes a local UI change only, without suggesting that a server stored or authorised it.',
 practice:['Write your own five-line review record for a fictional search filter and identify what could not be verified locally.','List the additional server authorization, validation, retention and negative-access tests a real learner-record system would require.'],
 tutorReview:'Reject real learner details, API keys and claims about live permissions. Require the distinction between prototype behavior and independently verified backend acceptance.'
 },
 {
 title:'Version control and reviewable changes',objective:'Use a local Git repository to inspect a diff, commit an intentional change and review history.',
 explanation:'Version control records snapshots of a project and helps explain how it changed. Stage specific files, review the staged diff and use a descriptive message. Work locally in the fictional project folder; never initialise or modify a shared production repository for this exercise.',
 kind:'workflow',example:`# In a new fictional local exercise folder containing index.html:
git init
git status --short
git add index.html
git diff --cached --stat
git commit -m "Add fictional reading-room page"
git log -1 --oneline`,
 observation:'If a local Git identity is configured, the commit records only the staged file and the last log entry includes the given message.',
 practice:['Change a heading after your first local commit, inspect git diff, stage only the intended file and record a second clear message.','Add an invented draft notes file, explain why it should remain unstaged if out of scope, and inspect the status before committing.'],
 tutorReview:'Ensure the exercise uses a new local directory and no remote push, credentials or shared history. Git may request a local identity; use a fictional training identity if needed.'
 },
 {
 title:'Capstone planning and task flow',objective:'Design a small fictional study-room guide around clear user tasks and testable acceptance criteria.',
 explanation:'Start with the user journey rather than selecting a library or framework. Define the smallest useful set of tasks, the information each requires and what success looks like. A simple text wireframe makes navigation and responsive priorities reviewable before styling begins.',
 kind:'workflow',example:`Fictional Study Room Guide
Task 1: find available room information
Task 2: compare seat counts
Task 3: check a proposed activity title locally
Mobile order: heading → room list → local activity form
Acceptance: keyboard, narrow viewport, truthful local feedback`,
 observation:'Each task has a distinct destination, a sensible narrow-screen order, and an observable acceptance condition.',
 practice:['Draw a low-fidelity wireframe for narrow and wide views and mark the primary task and its controls.','Write five testable acceptance criteria, including a failed validation case and a statement about fictional data only.'],
 tutorReview:'Require task-first scope, explicit status and test criteria for keyboard, long content and responsive layout; reject invented availability or claims of live booking.'
 },
 {
 title:'Capstone implementation and integration',objective:'Integrate semantic content, responsive cards and a local interaction into a coherent prototype.',
 explanation:'Combine the pieces already reviewed, rather than starting with a large framework. Keep structure, styles and behavior understandable. The example uses local static room examples and a button that toggles a detail. Extend the design with your own content while maintaining its accessible state.',
 kind:'html',example:`<main><h1>Fictional study rooms</h1>
<section class="cards" aria-label="Example rooms">
 <article><h2>Room A</h2><p>8 seats</p></article>
 <article><h2>Room B</h2><p>12 seats</p></article></section>
<button id="toggle" aria-expanded="false" aria-controls="detail">Show guidance</button>
<p id="detail" hidden>Example records only.</p></main>
<style>.cards{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr))}</style>
<script>
const toggle=document.getElementById("toggle"), detail=document.getElementById("detail");
toggle.addEventListener("click",()=>{
 detail.hidden=!detail.hidden;
 toggle.setAttribute("aria-expanded",String(!detail.hidden));
 toggle.textContent=detail.hidden?"Show guidance":"Hide guidance";
});
</script>`,
 observation:'The cards adapt to available space. The disclosure toggles visibility, text and expanded state consistently.',
 practice:['Integrate the fictional title-check form from week six and retain all input after an invalid attempt.','Test the room cards and disclosure at 360, 768 and 1440 CSS pixels, record keyboard order and repair any overflow.'],
 tutorReview:'Check expanded state matches visibility, controls reference a unique ID, and the form never submits remotely. The fictional seat counts are not reservations or actual availability.'
 },
 {
 title:'Capstone accessibility and evidence review',objective:'Produce a concise reproducible acceptance report, identifying limitations and next steps.',
 explanation:'Review the completed prototype against the original criteria at different widths and with keyboard-only navigation. Record expected and observed behavior, failures and exact fixes. A passing visual smoke test is not a certification of accessibility, security or production readiness.',
 kind:'workflow',example:`Device width | Task | Expected | Observed | Result
360px | Open guidance | visible + expanded | record locally | pending
768px | Invalid title | correction retained | record locally | pending
1440px | Navigate by keyboard | visible focus | record locally | pending
Limitations: no backend, no real learner data, no deployment`,
 observation:'The report separates test cases from actual observations and initially leaves results pending until the learner performs the tests.',
 practice:['Complete the evidence report using your own prototype including 200 percent zoom and a long text label, then fix and retest one failure.','Present a two-minute walkthrough explaining one design decision, one verified outcome, and one unresolved requirement before any real deployment.'],
 tutorReview:'Check observed results are real, failures are not altered to passes, and fixes have repeatable evidence. Ask for the distinction between internal formative feedback and a formal qualification or production sign-off.'
 }
];
export type WebSession = SessionInput & {id:string; week:number; session:number; proposedMinutes:60};
export const webSessions: WebSession[] = lessons.map((lesson,i)=>{
 const week=Math.floor(i/3)+1, session=i%3+1;
 return {...lesson,week,session,id:`UP-WEB-FND-W${String(week).padStart(2,'0')}-S${session}`,proposedMinutes:60};
});
