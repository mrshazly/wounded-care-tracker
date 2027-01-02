import fs from 'node:fs'; import assert from 'node:assert';
const live=fs.readFileSync('hosting/index.html','utf8')+fs.readFileSync('hosting/app.css','utf8'), rules=fs.readFileSync('firestore.rules','utf8');
for(const s of ['Partner Directory','Suppliers','Drivers','Today dashboard','Case manager workload','WhatsApp message','Cost insights','Print / share summary','Activity history','Pending supplier approvals','Medical supplies','Ambulance','normalizeRequestType']) assert(live.includes(s),s);
assert(!/[\u0600-\u06FF]/.test(live),'Arabic in live'); assert(!live.includes('data-lang-toggle')); assert(!live.includes('carebridge'));
for(const s of ['match /suppliers/','match /drivers/','validPartnerTaskCreate','validPartnerTaskUpdate','validApprovalCreate']) assert(rules.includes(s),s);
console.log('LIVE PORT TESTS PASSED');
// Partner save permission regression + AppCreator god mode (2027-01-01)
for (const s of ["documents/$(collection)/$(recordId)",
                 "recordType in ['doctor', 'center', 'supplier', 'driver', 'patient']",
                 "auditCollectionName(recordType) + '/' + recordId",
                 'AppCreator god mode', 'allow read, write: if isBootstrapAdmin();',
                 'isBootstrapAdmin() || auditMatchesWrite']) assert(rules.includes(s), s);
assert(live.includes("const can=(p)=>{if(isAdmin())return true;"), 'live admin god mode can()');
assert(live.includes("supplier:'suppliers',driver:'drivers'"), 'live audit collections supplier/driver');
console.log('PARTNER SAVE + GOD MODE TESTS PASSED');
for (const s of ['setupFormDraft','wfhFormDraft:','Draft restored','Draft saved','Clear draft','clearFormDraft']) assert(live.includes(s), 'draft '+s);
console.log('FORM DRAFT TESTS PASSED');
assert(live.includes('This partner already exists in Partner Directory.'),'duplicate partner guard');
assert(live.includes('form._submitting'),'double submit lock');
console.log('DUPLICATE GUARD TESTS PASSED');
for (const s of ['partner-badge-doctors','partner-badge-centers','partner-badge-suppliers','partner-badge-drivers','🩺','🏥','📦','🚐','partnerBadgeHtml']) assert(live.includes(s),'badge '+s);
console.log('PARTNER BADGE TESTS PASSED');
assert.equal((live.match(/partnerBadgeHtml\(/g)||[]).length,4,'live badges only in 4 section headers');
assert(!live.includes("partnerBadgeHtml('centers')} Medical centers"),'live no title beside badge');
assert(live.includes('min-width:172px')&&live.includes('font-size:16px'),'live badge bigger');
assert.equal((live.match(/partner-badge-doctors\{background:#ffffff/g)||[]).length,2,'live doctor badge white both themes');
console.log('PARTNER BADGE HEADER TESTS PASSED');
assert(!live.includes('impRatingHtml')&&!live.includes('No rating')&&live.includes('Last used'),'live rating removed last used kept');
console.log('RATING REMOVED TESTS PASSED');
assert(live.includes('data-connection-retry')&&live.includes("typeof firebase==='undefined'"),'live firebase load guard');
console.log('CONNECTION GUARD TESTS PASSED');
// Antigravity full-test fixes (2027-01-01)
assert(live.includes("area.dir='ltr'")&&!live.includes("area.dir=ar?"),'live print dir ltr, no undefined ar');
assert(!/data-lang-toggle/.test(live)&&!/[؀-ۿ]/.test(live),'live still English-only');
assert(!live.includes('@media (max-width: 680px) {\n    display: none !important;'),'live orphan CSS removed');
assert(live.includes('#content .table-wrap td .task-actions .btn')&&live.includes('#content .table-wrap td .row-actions-grid .btn'),'row action wrap specificity');
assert(live.includes('function resetModalSubmit()')&&live.includes('function showValidationToast(message)')&&live.includes("showValidationToast(!o.purpose.trim()?'Purpose is required.'"),'submit lock reset on validation');
assert(!live.includes("showToast(!o.purpose.trim()?'Purpose is required.'"),'no trapped showToast validation');
assert(live.includes('@media(max-width:430px)')&&live.includes('#app.shell>.main>.topbar .user-badge{display:none!important}')&&live.includes('min-height:44px!important;padding:6px 8px!important;white-space:nowrap'),'mobile topbar no clip 44px');
assert(!live.includes('.directory-card-actions .btn:last-child:nth-child(odd)'),'partner card odd span removed');
assert(live.includes("btn small${isPrimarySuperAdmin()?'':' span-2'}\" data-directory-kind"),'Edit spans when no Delete');
assert(live.includes('#taskMineOnly,#taskOverdueOnly,#taskTodayOnly')&&live.includes('.filter-toolbar>label.sub{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}'),'task filter checkboxes');
assert(!live.includes('savePatientDraft')&&!live.includes('loadPatientDraft')&&!live.includes('patientDraftKey')&&live.includes('clearLegacyPatientDrafts'),'single generic draft, legacy cleared');
assert(live.includes("doctor:'Doctor',center:'Medical center',supplier:'Supplier',driver:'Driver'")&&live.includes('<option value="doctor">Doctor</option>')&&live.includes('<option value="driver">Driver</option>'),'activity partner types');
assert(live.includes("String(l.recordId)===String(id)&&l.recordType==={doctors:'doctor'"),'partner own activity logs');
assert(live.includes("_normName=v=>String(v||'').normalize('NFKC').trim().replace(/\\s+/g,' ')"),'duplicate guard collapses whitespace');
assert(live.includes('transportRouteHtml(task)')&&live.includes('transportRouteHtml(x)'),'transport route in update modal + requests row');
assert((rules.match(/allow get, list: if permissionCheck\('viewPatients', 'manageDirectory', 'editDirectory', 'editDirectory', false\);/g)||[]).length===4,'directory read for manageDirectory');
assert(!live.includes('Quick assign')&&!live.includes('impRatingHtml'),'no quick assign / rating re-added');
console.log('ANTIGRAVITY FULL-TEST FIX TESTS PASSED');
// Live full-test auth fixes (2027-01-02)
assert(live.includes("if(isManager()&&!Object.keys(perms).length)"),'manager flags take effect');
assert(!live.includes("can('reviewTasks')||can('manageTasks')"),'manageTasks no longer reviews');
assert(live.includes('forgotPassword')&&live.includes('sendPasswordResetEmail'),'forgot password');
assert(live.includes('rememberMe')&&live.includes('Persistence.SESSION'),'remember me choice');
assert(live.includes("wfhFormDraft:'+(state.user?.uid"),'drafts keyed by uid');
assert(live.includes("k.startsWith('wfhFormDraft:')"),'drafts purged sign-out');
assert(live.includes('completeForcedPasswordChange'),'forced password callable');
assert(live.includes('mustChangePassword:true'),'temp password forced');
assert(live.includes('expiresAt:new Date'),'invite expiry');
assert(rules.includes("request.resource.data.get('approvalStatus','') in ['pending','pending_approval']"),'approvalStatus required');
assert(rules.includes("wasPartner && isPartner"),'partner lifecycle old-doc check');
assert(!rules.includes("'reviewedBy', 'reviewedAt'])\n        && (!isVolunteer()"),'assignee cannot write reviewed');
assert(rules.includes('function canDeletePatients() {\n      return isBootstrapAdmin();'),'patient delete AppCreator only');
assert(!rules.includes("profileRole() == 'admin'"),'legacy admin no blanket');
console.log('LIVE FULL-TEST AUTH FIX TESTS PASSED');

// Antigravity live full-test round 2 (2027-01-02)
{
  const live2 = live;
  const rules2 = rules;
  const storage2 = fs.readFileSync('storage.rules','utf8');
  assert.match(live2, /nextStatus==='Completed'\)\{data\.completionConfirmed=true;data\.patientAttendance='confirmed'/, 'partner approve sends patientAttendance confirmed');
  assert.doesNotMatch(live2, /completionNotes:o\.confirmationNotes/, 'volunteer completion does not write forbidden completionNotes');
  assert.match(live2, /completionConfirmed:true,reviewRequestedAt/, 'volunteer pending review sends confirmed completion');
  assert.doesNotMatch(live2, /\/\^\(createdby\|updatedby/, 'visibleRecord preserves createdBy for Added by / own-cost Edit');
  assert.match(live2, /userScopedStorageKey\('wfhRecentPatients'\)/, 'recent patients uid-scoped');
  assert.match(live2, /userScopedStorageKey\('wfhSavedPatientFilters'\)/, 'saved filters uid-scoped');
  assert.match(live2, /can\('viewReports'\)\?`/, 'Settings reports gated by viewReports');
  assert.match(live2, /visibleCards=cards\.filter/, 'today cards permission-filtered');
  assert.match(live2, /id="returnReasonWrap"/, 'inline return reason preserves parent form');
  assert.match(live2, /\.btn\{text-decoration:none\}/, 'WhatsApp link no underline');
  assert.match(rules2, /validApprovalUpdate\(\)/, 'cost update cannot delete approvalStatus');
  assert.match(rules2, /get\('email', ''\)\.lower\(\) == 'captintito22@gmail\.com'/, 'bootstrap email case-insensitive');
  assert.match(storage2, /isAppCreator\(\)/, 'storage rules AppCreator god mode');
  console.log('ANTIGRAVITY LIVE ROUND2 FIX TESTS PASSED');
}

// Live retest fixes (2027-01-02, منجز himself)
assert(rules.includes('function validCostAmountCreate()')&&rules.includes('validCostAmountUpdate()'),'cost amount validated');
assert(rules.includes("canManagePatientTabRecords() && resource.data.get('approvalStatus', 'approved') in ['pending','pending_approval','rejected']"),'manager tab branch cannot approve/edit approved costs');
assert(rules.includes("allow get, list: if isBootstrapAdmin() || (isManager() && permission('manageSettings')) || permission('viewActivity');"),'activity read aligns canViewAuditLogs');
assert(rules.includes("caseManagerMatchesMember(")&&rules.includes("member.get('name', '')"),'case manager name matches team directory');
assert(rules.includes("!request.resource.data.keys().hasAny(['reviewedBy', 'reviewedAt'])"),'task create cannot forge review fields');
assert(!rules.includes('allow get, list: if isAdmin() || isManager()'),'no blanket manager team PII list');
assert(live.includes("page==='tasks'&&(can('viewPatients')||can('editPatients')||can('manageTasks'))"),'view-only assigned staff can open Tasks');
console.log('LIVE RETEST FIX TESTS PASSED');

// Live retest round 2 (2027-01-02, منجز himself, again)
assert(!rules.includes('allow delete: if canManagePatientTabRecords();'),'tab record delete not manager');
assert(!rules.includes('allow delete: if canAccessPatientProtonLinks()'),'proton delete not manager');
assert((rules.match(/allow delete: if isBootstrapAdmin\(\);/g)||[]).length>=11,'tab+directory deletes AppCreator only');
assert(live.includes('const canDeletePatientTabData=()=>isPrimarySuperAdmin()'),'UI tab delete AppCreator only');
assert(live.includes('canRemove=canDeletePatientTabData()'),'tasks Remove AppCreator only');
assert(live.includes('const canDeleteCost=canDeletePatientTabData()&&!open'),'cost Delete AppCreator only');
assert(live.includes("can('viewActivity')"),'viewActivity flag reaches Activity UI');
assert(live.includes("x.createdBy===state.user?.uid&&costApprovalStatus(x)!=='approved'"),'patient cost own pending Edit offered');
console.log('LIVE RETEST ROUND2 FIX TESTS PASSED');

// Live full test fake-data (2027-01-02): volunteer/view-only task filters hidden must not throw
assert(live.includes("].forEach(id=>{const c=el(id);if(c)c.onchange="),'task filter binding null-guarded');
assert(live.includes("if(el('taskSearch'))el('taskSearch').oninput="),'task search binding null-guarded');
console.log('LIVE FULLTEST FAKE-DATA FIX TESTS PASSED');

// Visual audit fixes (2027-01-02)
assert(live.includes('Visual audit fixes 2027-01-02'),'visual audit css live');
assert(live.includes('.today-grid{grid-template-columns:repeat(auto-fit'),'today cards fill panel');
assert(live.includes('class="pagination-actions"'),'pagination equal bars fixed');
assert(live.includes('class="row-actions-grid"><button class="btn small" data-open-patient'),'patient row actions equal grid');
assert(live.includes('.export-actions{display:grid!important;grid-template-columns:repeat(3'),'export buttons equal');
assert(live.includes('input[type=checkbox]{accent-color:#15786f!important'),'checkbox exact light teal');
console.log('VISUAL AUDIT FIX TESTS PASSED');

// Partner-volunteer role (2027-01-02)
for (const s2 of ["['partner','Partner']",'partnerLinkFieldHtml','isPartnerUser','isRestrictedTaskUser','Tasks assigned to your partner account','validatePartnerLink']) assert(live.includes(s2),'partner role '+s2);
for (const s2 of ['function partnerProfileValid(profile)','function partnerTaskSelfUpdate()','isPartnerTaskResource()',"!(role in ['volunteer', 'partner'])"]) assert(rules.includes(s2),'partner rules '+s2);
assert(!live.includes('Partner does not sign in'),'partner sign-in text updated');
console.log('PARTNER VOLUNTEER TESTS PASSED');

// Rules expression-budget optimization (2027-01-02): CI emulator hit the
// 1000-expression cap at attachment create + god-mode wildcard.
for (const s2 of ['function permissionCheck(nameA, nameB, nameC, nameD, managerOnly)',
                  'function completedStaffTaskAssignee(patientId, taskId)',
                  'function profileFieldsActive()',
                  'completedStaffTaskAssignee(patientId, request.resource.data.get(\'taskId\', \'\'))'])
  assert(rules.includes(s2), 'rules expression budget ' + s2);
assert((rules.match(/completedStaffTaskAssignee\(patientId, request\.resource\.data\.get\('taskId', ''\)\)/g)||[]).length===2, 'attachment+cost create use single-eval assignee helper');
console.log('RULES EXPRESSION BUDGET TESTS PASSED');
