# Panda Tracking App

A fast, independent frontend for our internal time tracking system. Built for power users who want speed, data hygiene, and keyboard-centric navigation.

> "I got tired of the limited UI in the official app. I wanted to audit my entries, fix mistakes quickly, and track time without touching the mouse. So I built this."

## Why use this?

This app connects directly to the official Solitions REST API but offers a significantly faster interface. It allows for bulk auditing, quick keyboard navigation, and unique features like "To-Do" entries that the official app doesn't support.

## Key Features

### 🚀 Productivity & Speed

- **Keyboard Shortcuts**: Navigate the calendar and entries without the mouse.
  - `j`/`k` or Up/Down arrows to move between days and entries; `g`/`G` jumps to the first/last item.
  - `a` creates an entry, `t` creates a To-Do, and `T` jumps to today.
  - In Entry Mode, `e` edits and `r` removes the selected entry.
  - `Ctrl+C` copies, `Ctrl+X` cuts/moves, and `Ctrl+V` pastes an entry across days.
  - For today's selected entry in Entry Mode, `s` toggles its timer, `x` stops and logs it, and `d` discards it. Use the entry's More actions menu for previous days.
- **Smart "To-Do" Hacking**: Create entries with `0ms` duration. They act as a to-do list right inside your calendar. When you are ready, just add time to them.
- **Entry Timers**: Run timers on multiple logged entries or To-Dos at once. Pause/resume, stop to add elapsed time rounded to the nearest 30 minutes (minimum 30 minutes), or discard a timer without logging its time.
- **Quick Edits**: Adjust time in 30-minute chunks with one click, or edit descriptions instantly.

### 📊 Data Hygiene & Stats

- **Smart Tagging (Hashtags)**: Add hashtags (e.g., `#api`, `#meeting`) to your entry descriptions.
- **Missing Hours Notice**: See the hours below your expected-to-date target and jump directly to days that need attention.
- **Advanced Filtering**: 
  - Filter by **Project**.
  - Filter by **Hashtag/Label**.
  - Filter by **Missing Hours**.
- **Live Stats**: Real-time calculation of daily hours, monthly progress, and project breakdown.

### 🎨 UI & UX

- **Focus Mode (Pomodoro)**: Integrated timer (default 50m) with browser tab notifications/blinking to keep you on track.
- **Dark/Light Mode**: Follows your system theme until you choose a theme manually; your choice is saved in this browser.
- **Visual Feedback**:
  - Interactive Calendar with clear markers for holidays and leave days.
  - Optionally enable Argentina public holidays in Settings; they are loaded from the [ArgentinaDatos API](https://api.argentinadatos.com/).
  - Charts for viewing time distribution by Scope and Project.

### 📋 Sprint planning

- **One move to plan**: Drag a task, or a whole selection, onto a developer to assign it and move it to To Do. Drag it back to return it to the backlog. Undo reverses any change.
- **Load by developer**: Points and hours next to the minimum, their average of the last three sprints and what they still have to finish.
- **Quick estimates**: Set complexity, priority, labels and package from the list, for one task or many. With shortcuts on, estimate and assign without the mouse.
- **Task panel**: Description, notes and reviews next to the board. Edit descriptions as Markdown, with optional Vim keys.
- **History**: Points of past sprints, by developer and in total. Go back in time, or show more than eight at once.
- **Release of each task**: Worked out from the board, since Solutions only links tasks once released. Tasks below a release card belong to it; To Do tasks above the planned sprint's card belong to the sprint in progress.

## Tech Stack

- **Core**: React 19, TypeScript, Vite
- **State**: TanStack Query for data from Solutions, Zustand for preferences and UI state
- **UI**: Bootstrap 5 (React-Bootstrap), Chart.js, Vanilla Calendar Pro, React Select, CodeMirror

## Getting Started

### Prerequisites

- Git
- Node.js 22 or later

### Installation

1. Clone the repository:

```bash
git clone git@github.com:jmespinosa-slingr/panda-tracking.git
cd panda-tracking
npm install
```

2. Run the application:

```bash
npm run start
```

3. **Authentication**: Sign in with your Solutions email and password. The password is sent to Solutions for authentication and is not saved by this app; the session token and preferences are kept in your browser's local storage.

## Development

| Command | What it does |
| --- | --- |
| `npm start` | Dev server at http://localhost:8080 |
| `npm run build` | Type check and production build in `dist/` |
| `npm run lint` | ESLint, including the import rules below |
| `npm test` | Unit tests |
| `npm run test:e2e` | Browser and screenshot tests, using an installed Chrome and a fake API |
| `npm run bench` | Speed comparison between two versions (see below) |
| `npm run test:live` | Browser tests against the Solutions **dev** environment (see below) |

### Benchmark

`npm run bench` compares the speed of `origin/main` and `origin/develop`: loading, common actions, download size and memory. It takes a few minutes. Pass other branches, tags or commits with `npm run bench -- <base> <candidate>`, and `--rounds=10` for steadier numbers.

It runs both versions locally with a fake API, a busy month of made-up entries, and a simulated slow laptop and connection. Compare the versions with each other rather than reading the times as what users see, and close heavy programs first.

### Live tests

`npm run test:live` signs in to Solutions dev with a test account and creates, edits and deletes real entries there. It blocks requests to any other environment and removes its entries, whose notes start with `[e2e]`. Tasks can't be deleted in Solutions, so it discards its `[e2e]` task and reuses it the next time. Put the account in `.env.e2e`, which Git ignores:

```
SOLUTIONS_E2E_EMAIL=...
SOLUTIONS_E2E_PASSWORD=...
```

The account needs one project with at least one task. Avoid two runs at once with the same account.

To use the app itself against dev, run `VITE_SOLUTIONS_ENV=dev npm start`.

### Project structure

```
src/
  app/        Shell: router, navbar, login, and the list of modules
  modules/    Tools. Each one is self-contained
    tracking/   Time entries: model (pure logic), state, hooks, components, dialogs
    backlog/    Sprint planning: backlog, sprint by developer and history
    focus/      Pomodoro timer
  entities/   Solutions records shared by tools: time entries, projects, tasks, tickets, holidays
  api/        HTTP client and session
  shared/     UI components, hooks, preferences and helpers with no business knowledge
e2e/          Browser tests
```

Imports only go down that list, and modules can't import each other. Code two modules need belongs in `entities/` or `shared/`. ESLint enforces this.

### Adding a tool

1. Create `src/modules/<name>/index.ts` exporting an `AppModule` (see `src/shared/module.ts`), with its page's path, label, icon and a `lazy()` component.
2. Add it to the list in `src/app/modules.ts`.

The route and navbar link come from that entry. The navbar shows links once there is more than one page.

## Keyboard Shortcuts Cheat Sheet

Enable the keyboard switch in the header, then press `h` to see the full list. While typing in a field, shortcuts are suspended.
