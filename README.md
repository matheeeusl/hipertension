# Health Tracker

A full-stack web application for tracking and visualizing blood pressure, weight, and body temperature readings over time.

## Tech Stack

- **Framework**: Next.js 15 (App Router) + React 19
- **Language**: TypeScript
- **Database**: Supabase (PostgreSQL)
- **Auth**: Supabase Auth (email/password)
- **State Management**: Redux Toolkit + RTK Query
- **UI**: Tailwind CSS + shadcn/ui + Radix UI
- **Charts**: Plain SVG (Recharts only for the old guest chart)
- **Forms**: React Hook Form + Zod
- **Notifications**: Sonner

## Features

- Email/password authentication with sign up and sign in
- "Add a reading" at the bottom of every screen opens one panel for blood pressure, weight (kg) and temperature (°C / °F), with the time and optional notes (max 240 characters). Guests can add blood pressure only
- The time starts as now and can be changed, but can't be in the future
- If saving fails or gets no answer, the panel keeps what was typed. Saving again never adds a reading twice
- Interactive combined chart (BP + weight + temperature) with periods (last 7, 30 or 90 days, or all)
- Multi-axis chart with per-series show/hide toggles
- A page per type: the latest reading as a huge number, with its age, its place on a scale of categories and a comparison with the 30-day average, then a history by day for the last 7, 30 or 90 days or all readings, with a note where days were skipped (2 or more for blood pressure, 7 or more for the others)
- Tap a reading in the list to edit or delete it in the same panel
- Full CRUD for blood pressure, weight, and temperature readings
- BP category classification based on 2017 ACC/AHA guidelines; the two low categories are the app's own
- Temperature category classification (hypothermia → hyperthermia)
- Toast notifications for all operations
- Guest mode: BP readings stored in session storage, no database required
- After signing in, guest readings are added to the account only if the person confirms; any that fail can be retried without duplicates
- Settings for language (EN / PT-BR), theme (device, light or dark) and temperature unit (°C / °F), remembered on the device. A first visit uses the browser's language, the device's theme and °C
- Dynamic page titles per route
- The published pages contain the frame and placeholders; a bad connection shows a message and "Try again"

## Routes

| Route           | Access        | Description                                                      |
| --------------- | ------------- | ---------------------------------------------------------------- |
| `/`             | Public        | Overview, or the sign-in form for someone who isn't signed in    |
| `/pressure`     | Public        | Blood pressure; a guest's readings stay in the browser tab       |
| `/weight`       | Authenticated | Weight                                                           |
| `/temperature`  | Authenticated | Temperature                                                      |
| `/compare`      | Authenticated | Measurement types together: stacked charts, or overlaid in one    |
| `/settings`     | Public        | Language, theme, temperature unit and sign out                   |
| `/dashboard`    | Public        | Old address, leads to `/`                                        |
| `/measure`      | Public        | Old address, leads to `/pressure`                                |

## Getting Started

### Prerequisites

- Node.js 22.22+ or 24.15+
- A [Supabase](https://supabase.com) project

### Supabase Setup

**1. Create the tables**

```sql
create table blood_pressure_readings (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  systolic_pressure integer not null,
  diastolic_pressure integer not null,
  notes text,
  recorded_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table weight_readings (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  weight numeric(5,2) not null,
  notes text,
  recorded_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table temperature_readings (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  temperature numeric(4,2) not null,
  notes text,
  recorded_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

**2. Enable Row Level Security**

```sql
alter table blood_pressure_readings enable row level security;

create policy "Users can manage their own readings"
on blood_pressure_readings for all to authenticated
using (auth.uid()::text = user_id)
with check (auth.uid()::text = user_id);

alter table weight_readings enable row level security;

create policy "Users can manage their own weight readings"
on weight_readings for all to authenticated
using (auth.uid()::text = user_id)
with check (auth.uid()::text = user_id);

alter table temperature_readings enable row level security;

create policy "Users can manage their own temperature readings"
on temperature_readings for all to authenticated
using (auth.uid()::text = user_id)
with check (auth.uid()::text = user_id);
```

With RLS enabled:

- Direct access via **anon key without a session** → blocked
- Access via **authenticated Supabase session** → allowed for own data only

**3. Enable Email Auth**

Supabase Dashboard → Authentication → Providers → Email → enable.

To skip email confirmation during development, disable **Confirm email** in the same settings.

### Installation

```bash
pnpm install
```

### Environment Variables

Copy `.env.example` to `.env.local` and fill in your values:

```env
NEXT_PUBLIC_SUPABASE_URL=<your-supabase-url>       # Settings > API > Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>      # Settings > API > anon / publishable
```

> The app talks to Supabase directly from the browser using the anon key. Row Level Security (RLS) ensures each user can only access their own data. No server-side secret key is needed.

### Running Locally

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command           | Description                         |
| ----------------- | ----------------------------------- |
| `pnpm dev`        | Start dev server with Turbopack     |
| `pnpm build`      | Build static export to `./out`      |
| `pnpm lint`       | Run ESLint                          |
| `pnpm test`       | Run all tests once                  |
| `pnpm test:watch` | Rerun affected tests on each change |

## Tests

```bash
pnpm test
```

Tests need no network access, Supabase project or environment variables. To run one file, use `pnpm test tests/history.test.tsx`.

They open the app's screens with `renderApp` and use them as a person would. Supabase is replaced by an in-memory stand-in, `tests/support/fakeSupabase.ts`, which tests use to:

- start signed in (`signedIn`) or add an account to sign in with (`addAccount`)
- add readings (`addReadings`) and check what was saved (`readings`)
- make loading, adding, editing or deleting fail (`fail`, or `failNext` for one call), work without the app hearing back (`loseNextResponse`), or wait for an answer (`hold`)
- keep signing in waiting (`holdSignIn`)
- change account from outside the screen (`switchTo`) or edit a reading as if on another device (`edit`)

`tests/connection.test.tsx` uses the real Supabase client with a stand-in for the network instead, because the client's own retries are part of what it checks. `renderPublished` shows a page as it is before any script runs, and `hydratePublished` lets the app take that page over.

Check what a person can see or what was saved, not component internals.

## Deployment

The app is a fully static export (`output: "export"`) deployed to GitHub Pages via GitHub Actions.

Every push to `main` triggers the workflow at `.github/workflows/deploy.yml`, which runs linting and tests, builds, and publishes to the address below. Nothing is published if any of these fails.

```
https://matheeeusl.github.io/hipertension/
```

### Required GitHub Secrets

Go to **Settings → Secrets and variables → Actions** and add:

| Secret                          | Value                         |
| ------------------------------- | ----------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Your Supabase project URL     |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon/public key |

### Enable GitHub Pages

Go to **Settings → Pages** → Source: **GitHub Actions**.

## Project Structure

```
app/
  globals.css           # The two themes: every colour in the app
  page.tsx              # Overview, or sign-in
  pressure/ weight/ temperature/ compare/ settings/  # The other pages
  dashboard/ measure/   # Old addresses that lead to the new pages
api/
  accountReadings.ts    # Account readings: loads, adds, edits and deletes readings of any type (RTK Query)
components/
  auth/                 # LoginForm, SignInGate (what a page shows until it is known who is signed in)
  chart/                # The line chart (ReadingChart: exact values by pointer and keyboard, ChartDrawing: only the picture)
  compare/              # Compare: StackedCharts, OverlaidChart and the choice of types
  graph/                # Old combined chart, still shown to guests
  history/              # History of any type: period, list by day with gaps, "Show more"
  measure/              # A guest's list of readings, and the offer to move them to an account
  nav/                  # AppFrame (name, tabs, Settings, Add bar)
  overview/             # Overview: a card with the latest reading and 30-day trend of each type
  reading/              # The panel that adds, edits and deletes a reading of any type (ReadingPanel, ReadingPanelProvider, AddBar)
  shared/               # Reusable primitives (ChoiceGroup: one answer out of a few, LanguageChoice, PageState: loading, connection error or content; LoadingSpinner, ErrorAlert, CategoryLabel,
  |                     #   TypePage, ConfirmDialog, ReadingTableRow (guests), …)
  type/                 # Top of a type page: LatestReading, CategoryScale
  ui/                   # UI primitives (shadcn/ui)
  wrapper/              # Redux Provider wrapper
contexts/
  AuthContext.tsx             # Who is signed in
  LocaleContext.tsx           # Chosen language and its words
  TemperatureUnitContext.tsx  # Chosen temperature unit
hooks/
  useAuth.ts            # Supabase Auth state
  useGuestReadings.ts   # Guest readings: tab storage and the move to an account
  useRememberedChoice.ts  # A setting kept on the device
  useVisibleArea.ts     # What a phone's keyboard leaves visible
  useWidth.ts           # The width of an element, to draw a chart in it
  usePagePath.ts        # The address of the page
  useToday.ts           # The current day, also when the page stays open overnight
  useFocusReturn.ts     # Puts the keyboard back after a dialog closes
interfaces/             # TypeScript interfaces (Reading, BloodPressure, Weight, Temperature)
locales/                # EN and PT-BR translation strings
store/                  # Redux store
tests/                  # Screen tests, and measurement type rules tested directly
  support/              # Supabase stand-in, app renderer and test setup
utils/
  supabaseClientBrowser.ts  # Browser Supabase client (anon key + RLS)
  connection.ts             # Time limits and retries of the Supabase client
  categoryColors.ts         # Text colour of each category
  chart.ts                  # BP data transformation
  measurementsChart.ts      # Weight & temperature data transformation
  measurementTypes.ts       # Rules of each measurement type: limits, decimals, units, °C ↔ °F conversion, categories and their scales, gap length
  startingLocale.ts         # First-visit language, also used before the first paint
  newId.ts                  # Ids for new readings, made before saving so that a retry is recognised
  formatDate.ts             # Locale-aware date formatting (formatDate, formatChartDate)
  readingHistory.ts         # Periods, days, gaps and the 30-day average, by calendar day
  readingExport.tsx         # CSV and PDF exports of any measurement type (jsPDF loads when the export menu opens)
  captureChart.ts           # Turns a chart into a picture for the PDF
```

## Validation Rules

The rules live in `utils/measurementTypes.ts` and apply to both adding and editing. Decimals can be typed with a comma or a dot.

The time of a reading can't be in the future when it is saved. Changing something else about a reading leaves its time as it was, to the second.

**Blood Pressure**

- **Systolic**: 70–300 mmHg, whole numbers
- **Diastolic**: 40–200 mmHg, whole numbers
- **Notes**: optional, max 240 characters

**Weight**

- **Weight**: 20–300 kg, up to two decimals (e.g. 70.5)
- **Notes**: optional, max 240 characters

**Temperature**

- **Temperature**: 34–42 °C (93.2–107.6 °F), up to one decimal
- **Notes**: optional, max 240 characters

## BP Categories (ACC/AHA 2017)

Checked in this order; the first match wins, so a high value always wins over a low one.

| Category     | Systolic      |     | Diastolic  |
| ------------ | ------------- | --- | ---------- |
| Crisis       | above 180     | or  | above 120  |
| Stage 2      | 140 or more   | or  | 90 or more |
| Stage 1      | 130 or more   | or  | 80 or more |
| Elevated     | 120 or more   | and | below 80   |
| Low (Severe) | below 80      | or  | below 50   |
| Low          | below 90      | or  | below 60   |
| Normal       | anything else |     |            |

The two low categories are the app's own, not part of the guideline.

## Temperature Categories

Uses the °C value rounded to one decimal, which is the number shown on screen in °C.

| Category        | Range (°C)  |
| --------------- | ----------- |
| Hypothermia     | < 35.0      |
| Below Normal    | 35.0 – 36.0 |
| Normal          | 36.1 – 37.2 |
| Low-grade Fever | 37.3 – 38.0 |
| Fever           | 38.1 – 39.0 |
| High Fever      | 39.1 – 40.0 |
| Hyperthermia    | > 40.0      |
