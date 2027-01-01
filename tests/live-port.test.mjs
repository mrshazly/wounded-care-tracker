import fs from 'node:fs'; import assert from 'node:assert';
const live=fs.readFileSync('hosting/index.html','utf8'), rules=fs.readFileSync('firestore.rules','utf8');
for(const s of ['Partner Directory','Suppliers','Drivers','Today dashboard','Case manager workload','WhatsApp message','Cost insights','Print / share summary','Activity history','Pending supplier approvals','Medical supplies','Ambulance','normalizeRequestType']) assert(live.includes(s),s);
assert(!/[\u0600-\u06FF]/.test(live),'Arabic in live'); assert(!live.includes('data-lang-toggle')); assert(!live.includes('carebridge'));
for(const s of ['match /suppliers/','match /drivers/','validPartnerTaskCreate','validPartnerTaskUpdate','validApprovalCreate']) assert(rules.includes(s),s);
console.log('LIVE PORT TESTS PASSED');
// Partner save permission regression + AppCreator god mode (2027-01-01)
for (const s of ["documents/suppliers/$(recordId)", "documents/drivers/$(recordId)",
                 "recordType == 'supplier' ? 'suppliers/' + recordId",
                 "recordType == 'driver' ? 'drivers/' + recordId",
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
