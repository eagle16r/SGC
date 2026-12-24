const restoredAttempt = MoodleShell.getState().quizAttempt;
let qAnswers = restoredAttempt && restoredAttempt.answers ? restoredAttempt.answers : {};
let qFlags = restoredAttempt && restoredAttempt.flags ? restoredAttempt.flags : {};
let qSubmitted = Boolean(restoredAttempt && restoredAttempt.submitted);
let qStartTime = restoredAttempt && restoredAttempt.startTime ? new Date(restoredAttempt.startTime) : new Date();
let qEndTime = restoredAttempt && restoredAttempt.endTime ? new Date(restoredAttempt.endTime) : null;
let qIndex = restoredAttempt && Number.isInteger(restoredAttempt.activeQuestion) ? restoredAttempt.activeQuestion : 0;
const isResultPage = document.body.dataset.page === 'quiz-result';

function saveAttempt() {
  MoodleShell.updateState({ quizAttempt: {
    answers: qAnswers, flags: qFlags, submitted: qSubmitted,
    activeQuestion: qIndex, startTime: qStartTime.toISOString(), endTime: qEndTime ? qEndTime.toISOString() : null
  } });
}

const QUIZ = [
  { q: "Куда накладывается жгут CAT при сильном кровотечении из конечности?", opts: ["Прямо на рану","Выше раны (ближе к сердцу)","Ниже раны","Поверх сустава"], a: 1, exp: "Жгут CAT накладывается выше раны (не на сустав) до полной остановки кровотечения." },
  { q: "Какие зоны категорически НЕЛЬЗЯ тампонировать?", opts: ["Плечо и бедро","Голень и предплечье","Грудь, живот, глаз, полость черепа","Ладонь и стопу"], a: 2, exp: "Тампонада запрещена для полостей (грудь, живот, череп) и глаза." },
  { q: "Можно ли ослаблять или снимать жгут самостоятельно, если прошло 40 минут?", opts: ["Да, на 5 минут","Нет, только медработник","Да, если кровь остановилась","Да, при сильной боли"], a: 1, exp: "Оставляйте жгут на виду, запишите время и не снимайте его самостоятельно." },
  { q: "Куда наносить хлоргексидин при обработке небольшой раны?", opts: ["Обильно залить внутрь","Только на кожу вокруг раны","Смешать со спиртом","Не использовать вообще"], a: 1, exp: "Хлоргексидин наносится только на кожу вокруг раны, саму рану промывают водой или физраствором." },
  { q: "Сколько минут нужно охлаждать свежий ожог прохладной проточной водой?", opts: ["3–5 минут","10 минут","20 минут","1 час"], a: 2, exp: "Охлаждение проточной водой в течение 20 минут — главное действие при ожоге." },
  { q: "Что ЗАПРЕЩЕНО делать при ожоге?", opts: ["Снять украшения","Охлаждать водой","Наносить лёд, масло, крем и вскрывать пузыри","Свободно накрыть повязкой"], a: 2, exp: "Лёд, масло, крем и вскрытие пузырей ухудшают ожог и повышают риск инфекции." },
  { q: "Что делать, если после наложения шины Крамера пальцы побледнели или онемели?", opts: ["Затянуть бинт туже","Ослабить бинт","Ничего не менять","Снять шину и вправить кость"], a: 1, exp: "Побледнение или онемение пальцев означает нарушение кровообращения — нужно ослабить бинт." },
  { q: "На сколько минут и как прикладывают холодовой пакет при ушибе?", opts: ["30 мин прямо на кожу","15 мин только через ткань","5 мин через плёнку","На всю ночь"], a: 1, exp: "Холод прикладывают на 15 минут и обязательно через ткань." },
  { q: "Кто может накладывать воротник Шанца при травме шеи?", opts: ["Любой прохожий","Сам пострадавший","Только обученные люди","Запрещено всем"], a: 2, exp: "При подозрении на травму шеи не двигайте пострадавшего; воротник Шанца накладывает только обученный." },
  { q: "Почему в базовом наборе проекта нет лекарственных препаратов?", opts: ["Они дорогие","Применение без назначения врача может навредить","Нет места в сумке","Запрещено законом для всех"], a: 1, exp: "В базовый набор первой помощи входят только медицинские изделия без лекарств." },
  { q: "Какая правильная частота нажатий на грудную клетку при СЛР?", opts: ["60–80 в минуту","80–90 в минуту","100–120 в минуту","140–160 в минуту"], a: 2, exp: "Оптимальная частота компрессий при СЛР — 100–120 нажатий в минуту." },
  { q: "Какая глубина нажатий на центр груди при СЛР у взрослого?", opts: ["2–3 см","5–6 см","8–10 см","1–2 см"], a: 1, exp: "При СЛР выполняют 30 нажатий на центр груди глубиной 5–6 см." }
];

if (!isResultPage) {
  if (qSubmitted) {
    qAnswers = {};
    qFlags = {};
    qSubmitted = false;
    qStartTime = new Date();
    qEndTime = null;
  }
  qIndex = 0;
  if (!restoredAttempt || restoredAttempt.submitted) MoodleShell.recordQuizAttempt();
  saveAttempt();
}

function toggleFlag(idx) {
  qFlags[idx] = !qFlags[idx];
  const btn = document.getElementById('flag-' + idx);
  if (btn) { btn.classList.toggle('flagged', qFlags[idx]); btn.textContent = qFlags[idx] ? '⚑ Отмечен' : '⚐ Отметить вопрос'; }
  saveAttempt();
}
function selectMoodleAnswer(qi, oi) {
  if (qSubmitted) return;
  qAnswers[qi] = oi;
  const st = document.getElementById('qstate-' + qi);
  if (st) st.textContent = 'Ответ сохранён';
  saveAttempt();
}
function finishMoodleQuiz() {
  if (qIndex !== QUIZ.length - 1 || qSubmitted) return;
  qSubmitted = true; qEndTime = new Date();
  let sc = 0; QUIZ.forEach((it, ix) => { if (qAnswers[ix] === it.a) sc++; });
  const percentage = (sc / QUIZ.length) * 100;
  MoodleShell.updateState({ quizResult: { score: sc, total: QUIZ.length, percentage, finishedAt: qEndTime.toISOString() } });
  MoodleShell.recordQuizResult(percentage);
  MoodleShell.awardQuizXp(qEndTime.toISOString());
  saveAttempt();
  window.location.href = 'quiz-result.html';
}
function previousMoodleQuestion() {
  if (qIndex > 0) {
    qIndex--;
    saveAttempt();
    renderQuiz();
  }
}
function nextMoodleQuestion() {
  if (qIndex < QUIZ.length - 1) {
    qIndex++;
    saveAttempt();
    renderQuiz();
  } else {
    finishMoodleQuiz();
  }
}
function restartMoodleQuiz() {
  qAnswers = {};
  qFlags = {};
  qSubmitted = false;
  qIndex = 0;
  qStartTime = new Date();
  qEndTime = null;
  MoodleShell.recordQuizAttempt();
  saveAttempt();
  window.location.href = 'quiz.html';
}

function renderQuiz() {
  const box = document.getElementById('quiz-box'); if (!box) return;
  const result = MoodleShell.getState().quizResult;
  if (isResultPage) {
    if (!qSubmitted || !result) {
      window.location.replace('quiz.html');
      return;
    }
    box.innerHTML = `<table class="moodle-summary-table"><tr><th>Состояние</th><td>Тест завершён</td></tr><tr><th>Результат</th><td>${result.score} из ${result.total}</td></tr><tr><th>Оценка</th><td><b>${result.percentage.toFixed(2).replace('.', ',')}</b> из 100,00</td></tr><tr><th>Завершён</th><td>${new Date(result.finishedAt).toLocaleString('ru-RU')}</td></tr></table><p class="grade-note">Результат сохранён и синхронизирован со страницей «Оценки».</p><div class="btn-row"><button class="btn btn-olive" onclick="restartMoodleQuiz()">Пройти тест заново</button><a class="btn btn-light" href="grades.html">Перейти к оценкам</a></div>`;
    return;
  }

  const item = QUIZ[qIndex];
  const answer = qAnswers[qIndex];
  const optsHtml = item.opts.map((option, optionIndex) =>
    `<label class="moodle-ans-label"><input type="radio" name="mq-${qIndex}" ${answer === optionIndex ? 'checked' : ''} onchange="selectMoodleAnswer(${qIndex},${optionIndex})"><span>${optionIndex + 1}. ${option}</span></label>`
  ).join('');
  const questionStates = QUIZ.map((_, index) =>
    `<span class="quiz-step ${index === qIndex ? 'current' : ''} ${qAnswers[index] !== undefined ? 'answered' : ''}" aria-label="Вопрос ${index + 1}${qAnswers[index] !== undefined ? ', ответ сохранён' : ''}"></span>`
  ).join('');
  box.innerHTML = `<div class="quiz-progress" aria-label="Ход теста">${questionStates}</div><p class="quiz-page-count">Вопрос ${qIndex + 1} из ${QUIZ.length}</p><div class="moodle-que"><div class="moodle-info"><div class="qno">Вопрос ${qIndex + 1}</div><div id="qstate-${qIndex}">${answer !== undefined ? 'Ответ сохранён' : 'Пока нет ответа'}</div><div>Балл: 1,00</div><button type="button" class="moodle-flag-btn ${qFlags[qIndex] ? 'flagged' : ''}" id="flag-${qIndex}" onclick="toggleFlag(${qIndex})">${qFlags[qIndex] ? '⚑ Отмечен' : '⚐ Отметить вопрос'}</button></div><div class="moodle-content"><div class="moodle-formulation"><div style="font-weight:600;margin-bottom:8px;">${item.q}</div><div style="font-size:12.5px;margin-bottom:6px;">Выберите один ответ:</div>${optsHtml}</div></div></div><div class="quiz-navigation"><button class="btn btn-light" type="button" onclick="previousMoodleQuestion()" ${qIndex === 0 ? 'disabled' : ''}>Назад</button><button class="btn btn-olive" type="button" onclick="nextMoodleQuestion()">${qIndex === QUIZ.length - 1 ? 'Завершить тест' : 'Следующий вопрос'}</button></div>`;
}

renderQuiz();
