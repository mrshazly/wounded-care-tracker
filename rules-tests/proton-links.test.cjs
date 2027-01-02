const fs = require('node:fs');
const path = require('node:path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, collection, setDoc, getDocs, updateDoc, deleteDoc, serverTimestamp } = require('firebase/firestore');
(async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-wings-proton-links',
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') },
  });
  try {
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await setDoc(doc(db, 'patients/p1'), { patientName: 'Synthetic patient' });
      await setDoc(doc(db, 'userAccess/viewer'), {
        email: 'viewer@example.com', role: 'staff', active: true,
        permissions: { viewPatients: true },
      });
      await setDoc(doc(db, 'userAccess/editor'), {
        email: 'editor@example.com', role: 'manager', active: true,
        permissions: { viewPatients: true, editPatients: true },
      });
    });
    const viewer = env.authenticatedContext('viewer', { email: 'viewer@example.com', email_verified: true }).firestore();
    const editor = env.authenticatedContext('editor', { email: 'editor@example.com', email_verified: true }).firestore();
    const noAccess = env.authenticatedContext('outsider', { email: 'outsider@example.com', email_verified: true }).firestore();
    const link = doc(viewer, 'patients/p1/protonLinks/folder1');
    // View-only staff can read links but cannot create one (editPatients).
    await assertFails(setDoc(link, {
      label: 'Patient folder', url: 'https://drive.proton.me/urls/example',
      createdAt: serverTimestamp(), createdBy: 'viewer',
    }));
    await assertSucceeds(setDoc(doc(editor, 'patients/p1/protonLinks/folder1'), {
      label: 'Patient folder', url: 'https://drive.proton.me/urls/example',
      createdAt: serverTimestamp(), createdBy: 'editor',
    }));
    await assertSucceeds(getDocs(collection(viewer, 'patients/p1/protonLinks')));
    await assertFails(updateDoc(doc(viewer, 'patients/p1'), { patientName: 'Unauthorized change' }));
    await assertFails(updateDoc(link, { label: 'Viewer rename' }));
    await assertFails(deleteDoc(link));
    const editorLink = doc(editor, 'patients/p1/protonLinks/folder1');
    await assertSucceeds(updateDoc(editorLink, { label: 'Renamed folder', url: 'https://drive.proton.me/urls/changed' }));
    await assertFails(updateDoc(editorLink, { url: 'https://example.com/unsafe' }));
    await assertFails(updateDoc(editorLink, { url: 'http://drive.proton.me/urls/insecure' }));
    await assertFails(updateDoc(editorLink, { createdBy: 'another-user' }));
    await assertFails(setDoc(doc(editor, 'patients/p1/protonLinks/bad-host'), {
      label: 'Not Proton', url: 'https://example.com/file', createdAt: serverTimestamp(), createdBy: 'editor',
    }));
    await assertFails(setDoc(doc(editor, 'patients/p1/protonLinks/wrong-owner'), {
      label: 'Wrong creator', url: 'https://drive.proton.me/urls/example', createdAt: serverTimestamp(), createdBy: 'someone-else',
    }));
    await assertFails(setDoc(doc(noAccess, 'patients/p1/protonLinks/denied'), {
      label: 'Denied', url: 'https://drive.proton.me/urls/example', createdAt: serverTimestamp(), createdBy: 'outsider',
    }));
    await assertFails(getDocs(collection(noAccess, 'patients/p1/protonLinks')));
    // Delete is AppCreator only, even for a manager editor.
    await assertFails(deleteDoc(doc(editor, 'patients/p1/protonLinks/folder1')));
    const root = env.authenticatedContext('root', {
      email: 'captintito22@gmail.com', email_verified: true,
    }).firestore();
    await assertSucceeds(deleteDoc(doc(root, 'patients/p1/protonLinks/folder1')));
    console.log('PASS: patient viewers read links only; patient editors create/change a valid Proton label/URL; delete is AppCreator only; unauthorized edits, invalid URLs, and creator changes are denied');
  } finally { await env.cleanup(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
