import fs from 'node:fs'; import assert from 'node:assert';
const live=fs.readFileSync('hosting/index.html','utf8'), rules=fs.readFileSync('firestore.rules','utf8');
for(const s of ['Partner Directory','Suppliers','Drivers','Today dashboard','Case manager workload','WhatsApp message','Cost insights','Quick assign','Print / share summary','Activity history','Pending supplier approvals','Medical supplies','Ambulance','normalizeRequestType']) assert(live.includes(s),s);
assert(!/[\u0600-\u06FF]/.test(live),'Arabic in live'); assert(!live.includes('data-lang-toggle')); assert(!live.includes('carebridge'));
for(const s of ['match /suppliers/','match /drivers/','validPartnerTaskCreate','validPartnerTaskUpdate','validApprovalCreate']) assert(rules.includes(s),s);
console.log('LIVE PORT TESTS PASSED');
