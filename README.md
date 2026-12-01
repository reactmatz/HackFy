# MantisQuiz

Flashcards with spaced repetition. Import a quiz as JSON, study it with Leitner-box
scheduling, take notes per card, and track what you've mastered — all in the browser,
no account and no backend. Progress lives in `localStorage`.

Lifted out of the quiz feature of the Junio.r desktop app and rebuilt as a standalone
web app.

## Features

- **Two card types** — flip cards (question → answer) and multiple-choice.
- **Spaced repetition** — Leitner boxes 1–5; a right answer moves a card up and pushes
  its next review further out (1 → 3 → 7 → 14 → 30 days), a wrong answer sends it back
  to box 1 and due now. A card reaches "mastered" at box 4+.
- **Study modes** — review what's due, run the whole deck, or drill only the cards you've
  missed.
- **Per-card notes** with a small Markdown renderer and syntax highlighting.
- **Import / export** decks as plain JSON; re-importing a deck keeps the progress of cards
  that kept their id.
- **Markdown in cards** — code fences, tables, lists, inline code.

Everything is stored locally in the browser (`mantis.decks`, `mantis.progress`,
`mantis.notes`), so your decks and progress stay on your machine and never leave it.

## Quiz format

A quiz is a JSON file:

```json
{
  "title": "HTTP status codes",
  "description": "The ones worth knowing by heart",
  "tags": ["web", "http"],
  "cards": [
    { "type": "flip", "front": "What does 404 mean?", "back": "Not Found" },
    {
      "type": "choice",
      "front": "Which status is 'Too Many Requests'?",
      "options": ["429", "418", "409"],
      "answer": 0,
      "explanation": "429 is rate limiting."
    }
  ]
}
```

- `type` is `flip` or `choice`; omit it and it's inferred (2+ `options` → choice).
- A choice card needs 2–6 `options` and an `answer` (0-based index, the option text, or a
  letter). A flip card needs a `back`.
- `topic` and `explanation` are optional on any card.

See [`docs/quiz-format.md`](docs/quiz-format.md) for the full spec and
[`docs/ai-quiz-instructions.md`](docs/ai-quiz-instructions.md) for a prompt that gets an AI
to generate a well-formed deck.

## Development

```bash
npm install
npm run dev      # start Vite dev server
npm run build    # type-check and build to dist/
npm run preview  # serve the production build
```

Stack: React 19, Vite 7, TypeScript, Tailwind CSS v4.

## Deploy

The build is fully static (`base: "./"` in `vite.config.ts`), so `dist/` can be served from
anywhere — GitHub Pages, Netlify, or any static host. A GitHub Actions workflow that
publishes to Pages on every push to `main` is included in
[`.github/workflows/pages.yml`](.github/workflows/pages.yml).
