// Node tests for the CareBridge demo layer + built index.html checks.
// Run: node white-label/tests/demo.test.mjs
import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8') + fs.readFileSync(path.join(root, 'app.css'), 'utf8');
const layerSrc = fs.readFileSync(path.join(root, 'demo-layer.js'), 'utf8');

// --- static checks: neutral branding, no real backend ---
for (const bad of ['Wings for Hope', 'wingsforhope', 'AppCreator', 'captintito', 'wfh-wounds',
                   'gstatic.com/firebasejs', 'firestore.googleapis', 'identitytoolkit', '@gmail.com']) {
  assert.ok(!html.toLowerCase().includes(bad.toLowerCase()), `index.html must not contain ${bad}`);
  assert.ok(!layerSrc.toLowerCase().includes(bad.toLowerCase()), `demo-layer.js must not contain ${bad}`);
}
assert.ok(html.includes('CareBridge — UI/UX Mockup'), 'title/branding');
assert.ok(html.includes('UI/UX MOCKUP — fake data'), 'mockup badge');
assert.ok(html.includes('demo@carebridge.example') && html.includes('demo1234'), 'demo login shown');
assert.ok(html.includes('id="demoSignIn"'), 'one-click demo sign-in');
assert.ok(html.includes('id="resetDemoDataLogin"') && html.includes('id="resetDemoData"'), 'reset buttons');

// --- syntax check of every inline script ---
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
assert.ok(scripts.length >= 2, 'inline scripts present');
for (const src of scripts) new vm.Script(src); // throws on syntax error
new vm.Script(layerSrc);

// --- runtime: localStorage shim + load layer ---
const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
};
vm.runInThisContext(layerSrc);
const { firebase, carebridgeDemo } = globalThis;
const db = firebase.firestore();
const auth = firebase.auth();

// seed counts
assert.equal((await db.collection('patients').get()).size, 8, '8 fake patients');
assert.equal((await db.collection('doctors').get()).size, 3, '3 fake doctors');
assert.equal((await db.collection('centers').get()).size, 2, '2 fake centers');
assert.equal((await db.collection('suppliers').get()).size, 4, '4 fake suppliers');
assert.equal((await db.collection('drivers').get()).size, 4, '4 fake drivers');
assert.deepEqual((await db.collection('suppliers').get()).docs.map(d=>d.data().services).sort(), ['Equipment','Medical supplies','Pharmacy','Prosthetics'], 'exact supplier categories seeded');
assert.deepEqual((await db.collection('drivers').get()).docs.map(d=>d.data().services).sort(), ['Ambulance','SUV','Sedan','Van'], 'exact driver vehicles seeded');
assert.ok(html.includes("const SUPPLIER_CATEGORIES=['Medical supplies','Prosthetics','Equipment','Pharmacy']"), 'supplier category dropdown exact');
assert.ok(html.includes("const DRIVER_VEHICLES=['Sedan','SUV','Van','Ambulance']"), 'driver vehicle dropdown exact');
assert.ok(html.includes('supplierCategoryFilter') && html.includes('driverVehicleFilter'), 'supplier/driver filters present');
assert.ok(html.includes('مستلزمات طبية') && html.includes('أطراف صناعية') && html.includes('صيدلية') && html.includes('سيارة إسعاف'), 'Arabic dropdown labels');
assert.ok(!layerSrc.includes("services: 'Dressings'") && !layerSrc.includes("services: 'Minibus'"), 'legacy seed values removed');
assert.ok(html.includes('Partner Directory') && html.includes('دليل الشركاء'), 'partner directory EN + AR');
assert.ok(html.includes('Suppliers') && html.includes('Drivers') && html.includes('الموردون') && html.includes('السائقون'), 'suppliers/drivers sections');
assert.ok(!html.includes('<span>Medical Directory</span>'), 'nav renamed');
const p1 = await db.collection('patients').doc('26001').get();
assert.ok(p1.exists && p1.data().patientName.includes('(demo)'));
assert.ok(p1.data().createdAt.toDate() instanceof Date, 'timestamps revive toDate()');
// case manager seed: assigned from team members, others Unassigned (empty)
assert.equal(p1.data().caseManagerId, 'demo-nurse', 'case manager id seeded');
assert.equal(p1.data().caseManagerName, 'Sara Nasser (demo)', 'case manager name seeded');
assert.equal(p1.data().caseManagerRole, 'manager', 'case manager role seeded');
const p3 = await db.collection('patients').doc('26003').get();
assert.equal(p3.data().caseManagerId, '', 'unassigned patient has empty case manager');
assert.ok(html.includes('Case manager') && html.includes('مدير الحالة'), 'case manager label EN + AR mockup');
assert.ok(html.includes('patientCaseManagerFilter'), 'case manager filter present');
const tasks = await db.collection('patients').doc('26001').collection('tasks').get();
assert.equal(tasks.size, 4, 'seed tasks incl. partner + volunteer task');
assert.ok(tasks.docs[0].data().dueAt.toDate() instanceof Date, 'task dueAt toDate()');
for (const sub of ['services', 'costs', 'timeline', 'interactions', 'protonLinks']) {
  assert.ok((await db.collection('patients').doc('26001').collection(sub).get()).size >= 1, `seed ${sub}`);
}

// auth: wrong password rejected, demo login works, sign out
await assert.rejects(() => auth.signInWithEmailAndPassword('demo@carebridge.example', 'wrong'));
const cred = await carebridgeDemo.signIn();
assert.equal(cred.user.email, 'demo@carebridge.example');
assert.equal(cred.user.emailVerified, true);
assert.deepEqual((await cred.user.getIdTokenResult()).claims, {});

// patient add / edit / delete (same calls the UI makes)
const ref = db.collection('patients').doc('26999');
await ref.set({ patientName: 'Test Patient (demo)', patientCode: '26999', status: 'New',
                createdAt: firebase.firestore.FieldValue.serverTimestamp() });
assert.equal((await db.collection('patients').get()).size, 9, 'patient added');
await ref.update({ status: 'In Treatment' });
assert.equal((await ref.get()).data().status, 'In Treatment', 'patient edited');
assert.ok((await ref.get()).data().createdAt.toDate() instanceof Date, 'serverTimestamp resolved');
await ref.delete();
assert.equal((await db.collection('patients').get()).size, 8, 'patient deleted');
await assert.rejects(() => ref.update({ status: 'x' }), /No document/, 'update missing doc rejects');

// task add via batch + audit-style write, where/orderBy/limit/startAfter
const tref = db.collection('patients').doc('26002').collection('tasks').doc();
const batch = db.batch();
batch.set(tref, { title: 'Demo task', status: 'In Progress', assignedToUid: 'demo-coord',
                  dueAt: firebase.firestore.Timestamp.fromDate(new Date()), createdAt: firebase.firestore.FieldValue.serverTimestamp() });
batch.set(db.collection('recordLogs').doc(), { recordType: 'task', action: 'CREATE', createdAt: firebase.firestore.FieldValue.serverTimestamp() });
await batch.commit();
const mine = await db.collection('patients').doc('26002').collection('tasks')
  .where('assignedToUid', '==', 'demo-coord')
  .orderBy(firebase.firestore.FieldPath.documentId()).limit(10).get();
assert.ok(mine.size >= 1 && mine.docs.some(d => d.id === tref.id), 'where/orderBy/limit query');
const page1 = await db.collection('patients').orderBy(firebase.firestore.FieldPath.documentId()).limit(3).get();
const page2 = await db.collection('patients').orderBy(firebase.firestore.FieldPath.documentId()).limit(3).startAfter(page1.docs[2]).get();
assert.equal(page1.docs[0].id, '26001'); assert.equal(page2.docs[0].id, '26004', 'pagination startAfter');

// transaction (patient-code allocation path)
await db.runTransaction(async tx => {
  const snap = await tx.get(db.collection('patients').doc('26001'));
  assert.ok(snap.exists);
});

// persistence across "reload": data is in localStorage
assert.ok(store.get('carebridgeDemoDBv1').includes('Demo task'), 'persisted to localStorage');

// reset restores seed and drops local changes
carebridgeDemo.reset();
assert.equal((await db.collection('patients').get()).size, 8, 'reset patients');
const afterReset = await db.collection('patients').doc('26002').collection('tasks').get();
assert.ok(!afterReset.docs.some(d => d.data().title === 'Demo task'), 'reset drops added task');

// --- performance paths: proton counts on patient doc, weekly collectionGroup ---
{
  const p26001 = (await db.collection('patients').doc('26001').get()).data();
  assert.equal(p26001.protonLinkCount, 1, 'seed protonLinkCount 26001');
  assert.equal(p26001.hasProtonLink, true, 'seed hasProtonLink 26001');
  const p26002 = (await db.collection('patients').doc('26002').get()).data();
  assert.equal(p26002.protonLinkCount, 0, 'seed protonLinkCount 26002');
  assert.equal(p26002.hasProtonLink, false, 'seed hasProtonLink 26002');

  // increment via batch (add-link path) and direct update (remove/heal path)
  const b = db.batch();
  b.set(db.collection('patients').doc('26002').collection('protonLinks').doc('link-x'),
        { label: 'Files', url: 'https://example.com/x', createdAt: firebase.firestore.FieldValue.serverTimestamp(), createdBy: 'demo-admin' });
  b.update(db.collection('patients').doc('26002'),
           { protonLinkCount: firebase.firestore.FieldValue.increment(1), hasProtonLink: true });
  await b.commit();
  assert.equal((await db.collection('patients').doc('26002').get()).data().protonLinkCount, 1, 'increment count');
  await db.collection('patients').doc('26002').update({ protonLinkCount: 0, hasProtonLink: false });
  await db.collection('patients').doc('26002').collection('protonLinks').doc('link-x').delete();

  // weekly summary queries: only this week's completed tasks / costs, via collectionGroup
  const now = new Date(); const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start); end.setDate(end.getDate() + 7);
  const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const byCompleted = await db.collectionGroup('tasks')
    .where('status', '==', 'Completed').where('completedAt', '>=', key(start)).where('completedAt', '<', key(end)).get();
  const byUpdated = await db.collectionGroup('tasks')
    .where('status', '==', 'Completed').where('updatedAt', '>=', start).where('updatedAt', '<', end).get();
  const weekCosts = await db.collectionGroup('costs')
    .where('date', '>=', key(start)).where('date', '<', key(end)).get();
  for (const snap of [byCompleted, byUpdated, weekCosts]) {
    for (const d of snap.docs) {
      assert.ok(d.ref.parent.parent.id.startsWith('2600'), 'collectionGroup ref parent patient id');
    }
  }
  // seed completed task (updatedAt yesterday, no completedAt) is found by the
  // updatedAt query iff yesterday is in this week; never by completedAt query.
  assert.ok(!byCompleted.docs.some(d => d.id === 'task-8'), 'no completedAt -> not in completedAt query');
  const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1);
  assert.equal(byUpdated.docs.some(d => d.id === 'task-8'), yesterday >= start && yesterday < end,
               'updatedAt fallback query matches week membership');
  // old full-scan code must be gone from both apps' shared logic
  assert.ok(!html.includes("pat._protonLinkCount=links.size"), 'no per-patient proton count scan');
  assert.ok(html.includes("db.collectionGroup('tasks')") && html.includes("db.collectionGroup('costs')"),
            'weekly uses collectionGroup');
}


// partner workflow seed + UI contract (mockup only)
{
  const partnerTasks = (await db.collectionGroup('tasks').get()).docs.map(d => d.data()).filter(t => t.assignmentType === 'partner');
  assert.equal(partnerTasks.length, 7, '7 seeded partner tasks');
  assert.deepEqual([...new Set(partnerTasks.map(t => t.status))].sort(),
    ['Assigned','Completed','Confirmed','Done','In Progress','Pending review','Returned'].sort(), 'full partner lifecycle seeded');
  const driverTask = partnerTasks.find(t => t.partnerType === 'drivers' && t.status === 'Assigned');
  assert.ok(driverTask.transportFrom && driverTask.transportTo, 'driver from/to seeded');
  assert.ok(Array.isArray(driverTask.workflowHistory) && driverTask.workflowHistory[0].status === 'Assigned', 'workflow history seeded');
  const partnerCosts = (await db.collectionGroup('costs').get()).docs.map(d => d.data()).filter(c => c.partnerId);
  assert.equal(partnerCosts.length, 3, '3 linked partner costs');
  assert.ok(partnerCosts.every(c => c.approvalStatus === 'pending' && c.taskId), 'partner costs pending approval + task linked');
  assert.ok(partnerTasks.every(t => ['Transport','Medical appointment','Surgery','Wound care','Medication','Supplies','Prosthetics','Documents','Payment','Other'].includes(t.serviceType)), 'exact request types seeded');
  for (const needle of ['REQUEST_TYPES','REQUEST_PARTNER_SUGGESTION','assigneeLinkHtml','data-assignee-partner-kind','caseManagerDisplay','Assign to','Partner type','Transport from','Transport to','partnerNotificationsHtml',
                        'taskPartnerFilter','taskAssignmentFilter','taskOverdueOnly','partnerDetailHtml',
                        'Assigned','Confirmed','Pending review','Returned','موعد طبي','مستلزمات','دليل الشركاء','تنبيهات سير عمل الشركاء']) {
    assert.ok(html.includes(needle), `partner workflow includes ${needle}`);
  }
  assert.ok(!html.includes("false,doctors") && !html.includes("false,centers"), "request form clean");
  for (const needle of ['partnerNameLinkHtml','فتح سجل الشريك',
                        "partnerNameLinkHtml('doctors',x.doctorId,x.doctorName)",
                        "partnerNameLinkHtml('centers',x.centerId,x.centerName)"]) {
    assert.ok(html.includes(needle), `medical service partner link includes ${needle}`);
  }
  assert.equal((html.match(/partnerNameLinkHtml\('doctors',x\.doctorId,x\.doctorName\)/g)||[]).length, 2, 'doctor linked in overview + services');
  assert.equal((html.match(/partnerNameLinkHtml\('centers',x\.centerId,x\.centerName\)/g)||[]).length, 2, 'center linked in overview + services');
  assert.ok(!html.includes('Notes / Drive status'), 'medical service detail clutter removed');
  for (const needle of ['teamNameLinkHtml','caseManagerLinkHtml','data-team-member-row','فتح عضو الفريق',
                        "partnerNameLinkHtml(kind,x.id,x.name)","partnerNameLinkHtml('doctors',x.id,x.name)",
                        "partnerNameLinkHtml('centers',x.id,x.name)"]) {
    assert.ok(html.includes(needle), `name-link audit includes ${needle}`);
  }
  assert.equal((html.match(/caseManagerLinkHtml\(p\)/g)||[]).length, 4, 'case manager linked directory/card/header/overview');
  assert.ok(!html.includes('>View record</button>'), 'directory View record clutter removed, name is the link');
  assert.ok(!html.includes('directory-card-meta'), 'directory card detail clutter removed');
  // compact lifecycle: one current pill + dots + Step x/6, Returned red, no pill chain
  for (const needle of ['lifecycle-dots','lifecycle-dot','lifecycle-step','Step ${step}/6','recordStatusPillHtml(status)','data-partner-record-tab','Activity history','سجل النشاط','data-settings-tab']) {
    assert.ok(html.includes(needle), `compact lifecycle/activity tab includes ${needle}`);
  }
  assert.ok(!html.includes('<summary>Workflow history</summary>'), 'Workflow history renamed');
  assert.ok(!html.includes("['activity','Activity log']"), 'patient activity tab renamed');
  assert.ok(!html.includes('<h2>Application activity</h2>'), 'settings activity renamed');
  assert.ok(!html.includes('pill ${i<=idx'), 'all-status pill chain removed');
  assert.ok(html.includes("returned:'red'"), 'Returned uses red tone');
}


// P0/P1/P2 Antigravity round-2 fixes (mockup only)
{
  for (const needle of ['partnerAllowedTransitions','reviewReasonPrompt','reviewCostApproval','wheelchairPillHtml',
                        'costCenterApproval','partner-notification-chip','data-partner-notification-kind',
                        'teamMemberOpenSettings','assignmentTouched','A new partner task must start as Assigned',
                        "done:'blue'","assigned:'gray'",'yn-yes','yn-no','rejectionReason','returnReason',
                        'العودة إلى دليل الشركاء','لم تتم إضافة موردين بعد.','لم تتم إضافة سائقين بعد.',
                        'سبب الإرجاع','سبب الرفض','كل حالات الاعتماد']) {
    assert.ok(html.includes(needle), `round2 fix includes ${needle}`);
  }
  assert.ok(!html.includes("done:'teal'"), 'Done distinct from In Progress teal');
  assert.ok(!html.includes('#22c55e') && !html.includes('#ef4444'), 'wheelchair inline colors removed');
  assert.ok(html.includes("status==='Cancelled'||idx<0"), 'Cancelled hides Step 0/6');
  assert.ok(html.includes('values.partnerId') && html.includes("costData.approvalStatus==='pending'?'pending_approval'"), 'cost edit syncs pending approval');
  assert.ok(html.includes('await reviewCostApproval(b.dataset.pid,cost,approve,reason)'), 'atomic cost review used');
  assert.equal((html.match(/reviewCostApproval\(b\.dataset\.pid/g)||[]).length, 2, 'costs + partner use atomic review');
  assert.ok(html.includes('...(state.suppliers||[])') && html.includes('...(state.drivers||[])'), 'duplicate phone includes suppliers/drivers');
  assert.ok(html.includes("appendRecordAudit(batch,{recordType:{doctors:'doctor'"), 'directory saves audit-logged');
  assert.ok(html.indexOf('id="dirSearch"') < html.indexOf('aria-label="Doctors">${partnerBadgeHtml'), 'dirSearch in page header');
  assert.equal((html.match(/partnerBadgeHtml\(/g)||[]).length, 4, 'partner badges only in 4 section headers');
  assert.ok(!html.includes("partnerBadgeHtml('doctors')} Doctors") && !html.includes("partnerBadgeHtml('centers')} Medical centers"), 'no section title beside badge');
  assert.ok(html.includes('min-width:172px') && html.includes('font-size:16px'), 'partner badge bigger');
  assert.equal((html.match(/partner-badge-doctors\{background:#ffffff/g)||[]).length, 2, 'doctor badge white both themes');
  assert.ok(!html.includes('partnerNotificationsHtml(data.tasks)'), 'partner detail notifications de-duplicated');
  // demo batch atomicity: failing update applies nothing
  const atomicRef = db.collection('patients').doc('26001');
  const beforeStatus = (await atomicRef.get()).data().status;
  const badBatch = db.batch();
  badBatch.update(atomicRef, { status: 'SHOULD_NOT_APPLY' });
  badBatch.update(db.collection('patients').doc('missing-atomic'), { status: 'x' });
  await assert.rejects(() => badBatch.commit(), /No document to update/, 'batch rejects missing update');
  assert.equal((await atomicRef.get()).data().status, beforeStatus, 'batch atomic: first op not applied');
}

await auth.signOut();
assert.equal(auth.currentUser, null);
console.log('ALL DEMO TESTS PASSED');

// --- Costs center (EGP + USD) static + data checks ---
{
  for (const needle of ['data-page="costs"', 'renderCostsCenter', 'costsCenterStyles',
                        'Total this month', 'Total all time', 'Patients with costs',
                        'Missing evidence', 'costCenterMonth', 'costCenterPatient',
                        'costCenterEvidence', 'costCenterCurrency', 'exportCostsCenterCsv',
                        'Added by', "db.collectionGroup('costs')"]) {
    assert.ok(html.includes(needle), `costs center includes ${needle}`);
  }
  const allCosts = await db.collectionGroup('costs').get();
  assert.ok(allCosts.size >= 5, 'collectionGroup costs seed');
  const currencies = new Set(allCosts.docs.map(d => d.data().currency || 'EGP'));
  assert.ok(currencies.has('EGP') && currencies.has('USD'), 'seed has EGP and USD costs');
  for (const d of allCosts.docs) {
    assert.ok(d.ref.parent.parent.id.startsWith('2600'), 'cost patient id from ref');
  }
}
console.log('COSTS CENTER TESTS PASSED');

// top improvements mockup
for(const x of ['Today dashboard','Case manager workload','WhatsApp message','impSuggestedPartner','recurrence','Cost insights','Pending supplier approvals','data-duplicate-task','Print / share summary','لوحة اليوم','عبء مديري الحالات']) assert.ok(html.includes(x), 'improvement '+x);
assert.ok(!/rating: \d/.test(layerSrc), 'partner ratings not seeded'); assert.ok(!html.includes('impRatingHtml') && !html.includes('No rating'), 'rating removed, last used kept'); assert.ok(html.includes('Last used'), 'last used kept');

// Antigravity round-3 P1/P2 recommendations (mockup only)
for (const needle of ['impDueTask','impEnsureTodayTasks','impAllTasks','taskTodayOnly','taskServiceTypeFilter',
                      'Pending supplier approvals','موافقات الموردين المعلقة','workload-details',
                      'patientDirectoryPanel','patient-directory-highlight','impCopyText',
                      "state.costCenterApproval='pending';nav('costs')",'All tasks','Loaded tasks',
                      'carebridgeWeeklySummaryShown','<th>Name</th><th>Amount</th>',
                      "name==='recurrenceCount'?'min=\"2\" max=\"24\"",
                      'Choose a follow-up date before repeating this task.',
                      'Math.min(24,Math.floor(Number(o.recurrenceCount)||4))']) {
  assert.ok(html.includes(needle), `round3 recommendation includes ${needle}`);
}
assert.ok(!html.includes('Unpaid supplier balance'), 'misleading unpaid label renamed');
assert.ok(!html.includes('dueStripTasks'), 'duplicate due strip removed');
assert.ok(!html.includes("state.taskSearch=a==='transport'?'Transport':''"), 'transport uses exact filters, not search');
assert.ok(!html.includes("nav('costs');state.costCenterApproval='pending';setTimeout"), 'approval state set before nav, no double render');
assert.ok(html.includes("impDueTask(t)&&normalizeRequestType(t.serviceType)==='Transport'"), 'transports today exact type + due semantics');
assert.ok(html.includes("impDueTask(t)&&impDayKey(t.dueAt)===today"), 'due today excludes Done/Pending review');
assert.ok(html.includes("db.collectionGroup('tasks').get()"), 'today counts query all tasks at scale');
assert.ok(html.includes("phase6WeeklyHidden(){try{return localStorage.getItem('carebridgeWeeklySummaryShown')!=='1'}"), 'weekly summary collapsed by default');
assert.ok(html.includes('<details class="workload-details">'), 'workload collapsible');
assert.ok(html.includes("area.dir=ar?'rtl':'ltr'") && html.includes("title=ar?'ملخص المريض':'Patient summary'"), 'Arabic print heading + direction');
assert.ok(html.includes("document.execCommand('copy')"), 'clipboard fallback present');
console.log('ROUND3 RECOMMENDATION TESTS PASSED');

// Antigravity Option A row actions (mockup only)
for (const needle of ['row-actions-grid','patient-name-link','costs-center-status','reject-soft',
                      "cols:[8,12,15,9,8,7,10,10,21]",
                      "'Date','Patient','Purpose','Amount','Currency','Evidence','Status','Added by','Actions'",
                      'background:#15786f!important','background:#177c70!important',
                      'data-partner-open-patient','directory-actions row-actions-grid',
                      'state.costCenterCache=null;closeModal()',
                      "if(recordType==='cost')state.costCenterCache=null"]) {
  assert.ok(html.includes(needle), `option A includes ${needle}`);
}
assert.ok(!html.includes('>Open patient</button>'), 'no Open patient button anywhere');
assert.ok(!html.includes("approval!=='approved'?recordStatusPillHtml(approval==='pending'?'Pending approval':'Rejected')"), 'status pill not mixed into Actions');
console.log('OPTION A TESTS PASSED');

// Narrow table fit: actions never clipped (mockup only)
for (const needle of ['narrowTableFitFix v2','@media(min-width:769px)','@media(min-width:1024px){.table-wrap{overflow-x:hidden}}','table-layout:fixed!important','cols:[19,13,13,11,11,17,16]','cols:[27,15,14,12,16,16]','cols:[18,14,12,13,14,11,18]','cols:[12,14,9,13,36,16]','cols:[15,11,17,39,18]','cols:[24,34,24,18]','cols:[18,27,15,11,14,15]','cols:[22,36,15,13,14]','subCols=[19,14,14,11,13,14,15]','subCols=[38,20,18,24]','subCols=[24,14,42,20]','subCols=[18,11,14,14,11,18,14]']) assert.ok(html.includes(needle), 'narrow fit '+needle);
assert.ok(!html.includes('cols:[8,14,20,9,5,7,11,10,16]'), 'currency column widened from 5%');
assert.ok(!html.includes('.table-wrap{overflow-x:hidden!important}'), 'no blanket overflow-x hidden mask');
console.log('NARROW TABLE FIT TESTS PASSED');
console.log('ANTIGRAVITY CAVEAT TESTS PASSED');

// Partner Directory save regression (2027-01-01): every partner type saves
// in one batch with its audit log, like directoryForm does. Demo Admin is
// god mode in the mockup (can() true for admin).
for (const [kind, type, detail] of [['doctors','doctor',{specialty:'Wound care'}],['centers','center',{services:'Wound care'}],['suppliers','supplier',{services:'Medical supplies'}],['drivers','driver',{services:'Van',plate:'DEMO-1',wheelchairAccessible:'yes'}]]) {
  const ref = db.collection(kind).doc(), batch = db.batch();
  batch.set(ref, { name: 'Save Test ' + type + ' (demo)', phones: [], phone: '', email: '', address: '', googleLocationUrl: '', rating: null, notes: '', ...detail }, { merge: true });
  batch.set(db.collection('recordLogs').doc(), { patientId: null, recordType: type, recordId: ref.id, recordPath: kind + '/' + ref.id, action: 'CREATE', changedFields: ['name'], actorUid: 'demo-admin', actorName: 'Demo Admin', actorEmail: 'demo@carebridge.example' });
  await batch.commit();
  assert.ok((await ref.get()).exists, kind + ' partner save');
  await ref.delete();
}
assert.ok(html.includes("const can=(p)=>{if(isAdmin())return true;"), 'mockup admin god mode can()');
console.log('PARTNER SAVE TESTS PASSED');
for (const s of ['setupFormDraft','wfhFormDraft:','تمت استعادة المسودة','تم حفظ المسودة','مسح المسودة']) assert.ok(html.includes(s), 'draft '+s);
console.log('FORM DRAFT TESTS PASSED');
assert.ok(html.includes('compact-actions-v2')&&html.includes('min-height:28px!important'),'compact actions');
console.log('COMPACT ACTIONS TESTS PASSED');
assert.ok(html.includes('data-connection-retry')&&html.includes("typeof firebase==='undefined'"),'mockup firebase load guard');
console.log('CONNECTION GUARD TESTS PASSED');
// Antigravity full-test fixes (2027-01-01)
assert.ok(html.includes('#content .table-wrap td .task-actions .btn'),'mockup row action wrap specificity');
assert.ok(html.includes('function showValidationToast(message)')&&html.includes("showValidationToast(!o.purpose.trim()?'Purpose is required.'"),'mockup submit lock reset');
assert.ok(html.includes('#app.shell>.main>.topbar .lang-toggle')&&html.includes('flex:0 0 44px!important')&&html.includes('#app.shell>.sidebar>.brand-home small{display:none!important}'),'mockup 390 topbar no clip 44px');
assert.ok(!html.includes('.directory-card-actions .btn:last-child:nth-child(odd)'),'mockup partner card odd span removed');
assert.ok(html.includes("btn small${isPrimarySuperAdmin()?'':' span-2'}\" data-directory-kind"),'mockup Edit spans when no Delete');
assert.ok(html.includes('#taskMineOnly,#taskOverdueOnly,#taskTodayOnly')&&html.includes('.filter-toolbar>label.sub{display:inline-flex'),'mockup task filter checkboxes');
for (const s of ["'Updated':'آخر تحديث'","'No partner':'لا يوجد شريك'","'No companions':'لا يوجد مرافقون'","'doctor':'طبيب'","'center':'مركز طبي'","'supplier':'مورد'","'driver':'سائق'","'Add partner directory entry':'إضافة شريك إلى الدليل'","'Edit partner directory entry':'تعديل شريك في الدليل'","'Connection problem':'مشكلة في الاتصال'",'/^Last used: (.+)$/','/^Overdue · (\\d+)$/','/^Pending review · (\\d+)$/','/^(\\d+) matching costs$/','/^(\\d+) of (\\d+) loaded entries$/','arrowMatch','Sort by ']) assert.ok(html.includes(s),'arabic '+s);
assert.ok(html.includes("localStorage.getItem('carebridgeLang')==='ar'")&&html.includes('مشكلة في الاتصال'),'arabic connection guard');
assert.ok(!html.includes('savePatientDraft')&&!html.includes('loadPatientDraft')&&html.includes('clearLegacyPatientDrafts'),'mockup single generic draft');
assert.ok(html.includes("doctor:'Doctor',center:'Medical center',supplier:'Supplier',driver:'Driver'")&&html.includes('<option value="supplier">Supplier</option>'),'mockup activity partner types');
assert.ok(html.includes("String(l.recordId)===String(id)&&l.recordType==={doctors:'doctor'"),'mockup partner own activity');
assert.ok(html.includes("_normName=v=>String(v||'').normalize('NFKC')"),'mockup duplicate whitespace');
assert.ok(html.includes('transportRouteHtml(task)')&&html.includes('transportRouteHtml(x)'),'mockup transport route');
assert.ok(!html.includes('Quick assign')&&!html.includes('impRatingHtml'),'mockup no quick assign / rating');
// phase5Translate behavior: extract dict+patterns+fn and run
{
  const start=html.indexOf('const PHASE5_AR='); const end=html.indexOf('function phase5FriendlyError');
  assert.ok(start>0&&end>start,'phase5 block found');
  const ctx={arabicDigits:s=>String(s).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d])}; vm.createContext(ctx);
  vm.runInContext(html.slice(start,end)+";globalThis.__t=phase5Translate;",ctx);
  const tr=s=>ctx.__t(s,'ar');
  assert.ok(tr('Updated').includes('آخر تحديث'),'tr Updated: '+tr('Updated'));
  assert.ok(tr('Updated ▲').includes('آخر تحديث')&&tr('Updated ▲').includes('▲'),'tr sort arrow: '+tr('Updated ▲'));
  assert.ok(tr('Last used: Never used').includes('آخر استخدام'),'tr last used');
  assert.ok(tr('Overdue · 3').includes('متأخر'),'tr overdue n: '+tr('Overdue · 3'));
  assert.ok(tr('Pending review · 2').includes('بانتظار المراجعة'),'tr pending n');
  assert.ok(tr('5 matching costs').includes('تكلفة مطابقة'),'tr matching costs');
  assert.ok(tr('No partner').includes('لا يوجد شريك'),'tr no partner');
  assert.ok(tr('No companions').includes('لا يوجد مرافقون'),'tr no companions');
  assert.ok(tr('7 of 22 loaded entries').includes('سجل محمل'),'tr loaded entries: '+tr('7 of 22 loaded entries'));
  assert.equal(tr('doctor'),'طبيب'); assert.equal(tr('center'),'مركز طبي');
  assert.equal(tr('supplier'),'مورد'); assert.equal(tr('driver'),'سائق');
  assert.ok(tr('Add partner directory entry').includes('إضافة شريك'),'tr add partner entry');
  assert.ok(tr('Edit partner directory entry').includes('تعديل شريك'),'tr edit partner entry');
  assert.equal(tr('Connection problem'),'مشكلة في الاتصال');
}
console.log('ANTIGRAVITY FULL-TEST FIX TESTS PASSED');
// Live full-test auth fixes mirrored mockup (2027-01-02)
assert.ok(html.includes("if(isManager()&&!Object.keys(perms).length)"),'mockup manager flags');
assert.ok(html.includes('forgotPassword')&&html.includes('sendPasswordResetEmail'),'mockup forgot password');
assert.ok(html.includes("wfhFormDraft:'+(state.user?.uid"),'mockup drafts uid');
assert.ok(html.includes('completeForcedPasswordChange'),'mockup forced password');
console.log('MOCKUP AUTH FIX TESTS PASSED');
// Live retest round 2 mirrored mockup (2027-01-02)
assert.ok(html.includes('const canDeletePatientTabData=()=>isPrimarySuperAdmin()'),'mockup tab delete AppCreator only');
assert.ok(html.includes('canRemove=canDeletePatientTabData()'),'mockup tasks Remove AppCreator only');
assert.ok(html.includes("can('viewActivity')"),'mockup viewActivity Activity UI');
console.log('MOCKUP RETEST ROUND2 FIX TESTS PASSED');

// Live full test fake-data mirrored mockup (2027-01-02)
assert.ok(html.includes('].forEach(id=>{const c=el(id);if(c)c.onchange='),'mockup task filter binding null-guarded');
assert.ok(html.includes("if(el('taskSearch'))el('taskSearch').oninput="),'mockup task search binding null-guarded');
console.log('MOCKUP FULLTEST FAKE-DATA FIX TESTS PASSED');

// Visual audit fixes mirrored mockup (2027-01-02)
assert.ok(html.includes('Visual audit fixes 2027-01-02'),'visual audit css mockup');
assert.ok(html.includes('class="pagination-actions"'),'mockup pagination fixed');
assert.ok(html.includes('class="row-actions-grid"><button class="btn small" data-open-patient'),'mockup patient row actions equal');
console.log('MOCKUP VISUAL AUDIT FIX TESTS PASSED');

// Partner-volunteer role (2027-01-02): linked partner account, volunteer-like
assert.ok(html.includes("['partner','Partner']") && html.includes('partnerLinkFieldHtml') && html.includes('isPartnerUser'), 'partner role UI mockup');
assert.ok(html.includes('Tasks assigned to your partner account'), 'partner tasks heading');
const partnerAccess = await db.collection('userAccess').doc('demo-partner').get();
assert.equal(partnerAccess.data().role, 'partner'); assert.equal(partnerAccess.data().partnerId, 'driver-1');
const volAccess = await db.collection('userAccess').doc('demo-vol').get();
assert.equal(volAccess.data().role, 'volunteer');
console.log('PARTNER VOLUNTEER TESTS PASSED');
