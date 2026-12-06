
let mode = 'flashcards';
let direction = 'de-en';
let order = WORDS.map((_, i) => i);
let cardIndex = 0;
let isFlipped = false;

let quizQuestions = [];
let quizIndex = 0;
let quizScore = { correct: 0, wrong: 0 };
let quizAnswered = false;
let quizHintLevel = 0;

let testCards = [];
let testActive = [];
let testPool = [];
let testCurrentIdx = null;
let testCurrentQ = null;
let testAnswered = false;
let testHintLevel = 0;
const TEST_ACTIVE_SIZE = 9;


let listOpen = false;


function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[ch]);
}

function getQuestionPair(item) {
  let dir = direction;
  if (dir === 'mixed') dir = Math.random() < 0.5 ? 'de-en' : 'en-de';
  if (dir === 'de-en') {
    return { question: item.de, answer: item.en, qLabel: 'German', aLabel: 'English' };
  }
  return { question: item.en, answer: item.de, qLabel: 'English', aLabel: 'German' };
}


function renderFlashcards() {
  const c = document.getElementById('content');
  const idx = order[cardIndex];
  const item = WORDS[idx];
  const pair = getQuestionPair(item);

  c.innerHTML = `
    <div class="progress-bar"><div class="progress-fill" style="width: ${((cardIndex + 1) / order.length) * 100}%"></div></div>
    <div class="flashcard-area">
      <div class="flashcard ${isFlipped ? 'flipped' : ''}" id="flashcard">
        <div class="flashcard-inner">
          <div class="flashcard-face front">
            <div class="card-label">${pair.qLabel}</div>
            <div class="card-word">${escapeHTML(pair.question)}</div>
            <div class="card-hint">Click to flip · Space</div>
          </div>
          <div class="flashcard-face back">
            <div class="card-label">${pair.aLabel}</div>
            <div class="card-word">${escapeHTML(pair.answer)}</div>
            <div class="card-hint">Click to flip back</div>
          </div>
        </div>
      </div>
      <div class="flashcard-controls">
        <button class="nav-btn" id="prevBtn" ${cardIndex === 0 ? 'disabled' : ''}>‹</button>
        <div class="progress-text">${cardIndex + 1} / ${order.length}</div>
        <button class="nav-btn" id="nextBtn" ${cardIndex === order.length - 1 ? 'disabled' : ''}>›</button>
      </div>
    </div>
  `;

  document.getElementById('flashcard').addEventListener('click', () => {
    isFlipped = !isFlipped;
    document.getElementById('flashcard').classList.toggle('flipped');
  });
  document.getElementById('prevBtn').addEventListener('click', () => {
    if (cardIndex > 0) { cardIndex--; isFlipped = false; renderFlashcards(); }
  });
  document.getElementById('nextBtn').addEventListener('click', () => {
    if (cardIndex < order.length - 1) { cardIndex++; isFlipped = false; renderFlashcards(); }
  });
}


function renderList() {
  const c = document.getElementById('content');
  c.innerHTML = `
    <div class="list-area">
      ${WORDS.map(v => `
        <div class="list-row">
          <div class="list-german">${escapeHTML(v.de)}</div>
          <div class="list-english">${escapeHTML(v.en)}</div>
        </div>
      `).join('')}
    </div>
  `;
}


async function render() {
  if (mode === 'flashcards') {
    renderFlashcards();
  } else if (mode === 'multiple') {
    await setupQuiz('multiple');
    renderMultipleChoice();
  } else if (mode === 'typing') {
    await setupQuiz('typing');
    renderTyping();
  } else if (mode === 'test') {
    setupTest();
    await renderTest();
  }
}


document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    mode = btn.getAttribute('data-mode');
    cardIndex = 0;
    isFlipped = false;
    listOpen = false;
    document.getElementById('listBtn').textContent = 'View list';
    render();
  });
});

document.querySelectorAll('.dir-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.dir-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    direction = btn.getAttribute('data-dir');
    cardIndex = 0;
    isFlipped = false;
    render();
  });
});

document.getElementById('shuffleBtn').addEventListener('click', () => {
  order = shuffle(WORDS.map((_, i) => i));
  cardIndex = 0;
  isFlipped = false;
  render();
});

document.getElementById('listBtn').addEventListener('click', e => {
  listOpen = !listOpen;
  if (listOpen) {
    e.target.textContent = 'Back to study';
    renderList();
  } else {
    e.target.textContent = 'View list';
    render();
  }
});

document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (mode === 'flashcards') {
    if (e.key === 'ArrowRight' && cardIndex < order.length - 1) {
      cardIndex++; isFlipped = false; renderFlashcards();
    } else if (e.key === 'ArrowLeft' && cardIndex > 0) {
      cardIndex--; isFlipped = false; renderFlashcards();
    } else if (e.key === ' ') {
      e.preventDefault();
      isFlipped = !isFlipped;
      const el = document.getElementById('flashcard');
      if (el) el.classList.toggle('flipped');
    }
  }
});


render();