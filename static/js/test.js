
function setupTest() {
  testCards = WORDS.map((_, i) => ({
    index: i,
    mc_done: false,
    mc_correct: null,
    typing_correct: false,
    mastered: false,
    mistakes: 0,
    hints_used: 0,
  }));

  const shuffled = shuffle(WORDS.map((_, i) => i));
  testActive = shuffled.slice(0, Math.min(TEST_ACTIVE_SIZE, shuffled.length));
  testPool = shuffled.slice(TEST_ACTIVE_SIZE);
  testCurrentIdx = null;
  testCurrentQ = null;
  testAnswered = false;
  testHintLevel = 0;
}

function pickNextTestWord() {
  if (testActive.length === 0) return null;

  const needsMC = testActive.filter(i => !testCards[i].mc_done);
  let candidates;
  if (needsMC.length > 0) {
    candidates = needsMC;
  } else {
    candidates = testActive.filter(i => !testCards[i].mastered);
  }

  if (candidates.length === 0) return null;

  let pool = candidates;
  if (testCurrentIdx !== null && candidates.length > 1) {
    const filtered = candidates.filter(i => i !== testCurrentIdx);
    if (filtered.length > 0) pool = filtered;
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

function decideQuestionType(wordIdx) {
  return testCards[wordIdx].mc_done ? 'typing' : 'multiple';
}

function totalMastered() {
  return testCards.filter(c => c.mastered).length;
}

async function renderTest() {
  if (testCards.length === 0 || totalMastered() === testCards.length) {
    renderTestComplete();
    return;
  }

  const wordIdx = pickNextTestWord();
  if (wordIdx === null) {
    renderTestComplete();
    return;
  }

  const qtype = decideQuestionType(wordIdx);
  testCurrentIdx = wordIdx;
  testHintLevel = 0;

  const res = await fetch(`/api/test/build/${LIST_ID}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ word_index: wordIdx, qtype, direction }),
  });
  testCurrentQ = await res.json();
  testAnswered = false;

  drawTestQuestion();
}

function drawTestQuestion() {
  const c = document.getElementById('content');
  const q = testCurrentQ;
  const card = testCards[testCurrentIdx];
  const mastered = totalMastered();
  const total = testCards.length;
  const stageLabel = q.type === 'multiple' ? 'Multiple choice' : 'Typing';
  const stageColor = q.type === 'multiple' ? 'var(--accent)' : 'var(--success)';

  let inner = `
    <div class="test-header">
      <div class="test-stage-badge" style="background: ${stageColor}; color: white;">${stageLabel}</div>
      <div class="score-panel" style="margin: 0;">
        <div class="score-item">Mastered <strong>${mastered}</strong> / <strong>${total}</strong></div>
        <div class="score-item">In rotation <strong>${testActive.length}</strong></div>
        <div class="score-item">Remaining <strong>${testPool.length + testActive.length}</strong></div>
      </div>
    </div>
    <div class="progress-bar"><div class="progress-fill" style="width: ${(mastered / total) * 100}%; background: ${stageColor};"></div></div>
  `;

  if (q.type === 'multiple') {
    inner += `
      <div class="quiz-area">
        <div class="quiz-prompt">Translate this ${q.q_label.toLowerCase()} word:</div>
        <div class="quiz-question">${escapeHTML(q.question)}</div>
        <div class="quiz-options">
          ${q.options.map(opt => `<button class="quiz-option" data-val="${escapeHTML(opt)}">${escapeHTML(opt)}</button>`).join('')}
        </div>
        <div class="quiz-feedback" id="feedback"></div>
        <div class="quiz-actions" id="actions" style="display:none;">
          <button class="btn-primary" id="nextQ">Next →</button>
        </div>
      </div>
    `;
  } else {
    const needsUmlauts = q.a_label === 'German';
    inner += `
      <div class="quiz-area">
        <div class="quiz-prompt">Type the ${q.a_label.toLowerCase()} translation:</div>
        <div class="quiz-question">${escapeHTML(q.question)}</div>
        <input type="text" class="quiz-input" id="answerInput" placeholder="Your answer..." autocomplete="off" autocapitalize="off" spellcheck="false" />
        ${needsUmlauts ? `
          <div class="umlaut-row">
            ${['ä','ö','ü','ß','Ä','Ö','Ü'].map(ch => `<button class="umlaut-btn" data-ch="${ch}">${ch}</button>`).join('')}
          </div>
        ` : ''}
        <div class="hint-display" id="hintDisplay"></div>
        <div class="quiz-feedback" id="feedback"></div>
        <div class="quiz-actions">
          <button class="btn-secondary" id="hintBtn">💡 Hint</button>
          <button class="btn-secondary" id="skipBtn">Skip</button>
          <button class="btn-primary" id="checkBtn">Check</button>
        </div>
      </div>
    `;
  }

  c.innerHTML = inner;

  if (q.type === 'multiple') {
    attachMCHandlers(q);
  } else {
    attachTypingHandlers(q);
  }
}

function attachMCHandlers(q) {
  document.querySelectorAll('.quiz-option').forEach(btn => {
    btn.addEventListener('click', () => {
      if (testAnswered) return;
      testAnswered = true;
      const chosen = btn.getAttribute('data-val');
      const isRight = chosen === q.answer;
      const card = testCards[testCurrentIdx];
      card.mc_done = true;
      card.mc_correct = isRight;

      document.querySelectorAll('.quiz-option').forEach(b => {
        b.disabled = true;
        if (b.getAttribute('data-val') === q.answer) b.classList.add('correct');
        else if (b === btn && !isRight) b.classList.add('incorrect');
      });

      const fb = document.getElementById('feedback');
      if (isRight) {
        fb.className = 'quiz-feedback show correct';
        fb.textContent = '✓ Correct!';
      } else {
        fb.className = 'quiz-feedback show incorrect';
        fb.textContent = `✗ The answer is: ${q.answer}`;
      }
      document.getElementById('actions').style.display = 'flex';
    });
  });

  document.getElementById('nextQ').addEventListener('click', () => {
    checkMastery();
    renderTest();
  });
}

function attachTypingHandlers(q) {
  const input = document.getElementById('answerInput');
  input.focus();

  document.querySelectorAll('.umlaut-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.preventDefault();
      const ch = btn.getAttribute('data-ch');
      const start = input.selectionStart;
      const end = input.selectionEnd;
      input.value = input.value.slice(0, start) + ch + input.value.slice(end);
      input.selectionStart = input.selectionEnd = start + ch.length;
      input.focus();
    });
  });

  document.getElementById('hintBtn').addEventListener('click', async () => {
    if (testAnswered) return;
    testHintLevel++;
    testCards[testCurrentIdx].hints_used = testHintLevel;
    const res = await fetch('/api/hint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: q.answer, level: testHintLevel }),
    });
    const data = await res.json();
    const hd = document.getElementById('hintDisplay');
    hd.textContent = data.hint;
    hd.classList.add('show');
    if (testHintLevel >= q.answer.trim().length + 1) {
      document.getElementById('hintBtn').disabled = true;
    }
  });

  async function check() {
    if (testAnswered) {
      checkMastery();
      renderTest();
      return;
    }
    const typed = input.value;
    if (!typed.trim()) return;

    const res = await fetch('/api/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ typed, correct: q.answer }),
    });
    const { correct: isRight } = await res.json();
    testAnswered = true;
    const card = testCards[testCurrentIdx];

    const fb = document.getElementById('feedback');
    if (isRight) {
      card.typing_correct = true;
      input.classList.add('correct');
      fb.className = 'quiz-feedback show correct';
      fb.textContent = testHintLevel > 0 ? '✓ Correct (hint used)' : '✓ Correct!';
    } else {
      card.mistakes++;
      input.classList.add('incorrect');
      fb.className = 'quiz-feedback show incorrect';
      fb.innerHTML = `✗ Correct answer: <strong>${escapeHTML(q.answer)}</strong>`;
    }
    input.disabled = true;
    document.getElementById('checkBtn').textContent = 'Next →';
    document.getElementById('skipBtn').style.display = 'none';
    document.getElementById('hintBtn').style.display = 'none';
  }

  document.getElementById('checkBtn').addEventListener('click', check);
  document.getElementById('skipBtn').addEventListener('click', () => {
    testAnswered = true;
    const card = testCards[testCurrentIdx];
    card.mistakes++;
    input.classList.add('incorrect');
    input.disabled = true;
    const fb = document.getElementById('feedback');
    fb.className = 'quiz-feedback show incorrect';
    fb.innerHTML = `Correct answer: <strong>${escapeHTML(q.answer)}</strong>`;
    document.getElementById('checkBtn').textContent = 'Next →';
    document.getElementById('skipBtn').style.display = 'none';
    document.getElementById('hintBtn').style.display = 'none';
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') check();
  });
}

function checkMastery() {
  const card = testCards[testCurrentIdx];
  if (card.mc_done && card.typing_correct && !card.mastered) {
    card.mastered = true;
    testActive = testActive.filter(i => i !== testCurrentIdx);
    if (testPool.length > 0) {
      const next = testPool.shift();
      testActive.push(next);
    }
  }
}

function renderTestComplete() {
  const total = testCards.length;
  const totalMistakes = testCards.reduce((s, c) => s + c.mistakes, 0);
  const mcCorrect = testCards.filter(c => c.mc_correct === true).length;
  const cleanLearners = testCards.filter(c => c.mistakes === 0 && c.hints_used === 0).length;

  const c = document.getElementById('content');
  c.innerHTML = `
    <div class="complete-screen">
      <h2>All ${total} words mastered! 🎉</h2>
      <p style="color: var(--text-muted); margin: 0;">You finished the adaptive test.</p>

      <div class="complete-stats">
        <div class="complete-stat">
          <div class="complete-stat-value">${cleanLearners}</div>
          <div class="complete-stat-label">First try</div>
        </div>
        <div class="complete-stat">
          <div class="complete-stat-value" style="color: var(--accent);">${mcCorrect} / ${total}</div>
          <div class="complete-stat-label">MC correct</div>
        </div>
        <div class="complete-stat">
          <div class="complete-stat-value" style="color: var(--danger-dark);">${totalMistakes}</div>
          <div class="complete-stat-label">Total slips</div>
        </div>
      </div>

      ${totalMistakes > 0 ? `
        <details class="missed-list">
          <summary>Words that gave you trouble</summary>
          <div class="missed-items">
            ${testCards
              .filter(c => c.mistakes > 0 || c.hints_used > 0)
              .sort((a, b) => b.mistakes - a.mistakes)
              .map(c => {
                const w = WORDS[c.index];
                const tags = [];
                if (c.mistakes > 0) tags.push(`${c.mistakes} miss${c.mistakes > 1 ? 'es' : ''}`);
                if (c.hints_used > 0) tags.push(`hint`);
                if (c.mc_correct === false) tags.push(`MC wrong`);
                return `<div class="missed-item"><strong>${escapeHTML(w.de)}</strong> → ${escapeHTML(w.en)} <span style="color: var(--text-muted); font-size: 12px;">(${tags.join(', ')})</span></div>`;
              }).join('')}
          </div>
        </details>
      ` : ''}

      <button class="btn-primary" id="restartTest">Take test again</button>
    </div>
  `;
  document.getElementById('restartTest').addEventListener('click', async () => {
    setupTest();
    await renderTest();
  });
}