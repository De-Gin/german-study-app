
async function setupQuiz(qtype) {
  quizIndex = 0;
  quizScore = { correct: 0, wrong: 0 };
  quizAnswered = false;
  const res = await fetch(`/api/quiz/${LIST_ID}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ direction, qtype }),
  });
  const data = await res.json();
  quizQuestions = data.questions;
}


function renderMultipleChoice() {
  const c = document.getElementById('content');
  if (quizIndex >= quizQuestions.length) {
    renderQuizComplete('Multiple choice', quizScore.correct, quizQuestions.length, 'multiple');
    return;
  }
  const q = quizQuestions[quizIndex];

  c.innerHTML = `
    <div class="score-panel">
      <div class="score-item">Question <strong>${quizIndex + 1}</strong> of <strong>${quizQuestions.length}</strong></div>
      <div class="score-item">✓ <strong style="color: var(--success-dark);">${quizScore.correct}</strong></div>
      <div class="score-item">✗ <strong style="color: var(--danger-dark);">${quizScore.wrong}</strong></div>
    </div>
    <div class="progress-bar"><div class="progress-fill" style="width: ${(quizIndex / quizQuestions.length) * 100}%"></div></div>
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

  document.querySelectorAll('.quiz-option').forEach(btn => {
    btn.addEventListener('click', () => {
      if (quizAnswered) return;
      quizAnswered = true;
      const chosen = btn.getAttribute('data-val');
      const isRight = chosen === q.answer;

      document.querySelectorAll('.quiz-option').forEach(b => {
        b.disabled = true;
        if (b.getAttribute('data-val') === q.answer) b.classList.add('correct');
        else if (b === btn && !isRight) b.classList.add('incorrect');
      });

      const fb = document.getElementById('feedback');
      if (isRight) {
        quizScore.correct++;
        fb.className = 'quiz-feedback show correct';
        fb.textContent = '✓ Correct!';
      } else {
        quizScore.wrong++;
        fb.className = 'quiz-feedback show incorrect';
        fb.textContent = `✗ The answer is: ${q.answer}`;
      }
      document.getElementById('actions').style.display = 'flex';
    });
  });

  document.getElementById('nextQ').addEventListener('click', () => {
    quizIndex++;
    quizAnswered = false;
    renderMultipleChoice();
  });
}

function renderTyping() {
  const c = document.getElementById('content');
  if (quizIndex >= quizQuestions.length) {
    renderQuizComplete('Typing', quizScore.correct, quizQuestions.length, 'typing');
    return;
  }
  const q = quizQuestions[quizIndex];
  quizHintLevel = 0;
  const needsUmlauts = q.a_label === 'German';

  c.innerHTML = `
    <div class="score-panel">
      <div class="score-item">Question <strong>${quizIndex + 1}</strong> of <strong>${quizQuestions.length}</strong></div>
      <div class="score-item">✓ <strong style="color: var(--success-dark);">${quizScore.correct}</strong></div>
      <div class="score-item">✗ <strong style="color: var(--danger-dark);">${quizScore.wrong}</strong></div>
    </div>
    <div class="progress-bar"><div class="progress-fill" style="width: ${(quizIndex / quizQuestions.length) * 100}%"></div></div>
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
    if (quizAnswered) return;
    quizHintLevel++;
    const res = await fetch('/api/hint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer: q.answer, level: quizHintLevel }),
    });
    const data = await res.json();
    const hd = document.getElementById('hintDisplay');
    hd.textContent = data.hint;
    hd.classList.add('show');
    if (quizHintLevel >= q.answer.trim().length + 1) {
      document.getElementById('hintBtn').disabled = true;
    }
  });

  async function check() {
    if (quizAnswered) {
      quizIndex++;
      quizAnswered = false;
      renderTyping();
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
    quizAnswered = true;

    const fb = document.getElementById('feedback');
    if (isRight) {
      quizScore.correct++;
      input.classList.add('correct');
      fb.className = 'quiz-feedback show correct';
      fb.textContent = quizHintLevel > 0 ? '✓ Correct (hint used)' : '✓ Correct!';
    } else {
      quizScore.wrong++;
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
    quizScore.wrong++;
    quizAnswered = true;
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


function renderQuizComplete(modeName, correct, total, qtype) {
  const pct = Math.round((correct / total) * 100);
  const c = document.getElementById('content');
  c.innerHTML = `
    <div class="complete-screen">
      <h2>${modeName} complete</h2>
      <p style="color: var(--text-muted); margin: 0;">You got ${correct} out of ${total} right.</p>
      <div class="complete-stats">
        <div class="complete-stat">
          <div class="complete-stat-value">${pct}%</div>
          <div class="complete-stat-label">Score</div>
        </div>
        <div class="complete-stat">
          <div class="complete-stat-value" style="color: var(--success-dark);">${correct}</div>
          <div class="complete-stat-label">Correct</div>
        </div>
        <div class="complete-stat">
          <div class="complete-stat-value" style="color: var(--danger-dark);">${total - correct}</div>
          <div class="complete-stat-label">Missed</div>
        </div>
      </div>
      <button class="btn-primary" id="restartQuiz">Try again</button>
    </div>
  `;
  document.getElementById('restartQuiz').addEventListener('click', async () => {
    await setupQuiz(qtype);
    if (qtype === 'multiple') renderMultipleChoice();
    else renderTyping();
  });
}