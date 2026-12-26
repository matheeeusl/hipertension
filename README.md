# Health Tracker

A website for recording blood pressure, weight and temperature readings, and following them over time. It works on phones and computers.

## Tech Stack

- **Framework**: Next.js 15 (App Router) + React 19
- **Language**: TypeScript
- **Database**: Supabase (PostgreSQL)
- **Auth**: Supabase Auth (email/password)
- **State Management**: Redux Toolkit + RTK Query
- **UI**: Tailwind CSS + shadcn/ui + Radix UI
- **Charts**: Plain SVG
- **Sign-in form**: React Hook Form + Zod
- **Notifications**: Sonner

## Screens

- **Overview** (`/`): the latest blood pressure, weight and temperature as large numbers, each with its age, its category and a 30-day trend. Tap one to open its page.
- **Blood pressure, Weight and Temperature**: one page each.
  - The latest reading, how it compares with the 30-day average and, except for weight, where it falls on a scale of categories.
  - A chart and a history by day of the last 7, 30 or 90 days, or of all readings. Point at the chart, touch it or use the arrow keys for exact values.
  - Skipped days show as dotted lines in the chart and as a note in the history: from 2 days for blood pressure and from 7 for the others.
  - Export the chosen period as CSV, or as PDF with its chart.
- **Compare**: the chosen types on the same dates, in stacked charts or overlaid in one.
- **Settings**: language (English or Brazilian Portuguese), theme (device, light or dark), temperature unit (°C or °F) and signing out. The first three are remembered on the device. A first visit uses the browser's language, the device's theme and °C.
- **Sign in** (`/` for someone who isn't signed in): sign in or create an account with an email and password, or continue without one.

**Add a reading**, at the bottom of every screen except the sign-in form, opens a panel for any type, with the time and optional notes. Tap a reading in a history to edit or delete it in the same panel. If saving fails or gets no answer, the panel keeps what was typed, and saving again never adds a reading twice.

**Without an account**, a person can use the blood pressure page and Settings. Readings are kept only in that browser tab and are lost when it closes, which the page says. After signing in, the app asks before adding them to the account. Any that fail can be tried again without duplicates.

The published pages contain the frame and placeholders, so something shows at once. A bad connection shows a message and "Try again".

## Addresses

| Address        | Who           | What it shows                                                 |
| -------------- | ------------- | ------------------------------------------------------------- |
| `/`            | Everyone      | Overview, or the sign-in form for someone who isn't signed in |
| `/pressure`    | Everyone      | Blood pressure. A guest's readings stay in the browser tab    |
| `/weight`      | Signed in     | Weight                                                        |
| `/temperature` | Signed in     | Temperature                                                   |
| `/compare`     | Signed in     | Measurement types together                                    |
| `/settings`    | Everyone      | Settings                                                      |
| `/dashboard`   | Everyone      | Old address, leads to `/`                                     |
| `/measure`     | Everyone      | Old address, leads to `/pressure`                             |
| Anything else  | Everyone      | A page that says it wasn't found and leads to `/`             |

A page for signed-in people leads anyone else to the sign-in form.

## Getting Started

### Prerequisites

- Node.js 22.22+ or 24.15+
- A [Supabase](https://supabase.com) project

### Supabase Setup

Run the SQL of steps 1 and 2 in the project's SQL Editor. It gives the tables that `supabase/migrations` describes.

**1. Create the tables**

```sql
create table blood_pressure_readings (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  systolic_pressure integer not null,
  diastolic_pressure integer not null,
  notes text,
  tags text[],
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

`tags` isn't shown in the app, but adding guest readings to an account sends it, and fails without it.

**2. Allow each person their own readings**

```sql
grant select, insert, update, delete
on blood_pressure_readings, weight_readings, temperature_readings
to authenticated;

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

The `grant` lets signed-in people use the tables at all. Supabase no longer does that by itself for new tables. Row Level Security (RLS) then limits each person to their own readings. Without a session, the anon key gives access to no readings.

The tables, constraints and access rules are the same as in the migrations. The migrations grant more: every privilege, and to `anon` and `service_role` too. The app needs only the ones above.

**3. Turn on email sign-in**

In the Supabase Dashboard, go to **Authentication → Providers → Email** and enable it. To skip the confirmation email during development, disable **Confirm email** there.

In **Authentication → URL Configuration**, set **Site URL** to the address of the app. The link in the confirmation email leads there. To use another address, set `NEXT_PUBLIC_SITE_URL` when building and add it to **Redirect URLs**.

### Installation

```bash
pnpm install
```

### Environment Variables

Copy `.env.example` to `.env.local` and fill in your values:

```env
NEXT_PUBLIC_SUPABASE_URL=<your-supabase-url>       # Settings > API > Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>      # Settings > API > anon / publishable
NEXT_PUBLIC_SITE_URL=<address-of-the-app>          # Optional: where the confirmation email leads
```

> The app talks to Supabase directly from the browser using the anon key. RLS lets each person reach only their own readings. No server-side secret key is needed.

### Running Locally

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Trying It With Made-up Readings

```bash
pnpm dev:local
```

Needs Docker. It starts a local Supabase and opens the app on [http://localhost:3001](http://localhost:3001), without using the project in your `.env`. Stop `pnpm dev` first, because both write to `.next`.

Sign in with password `local-only`:

- `demo@example.com` has four months of readings, with skipped days and weeks
- `empty@example.com` has none

Readings are dated from the day they were created. `pnpm dev:local --reset` deletes local changes and dates them from today again. `pnpm exec supabase stop` stops the local Supabase.

## Scripts

| Command           | Description                         |
| ----------------- | ----------------------------------- |
| `pnpm dev`        | Start dev server with Turbopack     |
| `pnpm dev:local`  | Start with made-up local readings   |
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

`tests/useAccountReadings.test.tsx` is the one exception that calls a hook directly. It checks that every reading is loaded, also when there are thousands, which would be slow and unclear to check on a screen.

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
  not-found.tsx         # Any other address
api/
  accountReadings.ts    # Account readings: loads, adds, edits and deletes readings of any type (RTK Query)
components/
  auth/                 # LoginForm, SignInGate (what a page shows until it is known who is signed in)
  chart/                # The line chart (ReadingChart: exact values by pointer and keyboard, ChartDrawing: only the picture)
  compare/              # Compare: StackedCharts, OverlaidChart and the choice of types
  guest/                # GuestNotice (readings are only in this tab) and the offer to move them to an account
  history/              # History of any type: period, list by day with gaps, "Show more"
  nav/                  # AppFrame (name, tabs, Settings, Add bar)
  overview/             # Overview: a card with the latest reading and 30-day trend of each type
  reading/              # The panel that adds, edits and deletes a reading of any type (ReadingPanel, ReadingPanelProvider, AddBar)
  shared/               # Reusable parts (TypePage, PageState: loading, connection error or content; ChoiceGroup: one answer out of a few, ExportMenu,
  |                     #   CategoryLabel, ConfirmDialog, Toasts, …)
  type/                 # Top of a type page: LatestReading, CategoryScale
  ui/                   # UI primitives (shadcn/ui)
  wrapper/              # The providers around the whole app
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
  measurementTypes.ts       # Rules of each measurement type: limits, decimals, units, °C ↔ °F conversion, categories and their scales, colours, gap length
  typePages.ts              # The address of each type's page
  readingChanges.ts         # Cleaning notes and sorting, the same for account and guest readings
  startingLocale.ts         # First-visit language, also used before the first paint
  newId.ts                  # Ids for new readings, made before saving so that a retry is recognised
  formatDate.ts             # Dates and times in the chosen language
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
