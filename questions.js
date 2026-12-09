<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#17132e">
  <title>BrainDash</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: #17132e;
      color: #fff;
      font: 1rem/1.5 system-ui, sans-serif;
    }
    main { width: min(100% - 2rem, 36rem); margin: 2rem auto; }
    h1, h2 { line-height: 1.15; }
    h1 { margin: 0 0 .5rem; font-size: clamp(2.5rem, 10vw, 4rem); }
    h2 { margin-top: 0; }
    .panel {
      background: #292243;
      border: 1px solid #544971;
      border-radius: 1.25rem;
      padding: 1.25rem;
      margin: 1rem 0;
    }
    label { display: block; margin: .8rem 0 .25rem; font-weight: 700; }
    button, input, select, textarea { font: inherit; }
    button, input, select, textarea {
      border: 1px solid #776895;
      border-radius: .65rem;
      padding: .65rem .85rem;
    }
    input, select, textarea { width: 100%; background: #17132e; color: white; }
    button {
      min-height: 2.75rem;
      background: #d9caff;
      color: #17132e;
      cursor: pointer;
      font-weight: 750;
    }
    button:disabled { opacity: .55; cursor: default; }
    button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible {
      outline: 3px solid #e1fa9d;
      outline-offset: 3px;
    }
    [hidden] { display: none !important; }
    .primary { background: #e1fa9d; }
    .actions, #game-board { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: 1rem; }
    #answers button { display: block; width: 100%; margin: .5rem 0; text-align: left; }
    #timer { font-weight: 800; color: #e1fa9d; font-variant-numeric: tabular-nums; }
    .round-top { display: flex; gap: 1rem; justify-content: space-between; }
    .muted { color: #ded4f5; }
    #review li { margin-bottom: .7rem; overflow-wrap: anywhere; }
  </style>
  <script src="questions.js" defer></script>
</head>
<body>
  <main>
    <header>
      <h1>BrainDash</h1>
      <p class="muted">Pick a quiz. Make it a game.</p>
    </header>

    <section id="home" class="panel">
      <h2>Play Solo</h2>
      <form id="start-form">
        <label for="quiz-picker">Quiz</label>
        <select id="quiz-picker"></select>

        <label for="game-picker">Game mode</label>
        <select id="game-picker">
          <option value="classic">Classic Quiz</option>
          <option value="island">Island Builder</option>
          <option value="dig">Treasure Dig</option>
        </select>

        <div class="actions">
          <button class="primary" type="submit">Start round</button>
          <button type="button" id="open-builder">Make a quiz</button>
        </div>
      </form>
    </section>

    <section id="builder" class="panel" hidden>
      <h2>Make a quiz</h2>
      <label for="quiz-title">Quiz name</label>
      <input id="quiz-title" maxlength="70" placeholder="Example: Grade 9 Math Review">

      <form id="question-form">
        <label for="question-type">Question type</label>
        <select id="question-type">
          <option value="choice">Multiple choice</option>
          <option value="written">Written answer</option>
        </select>

        <label for="prompt">Question</label>
        <input id="prompt" required maxlength="240">

        <div id="choice-fields">
          <label for="choice-1">Correct answer</label>
          <input id="choice-1" maxlength="140">
          <label for="choice-2">Other answer</label>
          <input id="choice-2" maxlength="140">
          <label for="choice-3">Other answer</label>
          <input id="choice-3" maxlength="140">
        </div>

        <div id="written-fields" hidden>
          <label for="sample">Sample answer</label>
          <textarea id="sample" rows="3" maxlength="600"></textarea>
        </div>

        <label for="seconds">Time limit in seconds</label>
        <input id="seconds" type="number" min="5" max="900">
        <p class="muted">Leave blank for 50 seconds or 2 minutes, depending on the question type.</p>
        <button type="submit">Add question</button>
      </form>

      <ol id="draft-questions"></ol>
      <p id="builder-status" role="status"></p>
      <div class="actions">
        <button class="primary" type="button" id="save-quiz">Save quiz</button>
        <button type="button" id="close-builder">Back</button>
      </div>
    </section>

    <section id="round" class="panel" hidden>
      <div class="round-top">
        <span id="progress"></span>
        <span id="timer" role="timer"></span>
      </div>
      <h2 id="question" tabindex="-1"></h2>
      <div id="answers"></div>
      <div id="feedback" role="status"></div>
      <div class="actions">
        <button class="primary" id="next" type="button" hidden>Next question</button>
      </div>

      <div id="game" hidden>
        <p id="game-score" role="status"></p>
        <div id="game-board"></div>
      </div>
    </section>

    <section id="results" class="panel" hidden>
      <h2 id="result-title" tabindex="-1">Round complete</h2>
      <p id="score"></p>
      <p id="final-game-score"></p>
      <h3>Answer review</h3>
      <ol id="review"></ol>
      <div class="actions">
        <button class="primary" id="retry" type="button">Retry missed questions</button>
        <button id="home-button" type="button">Back to lobby</button>
      </div>
    </section>
  </main>

  <script>
    document.addEventListener("DOMContentLoaded", () => {
      const get = id => document.getElementById(id);
      const storageKey = "braindash-custom-quizzes-v1";
      const draft = [];
      const buildings = [
        { name: "Garden", cost: 1, points: 1 },
        { name: "Cabin", cost: 2, points: 3 },
        { name: "Lighthouse", cost: 3, points: 6 }
      ];

      let customQuizzes = [];
      let round;
      let timer;

      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
        if (Array.isArray(saved)) customQuizzes = saved;
      } catch {
        // Play can continue if the browser disables storage.
      }

      function show(screen) {
        for (const id of ["home", "builder", "round", "results"]) {
          get(id).hidden = id !== screen;
        }
      }

      function makeButton(text, action) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = text;
        button.onclick = action;
        return button;
      }

      function paragraph(text) {
        const line = document.createElement("p");
        line.textContent = text;
        return line;
      }

      function shuffle(items) {
        const copy = [...items];
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      }

      function fillQuizPicker(selected) {
        const quizzes = [...STARTER_QUIZZES, ...customQuizzes];
        const options = quizzes.map(quiz => {
          return new Option(`${quiz.title} · ${quiz.category}`, quiz.id);
        });
        get("quiz-picker").replaceChildren(...options);
        if (selected) get("quiz-picker").value = selected;
      }

      function startRound(quiz, mode, questions = quiz.questions) {
        clearInterval(timer);
        round = {
          quiz, mode, questions, index: 0, history: [],
          tokens: 0, gamePoints: 0, used: new Set(),
          gems: shuffle([1, 2, 2, 3, 4, 5])
        };
        show("round");
        renderGame();
        showQuestion();
      }

      function showQuestion() {
        const question = round.questions[round.index];
        round.question = question;
        round.locked = false;
        round.deadline = Date.now() +
          (question.seconds ?? DEFAULT_QUESTION_SECONDS[question.type]) * 1000;

        get("progress").textContent =
          `Question ${round.index + 1} of ${round.questions.length}`;
        get("question").textContent = question.prompt;
        get("feedback").replaceChildren();
        get("next").hidden = true;
        const answers = get("answers");
        answers.replaceChildren();

        if (question.type === "choice") {
          for (const option of shuffle(question.options)) {
            answers.append(makeButton(option, () => finishAnswer(option)));
          }
        } else {
          const input = document.createElement("textarea");
          input.rows = 4;
          input.maxLength = 1500;
          input.placeholder = "Type your answer";
          input.setAttribute("aria-label", "Your written answer");
          answers.append(input, makeButton("Submit answer", () => {
            if (input.value.trim()) finishAnswer(input.value.trim());
          }));
        }

        get("question").focus();
        renderTimer();
        timer = setInterval(renderTimer, 200);
      }

      function renderTimer() {
        const seconds = Math.max(0, Math.ceil((round.deadline - Date.now()) / 1000));
        get("timer").textContent =
          `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
        if (seconds === 0) finishAnswer();
      }

      function finishAnswer(answer = "") {
        if (round.locked) return;
        round.locked = true;
        clearInterval(timer);

        const expired = Date.now() >= round.deadline;
        const question = round.question;
        const feedback = get("feedback");
        get("answers").replaceChildren();

        if (expired) {
          answer = "";
          get("timer").textContent = "0:00";
          feedback.append(paragraph("Time’s up!"));
        }

        if (question.type === "choice") {
          const solution = question.options[question.correctIndex];
          const correct = answer === solution;
          if (!expired) feedback.append(paragraph(correct ? "Correct!" : "Good try."));
          feedback.append(paragraph(`Answer: ${solution}`));
          if (question.explanation) feedback.append(paragraph(question.explanation));
          recordAnswer(answer, correct);
          return;
        }

        if (answer) feedback.append(paragraph(`You wrote: ${answer}`));
        feedback.append(paragraph(`Sample answer: ${question.sampleAnswer}`));
        if (!answer) {
          recordAnswer("", false);
          return;
        }

        const matches = makeButton("Mine matches", () => selfCheck(true));
        const practice = makeButton("I need more practice", () => selfCheck(false));

        function selfCheck(correct) {
          matches.remove();
          practice.remove();
          recordAnswer(answer, correct);
        }

        feedback.append(matches, " ", practice);
        matches.focus();
      }

      function recordAnswer(answer, correct) {
        round.history.push({ question: round.question, answer, correct });
        if (correct && round.mode !== "classic") {
          round.tokens++;
          renderGame();
        }

        const next = get("next");
        next.textContent = round.index === round.questions.length - 1
          ? "See score"
          : "Next question";
        next.hidden = false;
        next.focus();
      }

      function renderGame() {
        get("game").hidden = round.mode === "classic";
        if (round.mode === "classic") return;

        const island = round.mode === "island";
        const items = island ? buildings : round.gems.map((points, index) => ({
          name: `Plot ${index + 1}`, cost: 1, points
        }));

        get("game-score").textContent =
          `${round.tokens} ${island ? "coins" : "digs"} · ${round.gamePoints} game points`;

        const tiles = items.map((item, index) => {
          const used = round.used.has(index);
          const label = used
            ? `${item.name} · +${item.points} points`
            : island ? `${item.name} · ${item.cost} coin${item.cost === 1 ? "" : "s"}` : item.name;
          const tile = makeButton(label, () => {
            if (round.used.has(index) || round.tokens < item.cost) return;
            round.used.add(index);
            round.tokens -= item.cost;
            round.gamePoints += item.points;
            renderGame();
            const nextTile = get("game-board").querySelector("button:not(:disabled)");
            (nextTile || (get("next").hidden ? get("question") : get("next"))).focus();
          });
          tile.disabled = used || round.tokens < item.cost;
          return tile;
        });

        get("game-board").replaceChildren(...tiles);
      }

      function showResults() {
        const correct = round.history.filter(entry => entry.correct).length;
        get("score").textContent = `${correct} out of ${round.questions.length} correct`;
        get("final-game-score").textContent = round.mode === "classic"
          ? ""
          : `${round.gamePoints} game points`;
        get("retry").hidden = correct === round.questions.length;

        const review = round.history.map(({ question, answer, correct }) => {
          const item = document.createElement("li");
          const heading = document.createElement("strong");
          heading.textContent = `${correct ? "Correct" : "Review"} · ${question.prompt}`;
          const solution = question.type === "choice"
            ? question.options[question.correctIndex]
            : question.sampleAnswer;
          item.append(heading, paragraph(`Your answer: ${answer || "Skipped"}`),
            paragraph(`Answer: ${solution}`));
          return item;
        });

        get("review").replaceChildren(...review);
        show("results");
        get("result-title").focus();
      }

      get("start-form").onsubmit = event => {
        event.preventDefault();
        const quiz = [...STARTER_QUIZZES, ...customQuizzes]
          .find(item => item.id === get("quiz-picker").value);
        if (quiz) startRound(quiz, get("game-picker").value);
      };

      get("next").onclick = () => {
        if (round.index === round.questions.length - 1) {
          showResults();
        } else {
          round.index++;
          showQuestion();
        }
      };

      get("retry").onclick = () => {
        const missed = round.history.filter(entry => !entry.correct)
          .map(entry => entry.question);
        startRound(round.quiz, round.mode, missed);
      };

      get("home-button").onclick = () => show("home");
      get("open-builder").onclick = () => show("builder");
      get("close-builder").onclick = () => show("home");

      function updateQuestionFields() {
        const written = get("question-type").value === "written";
        get("choice-fields").hidden = written;
        get("written-fields").hidden = !written;
      }

      function showDraft() {
        const items = draft.map(question => {
          const item = document.createElement("li");
          item.textContent = question.prompt;
          return item;
        });
        get("draft-questions").replaceChildren(...items);
      }

      get("question-type").onchange = updateQuestionFields;

      get("question-form").onsubmit = event => {
        event.preventDefault();
        const status = get("builder-status");
        const type = get("question-type").value;
        const prompt = get("prompt").value.trim();
        const seconds = get("seconds").valueAsNumber;

        if (!prompt) {
          status.textContent = "Write a question first.";
          return;
        }

        const question = { type, prompt };
        if (Number.isFinite(seconds)) question.seconds = seconds;

        if (type === "choice") {
          const options = ["choice-1", "choice-2", "choice-3"]
            .map(id => get(id).value.trim());
          if (options.some(option => !option) ||
              new Set(options.map(option => option.toLowerCase())).size !== 3) {
            status.textContent = "Enter three different answer choices.";
            return;
          }
          question.options = options;
          question.correctIndex = 0;
        } else {
          question.sampleAnswer = get("sample").value.trim();
          if (!question.sampleAnswer) {
            status.textContent = "Add a sample answer so players can check their response.";
            return;
          }
        }

        draft.push(question);
        event.currentTarget.reset();
        get("question-type").value = type;
        updateQuestionFields();
        showDraft();
        status.textContent = `${draft.length} question${draft.length === 1 ? "" : "s"} added.`;
        get("prompt").focus();
      };

      get("save-quiz").onclick = () => {
        const title = get("quiz-title").value.trim();
        if (!title || !draft.length) {
          get("builder-status").textContent = "Enter a quiz name and add at least one question.";
          return;
        }

        const quiz = {
          id: `custom-${Date.now()}-${customQuizzes.length}`,
          title,
          category: "My quizzes",
          questions: [...draft]
        };
        customQuizzes.push(quiz);

        try {
          localStorage.setItem(storageKey, JSON.stringify(customQuizzes));
        } catch {
          alert("Your quiz is ready to play. This browser could only save it for this session.");
        }

        draft.length = 0;
        get("quiz-title").value = "";
        get("builder-status").textContent = "";
        showDraft();
        fillQuizPicker(quiz.id);
        show("home");
      };

      fillQuizPicker();
      updateQuestionFields();
    });
  </script>
</body>
</html>
