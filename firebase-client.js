import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js';
import { getFirestore, addDoc, collection, doc, getDoc, getDocs, increment, limit, orderBy, query, runTransaction, serverTimestamp, setDoc, Timestamp, where } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js?v=1';

export const firebaseReady = !Object.values(firebaseConfig).some((value) => String(value).startsWith('PASTE_'));
let auth; let db;
if (firebaseReady) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app); db = getFirestore(app);
}
export function onAuthChange(callback) { return firebaseReady ? onAuthStateChanged(auth, callback) : () => {}; }
export async function ensureAnonymousSession() {
  if (!firebaseReady) throw Error('Firebase is not configured.');
  if (!auth.currentUser || auth.currentUser.isAnonymous) throw Error('Sign in with Google to continue.');
  return auth.currentUser;
}
export async function signInWithGoogle() { if (!firebaseReady) throw Error('Firebase is not configured.'); return signInWithPopup(auth, new GoogleAuthProvider()); }
async function matchApi(method, payload) {
  const user = await ensureAnonymousSession(); const token = await user.getIdToken();
  const response = await fetch('/api/match', { method, headers: { Authorization: `Bearer ${token}`, ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}) }, ...(method === 'POST' ? { body: JSON.stringify(payload) } : {}) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(result.error || 'Match service is unavailable.');
  return result;
}
async function brainApi(question) {
  const user = await ensureAnonymousSession(); const token = await user.getIdToken();
  const response = await fetch('/api/brain', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ question }) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(result.error || 'Upraze Brain is unavailable.');
  return result;
}
const expiry = (hours) => Timestamp.fromMillis(Date.now() + hours * 3600e3);
const clean = (value, max = 240) => String(value || '').trim().replace(/\s+/g, ' ').slice(0, max);
const safe = (value) => !/\b(hate|kill|suicide|doxx|phone number|address|nude|sex|harass|password|assault)\b/i.test(value);

export async function callFirebase(name, data = {}) {
  if (!firebaseReady) throw Error('Firebase is not configured.');
  const user = await ensureAnonymousSession();
  if (name === 'contributeBrain') {
    const body = clean(data.body); if (!safe(body)) throw Error('That note cannot be stored safely.');
    await addDoc(collection(db, 'brainNotes'), { body, authorId: user.uid, createdAt: serverTimestamp() });
    const count = await getDocs(collection(db, 'brainNotes')); return { knowledgeNotes: count.size };
  }
  if (name === 'listBrainNotes') {
    const notes = await getDocs(query(collection(db, 'brainNotes'), orderBy('createdAt', 'desc'), limit(12)));
    return notes.docs.map((note) => ({ id: note.id, body: note.data().body, createdAt: note.data().createdAt?.toDate?.().toISOString() || null }));
  }
  if (name === 'askBrain') return brainApi(clean(data.question));
  if (name === 'brainStats') { const [notes, questions] = await Promise.all([getDocs(collection(db, 'brainNotes')), getDocs(collection(db, 'brainQuestions'))]); return { knowledgeNotes: notes.size, questionsAnswered: questions.size }; }
  if (name === 'submitConfession') {
    const body = clean(data.body, 500); if (!safe(body)) throw Error('That confession cannot be posted safely.');
    const ref = await addDoc(collection(db, 'confessions'), { body, authorId: user.uid, likes: 0, createdAt: serverTimestamp(), expiresAt: expiry(48) }); return { id: ref.id };
  }
  if (name === 'listConfessions') {
    const confessions = await getDocs(query(collection(db, 'confessions'), where('expiresAt', '>', Timestamp.now()), orderBy('expiresAt', 'desc'), limit(30)));
    return confessions.docs.map((confession) => ({ id: confession.id, body: confession.data().body, likes: confession.data().likes || 0 }));
  }
  if (name === 'toggleConfessionLike') {
    const confession = doc(db, 'confessions', data.confessionId); const like = doc(db, 'confessions', data.confessionId, 'likes', user.uid);
    return runTransaction(db, async (tx) => { const current = await tx.get(like); if (current.exists()) { tx.delete(like); tx.update(confession, { likes: increment(-1) }); return { liked: false }; } tx.set(like, { createdAt: serverTimestamp() }); tx.update(confession, { likes: increment(1) }); return { liked: true }; });
  }
  if (name === 'replyToConfession') { const body = clean(data.body, 280); if (!safe(body)) throw Error('That reply cannot be posted safely.'); await addDoc(collection(db, 'confessions', data.confessionId, 'replies'), { body, authorId: user.uid, createdAt: serverTimestamp() }); return { accepted: true }; }
  if (name === 'createPoll') { const question = clean(data.question, 120); const options = data.options.map((item) => clean(item, 60)).filter(Boolean); if (!safe(`${question} ${options.join(' ')}`)) throw Error('That poll cannot be posted safely.'); await addDoc(collection(db, 'polls'), { question, options, authorId: user.uid, createdAt: serverTimestamp(), closesAt: expiry(24) }); return { accepted: true }; }
  if (name === 'listPolls') {
    const polls = await getDocs(query(collection(db, 'polls'), where('closesAt', '>', Timestamp.now()), orderBy('closesAt', 'asc'), limit(20)));
    return Promise.all(polls.docs.map(async (poll) => {
      const votes = await getDocs(collection(db, 'polls', poll.id, 'votes'));
      const tally = Array.from({ length: poll.data().options.length }, () => 0);
      votes.forEach((vote) => { const index = vote.data().optionIndex; if (Number.isInteger(index) && tally[index] != null) tally[index] += 1; });
      return { id: poll.id, ...poll.data(), tally, totalVotes: votes.size };
    }));
  }
  if (name === 'votePoll') {
    const poll = doc(db, 'polls', data.pollId); const vote = doc(db, 'polls', data.pollId, 'votes', user.uid); const pollSnapshot = await getDoc(poll);
    if (!pollSnapshot.exists() || pollSnapshot.data().closesAt.toMillis() <= Date.now()) throw Error('This poll is closed.');
    const optionIndex = Number(data.optionIndex); if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= pollSnapshot.data().options.length) throw Error('Choose a valid option.');
    if ((await getDoc(vote)).exists()) throw Error('You have already voted in this poll.');
    await setDoc(vote, { optionIndex, createdAt: serverTimestamp() }); return { accepted: true };
  }
  if (name === 'getMatchRequest') return matchApi('GET');
  if (name === 'requestMatch') return matchApi('POST', data);
  if (name === 'createOuting') { await addDoc(collection(db, 'outings'), { ...data, authorId: user.uid, createdAt: serverTimestamp() }); return { accepted: true }; }
  if (name === 'createGame') { await addDoc(collection(db, 'games'), { ...data, authorId: user.uid, createdAt: serverTimestamp() }); return { accepted: true }; }
  if (name === 'createMarketListing') {
    const title = clean(data.title, 60); const description = clean(data.description, 500); const contact = clean(data.contact, 80); const price = Number(data.price);
    if (!title || !description || !contact || !Number.isFinite(price) || price < 1) throw Error('Please add a valid title, price, description, and contact handle.');
    await addDoc(collection(db, 'marketListings'), { title, description, contact, condition: clean(data.condition, 30), price, authorId: user.uid, createdAt: serverTimestamp() });
    return { accepted: true };
  }
  throw Error('Unknown Firebase action.');
}
