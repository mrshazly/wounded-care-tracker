// Real role sign-ins against Auth + Firestore emulators (fake data only).
// Run: firebase emulators:exec --only firestore,auth --project demo-wfh-wounds "node rules-tests/role-logins.test.cjs"
const fs = require('node:fs');
const path = require('node:path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { initializeApp } = require('firebase/app');
const { getAuth, connectAuthEmulator, signInWithEmailAndPassword, createUserWithEmailAndPassword } = require('firebase/auth');
const { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc } = require('firebase/firestore');

const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FS_HOST = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
const ROLES = [
  { key: 'manager', role: 'manager', permissions: { viewPatients: true, manageTasks: true }, canReadPatient: true },
  { key: 'staff', role: 'staff', permissions: { viewPatients: true }, canReadPatient: true },
  { key: 'volunteer', role: 'volunteer', permissions: {}, canReadPatient: false },
  { key: 'partner', role: 'partner', permissions: {}, linkedPartnerId: 'driver-1', canReadPatient: false },
];

(async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-wfh-wounds',
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') },
  });
  const app = initializeApp({ apiKey: 'demo', projectId: 'demo-wfh-wounds', authDomain: 'demo-wfh-wounds.firebaseapp.com' }, 'role-logins');
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, FS_HOST[0], Number(FS_HOST[1]));

  const uids = {};
  for (const r of ROLES) {
    const cred = await createUserWithEmailAndPassword(auth, `${r.key}@example.test`, 'Role-Test-Password-2026!');
    uids[r.key] = cred.user.uid;
    await auth.signOut();
  }
  await env.withSecurityRulesDisabled(async (ctx) => {
    const adb = ctx.firestore();
    await setDoc(doc(adb, 'patients/p1'), { patientName: 'Synthetic patient' });
    for (const r of ROLES) {
      await setDoc(doc(adb, `userAccess/${uids[r.key]}`), {
        email: `${r.key}@example.test`, role: r.role, active: true,
        permissions: r.permissions, ...(r.linkedPartnerId ? { linkedPartnerId: r.linkedPartnerId } : {}),
      });
    }
  });

  for (const r of ROLES) {
    const cred = await signInWithEmailAndPassword(auth, `${r.key}@example.test`, 'Role-Test-Password-2026!');
    if (cred.user.uid !== uids[r.key]) throw new Error(`${r.key}: uid mismatch after sign-in`);
    const read = getDoc(doc(db, 'patients/p1'));
    if (r.canReadPatient) await assertSucceeds(read); else await assertFails(read);
    console.log(`ROLE LOGIN PASS ${r.key} patientRead=${r.canReadPatient}`);
    await auth.signOut();
  }
  // Wrong password must fail.
  let rejected = false;
  try { await signInWithEmailAndPassword(auth, 'manager@example.test', 'wrong-password'); } catch { rejected = true; }
  if (!rejected) throw new Error('wrong password was accepted');
  console.log('ROLE LOGIN PASS wrong-password rejected');
  await env.cleanup();
  console.log('ALL ROLE LOGIN TESTS PASSED');
})().catch((e) => {
  console.error(e);
  const msg = String((e && e.stack) || e).slice(-1200)
    .replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  console.log(`::error title=role-logins failed::${msg}`);
  process.exit(1);
});
