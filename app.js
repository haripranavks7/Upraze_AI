let firebaseReady = false;
let callFirebase = async () => { throw new Error('Firebase is still connecting. Please try again in a moment.'); };
let ensureAnonymousSession = async () => null;
let signInWithGoogle = async () => { throw new Error('Firebase is still connecting.'); };
let onAuthChange = () => () => {};

// Firebase should never stop ordinary navigation or pop-ups from working.
const firebaseLoading = import('./firebase-client.js?v=4').then((firebase) => {
  firebaseReady = firebase.firebaseReady;
  callFirebase = firebase.callFirebase;
  ensureAnonymousSession = firebase.ensureAnonymousSession;
  signInWithGoogle = firebase.signInWithGoogle;
  onAuthChange = firebase.onAuthChange;
  return firebase;
}).catch(() => {
  // The UI stays usable while Firebase configuration/App Check is completed.
  return null;
});

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const blocked = /\b(hate|kill|suicide|doxx|phone number|address|nude|sex|harass|password)\b/i;
$('.brain-page .moderation-box')?.remove();

function toast(message) {
  const el = $('#toast'); if (!el) return;
  el.textContent = message; el.classList.add('show'); clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 4000);
}
function safeWords(value) { return value.trim() ? value.trim().split(/\s+/).length : 0; }
function wordLimit(input, counter) {
  input?.addEventListener('input', () => {
    const words = input.value.trim().split(/\s+/).filter(Boolean);
    if (words.length > 40) input.value = words.slice(0, 40).join(' ');
    if (counter) counter.textContent = Math.min(words.length, 40);
  });
}
const authGate = document.createElement('section');
authGate.className = 'auth-gate';
authGate.innerHTML = `<style>.auth-gate{position:fixed;z-index:100;inset:0;display:grid;place-items:center;padding:24px;background:#f7f1e6;color:#25201c}.auth-gate[hidden]{display:none}.auth-gate-card{width:min(420px,100%);padding:38px 30px;border:1px solid #d9cfbf;background:#fffdf8;box-shadow:7px 8px 0 #d7c3a9;text-align:center}.auth-gate-mark{display:grid;place-items:center;width:54px;height:54px;margin:0 auto 20px;border-radius:50% 50% 50% 10px;background:#e76f51;color:white;font:700 30px 'Fraunces',serif;transform:rotate(-12deg)}.auth-gate h1{margin:0;font:600 42px/.95 'Fraunces',serif;letter-spacing:-.06em}.auth-gate p{margin:16px 0 24px;color:#716962;font-size:14px}.auth-gate button{width:100%;padding:14px;border:0;background:#25201c;color:#fffdf8;font-weight:700}.auth-gate button:disabled{opacity:.65;cursor:wait}.auth-gate small{display:block;margin-top:15px;color:#716962;font-size:10px}</style><div class="auth-gate-card"><div class="auth-gate-mark">U</div><span class="eyebrow"><span></span>students only</span><h1>Welcome to<br><em>Upraze.in.</em></h1><p id="auth-gate-copy">Restoring your secure sign-in…</p><button type="button" id="auth-gate-signin" disabled>Opening Upraze…</button><small>Your email and Google profile are never shown beside your posts.</small></div>`;
document.body.prepend(authGate);
function setAuthenticated(user) {
  const signedIn = Boolean(user && !user.isAnonymous);
  authGate.hidden = signedIn;
  document.body.classList.toggle('auth-locked', !signedIn);
  if (!signedIn) {
    $('#auth-gate-copy').textContent = 'Sign in with Google before you explore, post, vote, or contact another student.';
    $('#auth-gate-signin').textContent = 'Continue with Google';
    $('#auth-gate-signin').disabled = false;
  }
  const loginButton = $('#login-button');
  if (signedIn && loginButton) loginButton.textContent = user.displayName?.slice(0, 2).toUpperCase() || 'ME';
  if (signedIn) { loadLivePolls(); loadMatchRequest(); loadBrainNotes(); loadConfessions(); }
}
async function beginGoogleSignIn() {
  try { const result = await signInWithGoogle(); setAuthenticated(result.user); toast('Signed in with Google.'); }
  catch (error) { toast(firebaseReady ? 'Google sign-in was cancelled or needs Firebase Auth setup.' : 'Firebase is not connected yet. Check firebase-config.js.'); }
}
firebaseLoading.then((firebase) => {
  if (!firebase?.firebaseReady) { $('#auth-gate-signin').textContent = 'Firebase configuration needed'; $('#auth-gate-signin').disabled = true; return; }
  onAuthChange(setAuthenticated);
});
$('#auth-gate-signin')?.addEventListener('click', beginGoogleSignIn);
async function privateSession() {
  try { return await ensureAnonymousSession(); }
  catch (error) { toast(firebaseReady ? 'Could not start a private session. Try again.' : 'Firebase isn’t configured yet—this is a local preview.'); return null; }
}

const menu = $('.menu-button');
menu?.addEventListener('click', () => { const open = document.body.classList.toggle('menu-open'); menu.setAttribute('aria-expanded', String(open)); menu.textContent = open ? '×' : '☰'; });
$$('[data-scroll]').forEach((button) => button.addEventListener('click', () => $(button.dataset.scroll)?.scrollIntoView({ behavior: 'smooth' })));
$$('.segmented button').forEach((button) => button.addEventListener('click', () => { $$('.segmented button').forEach((item) => item.classList.remove('selected')); button.classList.add('selected'); }));

$('#notification-button')?.addEventListener('click', (event) => { const panel = $('#notification-panel'); panel.hidden = !panel.hidden; event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden)); });
$('#login-button')?.addEventListener('click', async () => {
  await beginGoogleSignIn();
});

$$('[data-modal]').forEach((trigger) => trigger.addEventListener('click', () => $(`#${trigger.dataset.modal}`)?.showModal()));
$$('.modal').forEach((modal) => { modal.addEventListener('click', (event) => { if (event.target === modal) modal.close(); }); $('.modal-close', modal)?.addEventListener('click', () => modal.close()); });

const matchForm = $('#match-form');
let matchPollTimer;
function escapeHTML(value) { return String(value || '').replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character])); }
function showMatch(data) {
  if (!matchForm || !data) return;
  clearInterval(matchPollTimer);
  if (data.status === 'matched') {
    const handle = escapeHTML(data.partnerInstagram);
    matchForm.innerHTML = `<div class="match-found"><span>✦</span><h3>Your match is ready.</h3><p>A compatible student accepted the same private matching preferences.</p><p><b>Instagram: ${handle}</b></p><a class="primary-button" target="_blank" rel="noreferrer" href="https://instagram.com/${encodeURIComponent(String(data.partnerInstagram || '').replace(/^@/, ''))}">Open Instagram →</a></div>`;
  } else {
    matchForm.innerHTML = `<div class="match-found waiting"><span>⏳</span><h3>Already searching for your match.</h3><p>Your request stays active until a compatible student joins. You cannot create another request while this one is active.</p><small>Your Instagram handle remains private until an atomic match is created.</small></div>`;
    matchPollTimer = setInterval(loadMatchRequest, 15000);
  }
}
async function loadMatchRequest() {
  if (!matchForm || !firebaseReady) return;
  try { const request = await callFirebase('getMatchRequest'); if (request) showMatch(request); }
  catch { /* The sign-in gate or Firestore rules will explain unavailable access. */ }
}
matchForm?.addEventListener('submit', async (event) => {
  event.preventDefault(); const form = new FormData(matchForm); const payload = Object.fromEntries(form);
  if (!firebaseReady) return toast('Firebase is not configured yet.');
  try { const result = await callFirebase('requestMatch', payload); showMatch(result); }
  catch (error) { toast(error.message || 'Could not start matching.'); }
});

$$('[data-brain-panel]').forEach((button) => button.addEventListener('click', () => { $$('.brain-switcher button').forEach((item) => item.classList.remove('selected')); button.classList.add('selected'); $$('#ask-panel,#teach-panel').forEach((panel) => { panel.hidden = panel.id !== button.dataset.brainPanel; }); }));
wordLimit($('#brain-page-ask textarea'), $('#brain-page-count')); wordLimit($('#brain-page-teach textarea'), $('#teach-page-count'));
async function loadBrainNotes() {
  const list = $('#brain-notes') || $('.knowledge-bars'); if (!list || !firebaseReady) return;
  if (!list.id) list.id = 'brain-notes';
  list.textContent = 'Loading community notes…';
  try {
    const notes = await callFirebase('listBrainNotes');
    if (!notes.length) { list.textContent = 'No safe community notes yet. Teach Upraze Brain the first useful fact.'; return; }
    list.replaceChildren(...notes.map((note) => { const item = document.createElement('p'); item.textContent = `✦ ${note.body}`; return item; }));
  } catch (error) { list.textContent = 'Community notes are unavailable. Check your sign-in and Firestore rules.'; }
}
$('#brain-page-ask')?.addEventListener('submit', async (event) => {
  event.preventDefault(); const question = $('textarea', event.currentTarget).value.trim(); if (!question) return toast('Ask a short campus question first.'); if (blocked.test(question)) return toast('Try a different question.');
  try { const result = firebaseReady ? await callFirebase('askBrain', { question }) : { answer: 'Upraze Brain needs Firebase AI Logic and Firestore before it can answer from real community notes.' }; const answer = $('#brain-page-answer'); answer.hidden = false; $('p', answer).textContent = result.answer; if (result.questionsAnswered != null) $('#answer-total').textContent = result.questionsAnswered; }
  catch (error) { toast(error.message || 'Upraze Brain is unavailable right now.'); }
});
$('#brain-page-teach')?.addEventListener('submit', async (event) => {
  event.preventDefault(); const form = event.currentTarget; const body = $('textarea', form).value.trim(); if (!body) return toast('Add one concise note first.'); if (blocked.test(body)) return toast('Try a different note.'); const state = $('#training-state');
  try { const result = await (firebaseReady ? callFirebase('contributeBrain', { body }) : new Promise((resolve) => setTimeout(() => resolve({ knowledgeNotes: Number($('#knowledge-total')?.textContent || 0) + 1 }), 900))); $('#knowledge-total').textContent = result.knowledgeNotes; toast('Added to Upraze Brain.'); form.reset(); loadBrainNotes(); }
  catch (error) { state.hidden = true; toast(error.message || 'Could not add that note.'); }
});

$$('[data-confession-like]').forEach((button) => button.addEventListener('click', async () => {
  const id = button.dataset.confessionLike; const liked = JSON.parse(localStorage.getItem('upraze-likes') || '{}');
  try { if (firebaseReady) await callFirebase('toggleConfessionLike', { confessionId: id }); liked[id] = !liked[id]; localStorage.setItem('upraze-likes', JSON.stringify(liked)); const count = $('span', button); count.textContent = Number(count.textContent) + (liked[id] ? 1 : -1); button.classList.toggle('liked', liked[id]); }
  catch (error) { toast(error.message || 'Could not save your reaction.'); }
}));
$$('[data-confession-reply]').forEach((button) => button.addEventListener('click', async () => {
  const body = window.prompt('Write a kind anonymous reply (max 40 words):'); if (!body) return; if (safeWords(body) > 40 || blocked.test(body)) return toast('Reply was not accepted. Keep it safe and under 40 words.');
  try { if (firebaseReady) await callFirebase('replyToConfession', { confessionId: button.dataset.confessionReply, body }); const replies = $(`#replies-${button.dataset.confessionReply}`); replies.insertAdjacentHTML('beforeend', `<p>↳ ${body.replace(/[<>&]/g, '')}</p>`); }
  catch (error) { toast(error.message || 'Could not post your reply.'); }
}));

async function loadConfessions() {
  const feed = $('#confession-feed'); if (!feed || !firebaseReady) return;
  try {
    const confessions = await callFirebase('listConfessions'); if (!confessions.length) return;
    feed.replaceChildren(...confessions.map((confession) => {
      const card = document.createElement('article'); card.className = 'confession-card compact-confession';
      const quote = document.createElement('div'); quote.className = 'confession-quote'; quote.textContent = '“';
      const content = document.createElement('div'); const label = document.createElement('span'); label.className = 'eyebrow'; label.textContent = 'posted anonymously'; const body = document.createElement('blockquote'); body.textContent = confession.body;
      const actions = document.createElement('div'); actions.className = 'confession-actions'; const like = document.createElement('button'); like.innerHTML = `♡ <span>${confession.likes}</span> felt that`; like.addEventListener('click', async () => { try { const result = await callFirebase('toggleConfessionLike', { confessionId: confession.id }); like.querySelector('span').textContent = String(Number(like.querySelector('span').textContent) + (result.liked ? 1 : -1)); } catch (error) { toast(error.message || 'Could not save your reaction.'); } });
      const reply = document.createElement('button'); reply.textContent = '↗ Reply'; reply.addEventListener('click', async () => { const text = window.prompt('Write a kind anonymous reply (max 40 words):'); if (!text || safeWords(text) > 40 || blocked.test(text)) return toast('Reply was not accepted. Keep it safe and under 40 words.'); try { await callFirebase('replyToConfession', { confessionId: confession.id, body: text }); toast('Your reply was posted anonymously.'); } catch (error) { toast(error.message || 'Could not post your reply.'); } });
      actions.append(like, reply); content.append(label, body, actions); card.append(quote, content); return card;
    }));
  } catch { /* Keep the existing safe demo cards when Firestore is unavailable. */ }
}
$('#confession-modal form')?.addEventListener('submit', async (event) => { event.preventDefault(); const form = event.currentTarget; const body = $('textarea', form).value.trim(); if (!body || blocked.test(body)) return toast('Please keep your confession safe and non-identifying.'); try { if (firebaseReady) await callFirebase('submitConfession', { body }); toast(firebaseReady ? 'Your confession is live for 48 hours.' : 'Firebase is needed to publish a real confession.'); form.closest('dialog')?.close(); form.reset(); loadConfessions(); } catch (error) { toast(error.message || 'Could not post confession.'); } });

$('#create-vote-form')?.addEventListener('submit', async (event) => { event.preventDefault(); const form = event.currentTarget; const entries = [...new FormData(form).values()].map((value) => String(value).trim()); const [question, ...options] = entries; try { await callFirebase('createPoll', { question, options }); toast('Your anonymous 24-hour poll is live.'); form.reset(); window.location.href = 'vote.html?new=1'; } catch (error) { toast(error.message || 'Could not create vote.'); } });

async function loadLivePolls() {
  const feed = $('#live-votes'); if (!feed || !firebaseReady) return;
  try {
    const polls = await callFirebase('listPolls');
    feed.replaceChildren();
    if (!polls.length) { feed.textContent = 'No live polls yet. Be the first to ask the campus.'; return; }
    polls.forEach((poll) => {
      const card = document.createElement('article'); card.className = 'large-vote';
      const details = document.createElement('div'); const label = document.createElement('span'); label.className = 'card-label'; const close = poll.closesAt?.toDate?.(); label.textContent = `LIVE · closes ${close ? close.toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : 'soon'}`; const title = document.createElement('h2'); title.textContent = poll.question; const count = document.createElement('p'); count.textContent = `${poll.totalVotes} anonymous student${poll.totalVotes === 1 ? '' : 's'} voted.`; details.append(label, title, count);
      const options = document.createElement('div'); options.className = 'poll-options vote-page-options'; poll.options.forEach((option, index) => { const button = document.createElement('button'); const choice = document.createElement('span'); choice.textContent = option; const percent = document.createElement('i'); percent.textContent = poll.totalVotes ? `${Math.round((poll.tally[index] / poll.totalVotes) * 100)}%` : 'Vote'; button.append(choice, percent); button.addEventListener('click', async () => { try { await callFirebase('votePoll', { pollId: poll.id, optionIndex: index }); toast('Your anonymous vote is recorded.'); await loadLivePolls(); } catch (error) { toast(error.message || 'Could not record your vote.'); } }); options.append(button); });
      card.append(details, options); feed.append(card);
    });
  } catch (error) { feed.textContent = `Live votes are unavailable: ${error.message || 'check Firestore access.'}`; }
}

function createGroup(formId, callableName, label) { $(formId)?.addEventListener('submit', async (event) => { event.preventDefault(); const form = event.currentTarget; const payload = Object.fromEntries(new FormData(form)); try { if (firebaseReady) await callFirebase(callableName, payload); toast(firebaseReady ? `${label} is live.` : `Firebase is needed to post a real ${label.toLowerCase()}.`); form.closest('dialog')?.close(); form.reset(); } catch (error) { toast(error.message || `Could not post ${label.toLowerCase()}.`); } }); }
createGroup('#create-outing-form', 'createOuting', 'Outing'); createGroup('#create-game-form', 'createGame', 'Game group');

$$('#sell-modal form, #market-sell-modal form').forEach((form) => form.addEventListener('submit', async (event) => {
  event.preventDefault(); const inputs = $$('input', form); const description = $('textarea', form)?.value || inputs.at(-1)?.value || ''; const payload = { title: inputs[0]?.value, price: inputs[1]?.value, condition: $('select', form)?.value, contact: inputs[2]?.value, description };
  try { await callFirebase('createMarketListing', payload); toast('Your listing was sent for review.'); form.closest('dialog')?.close(); form.reset(); }
  catch (error) { toast(error.message || 'Could not submit the listing.'); }
}));

const boredIdeas = ['Take a tea break with someone new.', 'Walk one lap around campus without your phone.', 'Find a quiet corner and plan your next three days.', 'Ask one friend what they are listening to right now.', 'Try a new snack and rate it honestly.'];
$('#bored-button')?.addEventListener('click', () => { const result = $('#bored-result'); result.textContent = `✦ ${boredIdeas[Math.floor(Math.random() * boredIdeas.length)]}`; });

if ($('#vote-notice')) setTimeout(() => $('#vote-notice').showModal(), 450);

firebaseLoading.then((firebase) => { if (firebase?.firebaseReady && $('#knowledge-total')) callFirebase('brainStats').then((stats) => { $('#knowledge-total').textContent = stats.knowledgeNotes; $('#answer-total').textContent = stats.questionsAnswered; }).catch(() => {}); });

async function loadReddit() {
  const feed = $('#reddit-feed'); if (!feed) return;
  try { const response = await fetch('https://www.reddit.com/r/vitcc/hot.json?limit=3'); if (!response.ok) throw Error(); const posts = (await response.json()).data.children.map(({ data }) => data).filter((post) => !post.stickied).slice(0, 3); if (!posts.length) return;
    feed.replaceChildren(...posts.map((post, index) => { const card = document.createElement('a'); card.className = `discussion ${index === 0 ? 'featured' : ''}`; card.href = `https://www.reddit.com${post.permalink}`; card.target = '_blank'; card.rel = 'noreferrer'; const source = document.createElement('span'); source.className = 'source'; source.textContent = `r/vitcc · ${post.score} upvotes`; const title = document.createElement('h3'); title.textContent = post.title; const preview = document.createElement('p'); preview.textContent = post.selftext?.replace(/\s+/g, ' ').slice(0, 120) || 'Join this student discussion on Reddit.'; const footer = document.createElement('footer'); footer.textContent = `↟ ${post.score} · ${post.num_comments} comments`; const arrow = document.createElement('b'); arrow.textContent = '→'; footer.append(arrow); card.append(source); if (post.thumbnail?.startsWith('https://')) { const image = document.createElement('img'); image.src = post.thumbnail; image.alt = ''; image.loading = 'lazy'; image.className = 'reddit-image'; card.append(image); } card.append(title, preview, footer); return card; }));
  } catch { /* Retain built-in safe sample cards while Reddit is unavailable. */ }
}
loadReddit();
