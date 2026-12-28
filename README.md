<p align="center"><img src="public/icons/logo.png" alt="NairaWise: smart spending and budgeting" width="200"></p>

# NairaWise

A free personal money planner for people paid in naira. Tell it your salary, loans, people who owe you and your monthly costs. It shows what is **free to spend** each month, suggests how much to save, puts rent money aside, and reminds you by email when something needs attention.

- Works on phones first. Bottom tabs on phones, top tabs on wider screens (900px and up). Follows your phone's dark mode.
- Your bank screenshots and statements are **read on your device only**. They are never uploaded or stored.
- Sign in with a 6-digit code from your email (no passwords, no links to tap).
- Install it on your phone like an app and get your reminders as notifications.
- Free to run: GitHub + Vercel Hobby + Neon Free + a Gmail App Password.

<p>
  <img src="docs/screenshots/home-mobile.png" alt="Home on a phone" width="240">
  <img src="docs/screenshots/home-mobile-dark.png" alt="Home in dark mode" width="240">
  <img src="docs/screenshots/savings-mobile.png" alt="Savings on a phone" width="240">
</p>

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Host it for free (GitHub + Vercel)](#host-it-for-free-github--vercel)
- [Run it on your computer](#run-it-on-your-computer)
- [Tests and checks](#tests-and-checks)
- [Privacy and security](#privacy-and-security)
- [How the numbers work](#how-the-numbers-work)
- [Project layout](#project-layout)

## Features

**Home**
- "Free to spend" for any month, with a status (covered, tight or short), a coloured bar of where the money goes, and Money in / Money out.
- Suggested savings: 30% (you can change it) of what is left after debts and getting to work, but never more than half of your spare money, rounded down to ₦1,000. Nothing is taken until you accept.
- Rent money: choose **yearly** or **monthly** rent in Setup. The app sets aside enough each month to have the full rent by the due date, in its own rent pot.
- Payday: salary usually lands between the 20th and 25th (you can change this). A weekend date moves to the nearest workday. The app asks "Have you been paid?" and you confirm.
- Extra pay (bonus, medical allowance, leave allowance, other): the app suggests how to use it. First cover any shortfall, then top up rent if you are behind, then split the rest 50% savings and 50% to enjoy (dates, outings, treats).
- Spending log: note what you spent, and the app shows what is left this month.
- Needs attention: loans due, people to ask for money, borrowed money due, savings not moved yet, open savings checks.
- **Plan ahead** (this month and future months): looks at the next 12 months. If a later month will be short, it tells you how much to **move to your plan-ahead pot** (its own pot, like rent money) from this month. That amount is taken off your free money *and* the savings suggestion, so the two always add up. Tap *I've moved it*, and in the short month the app tells you to take it back out of the pot. Last month's overspending is taken into account too.
- **Take it from savings**: when a month is short (for example after adding an urgent plan) and the pot isn't enough, the app tells you exactly how much to take from your savings, with a button to record it.
- **Need more money?** When even the pot and your savings can't cover it, the app says so plainly and suggests online side hustles: YouTube, TikTok and Instagram content, UGC videos for brands, video editing, digital products, social media management, writing, design, affiliate marketing and AI/no-code work for businesses. Each one has a ready prompt you can copy into Claude, or open straight in Claude, to get a step-by-step plan. The prompt only has the amount and month, never your name or salary.
- The next 12 months at a glance, with a link to **History** for months that have passed.

**History**
- Past months in one place: extra pay, plans, what you spent, money moved to savings and rent, money taken out and money lent. Setup only lists this month and later, so the lists stay short.

**People**
- *Owe me* and *I owe*. Money you lend comes off that month's free money and is tracked until you get it back.
- Each person gets an urgency label (Ask now, Ask soon and so on) from the promised date and how long it has been.

**Loans**
- Monthly payment, payments left, progress, the debt-free month, and *Clear it* (payoff amount).
- **Quick-loan advisor**: enter the amount, monthly interest, months and the quoted monthly payment. It says **Looks manageable / Think twice / Not a good idea**, shows the total interest and yearly rate, and what each month's free money would look like with the loan.

**Savings**
- Savings balance, rent balance and plan-ahead pot, Put in / Taken out, history, and a balance-over-time chart.
- *I've moved it*: check a bank screenshot on your device. The app reads the amount and balance and confirms it matches.
- *Take out*: you can't take out more than you have, and the withdrawal is checked against your bank screenshot.
- Random savings checks (about once a month): show your balance with a screenshot or a statement PDF.

**Reminders** (once a day, by email and/or phone notification, each can be turned off in Setup): loans due in 3 days and today, "have you been paid?", people to ask, savings not moved, and savings checks.

**Phone app (PWA)**
- Install NairaWise from the browser (Android/desktop: *Install app*; iPhone: Safari → Share → *Add to Home Screen*). It opens full screen with the NairaWise icon.
- Turn on notifications in **Setup → Phone app and notifications**, per device. iPhone needs iOS 16.4 or later, and NairaWise must be opened from the home screen first.
- Nothing is cached offline, so you never see old money figures.

**Hide amounts**
- Turn on in **Setup → Hide amounts** and choose a PIN. Every amount in the app is blurred until you tap the eye next to the page title and type your PIN. Amounts show for 15 minutes, then blur again (or tap the eye to hide them straight away).
- Forgot the PIN? Sign out, sign in again with an email code, and within 15 minutes you can turn it off in Setup without the old PIN.
- It's a privacy screen for people looking at your phone, not encryption. Emails and notifications still show amounts.

**Your data**
- **Clear all my data** (type CLEAR): removes your plan and history and starts you fresh. You stay signed in.
- **Delete my account** (type DELETE): removes your account and everything in it and signs you out everywhere.

**Which loans to clear**
- On Loans, *Which loans should I clear?* starts with your savings balance (change it to what you have now). It keeps one month of transport, food, light and utilities back, then lists which loans to pay off first:
  - first the ones where the lender's payoff amount saves you money;
  - then the ones whose payments would leave a later month short;
  - then the ones that free the most monthly money for each naira you pay.
- Loans it can't reach yet are listed with how much more you'd need. *I've cleared it* records the payoff, and can take the extra from savings in the same step.

**Future months are for looking, not doing**
- You can look at any future month and plan for it, but you can only accept savings, set aside rent or plan-ahead money, mark money as moved, confirm your pay or log spending once that month has started. Dates in the future are refused.

**Changes don't rewrite the past**
- Changing a fixed cost or your salary starts from this month. Months that have passed keep the amounts they had.

**Sign-in**
- Type your email, then the 6-digit code we email you. The code works once, for 15 minutes.
- If you switch to your email app and back, the app remembers you're waiting for a code.

## Screenshots

These are taken from the running app with sample data.

| Sign in | Code | Notifications |
|---|---|---|
| <img src="docs/screenshots/login-mobile.png" width="160"> | <img src="docs/screenshots/login-code-mobile.png" width="160"> | <img src="docs/screenshots/notifications-card.png" width="220"> |

| Home | People | Loans | Savings | Setup |
|---|---|---|---|---|
| <img src="docs/screenshots/home-mobile.png" width="160"> | <img src="docs/screenshots/people-mobile.png" width="160"> | <img src="docs/screenshots/loans-mobile.png" width="160"> | <img src="docs/screenshots/savings-mobile.png" width="160"> | <img src="docs/screenshots/setup-mobile.png" width="160"> |

Plan ahead, side gigs, History and hidden amounts:

| Plan ahead | Need more money? | History | Hidden amounts |
|---|---|---|---|
| <img src="docs/screenshots/plan-ahead-card.png" width="200"> | <img src="docs/screenshots/side-gigs-card.png" width="200"> | <img src="docs/screenshots/history-mobile.png" width="160"> | <img src="docs/screenshots/hidden-mobile.png" width="160"> |

| Hide amounts (Setup) | Your data (Setup) |
|---|---|
| <img src="docs/screenshots/hide-amounts-card.png" width="240"> | <img src="docs/screenshots/your-data-card.png" width="240"> |

Quick-loan advisor and dark mode:

<p>
  <img src="docs/screenshots/loan-advisor-mobile.png" alt="Quick-loan advisor" width="240">
  <img src="docs/screenshots/home-mobile-dark.png" alt="Home in dark mode" width="240">
</p>

Desktop (top tabs from 900px):

![Home on desktop](docs/screenshots/home-desktop.png)

<details>
<summary>More desktop screenshots</summary>

![People on desktop](docs/screenshots/people-desktop.png)
![Loans on desktop](docs/screenshots/loans-desktop.png)
![Savings on desktop](docs/screenshots/savings-desktop.png)
![Setup on desktop](docs/screenshots/setup-desktop.png)

</details>

<details>
<summary>Original design mock-ups</summary>

| Home | People | Setup | Savings | Take out |
|---|---|---|---|---|
| <img src="docs/design/home-mobile.webp" width="160"> | <img src="docs/design/people-mobile.png" width="160"> | <img src="docs/design/setup-mobile.png" width="160"> | <img src="docs/design/savings-mobile.png" width="160"> | <img src="docs/design/savings-take-out-mobile.png" width="160"> |

![Home desktop mock-up](docs/design/home-desktop.png)

</details>

## Host it for free (GitHub + Vercel)

**Can GitHub host it on its own?** Not completely. GitHub Pages only serves static files. NairaWise needs a server (sign-in, saving your data), a database and a daily reminder job. So the free setup is:

| Part | Free service | What it does |
|---|---|---|
| Code | **GitHub** | Stores the code. GitHub Actions runs the tests and security checks on every push. |
| App | **Vercel Hobby** | Connects to your GitHub repo and deploys the app on every push. Runs the daily reminder job. |
| Database | **Neon Free** (added from inside Vercel) | Stores your plan. |
| Email | **Gmail App Password** | Sends sign-in codes and reminders. |
| Notifications | Browser push services (Google, Apple, Mozilla, Microsoft) | Free. Keys are made for you on first use. |

You don't need to put any passwords in files. On the first visit, the app's **setup page** (`/install`) asks for your email details and saves them in the database. The email password is encrypted.

### 1. Put the code on GitHub

If you are reading this on GitHub, it is already there. Otherwise:

```bash
gh repo create nairawise --private --source=. --remote=origin --push
```

Use two branches: `main` (the live site) and `uat` (testing). Work goes to `uat`; you merge `uat` into `main` with a pull request.

### 2. Make a Gmail App Password (free)

1. Use a Gmail account for the app (a new one such as `nairawise.app@gmail.com` is best).
2. Go to myaccount.google.com → **Security** → turn on **2-Step Verification**.
3. Search **App passwords** → create one named `NairaWise` → copy the 16 characters (no spaces). You'll paste it into the setup page.
4. Using Yahoo instead: Account security → **Generate app password**. The setup page has a Yahoo option.

### 3. Deploy on Vercel (free Hobby plan)

1. Go to vercel.com → sign up with GitHub → **Add New → Project** → import `nairawise`.
2. Framework: Next.js (picked automatically). Don't deploy yet if it asks; you can, but the first visit will tell you the database is missing.
3. **Add the free database:** open the project → **Storage** → **Create Database** → **Neon** (Serverless Postgres) → plan **Free** → region close to you (e.g. Frankfurt) → **Connect** to the project for **Production** and **Preview**. This adds `DATABASE_URL` for you.
   - Want UAT to use a separate database? In the Neon integration settings, turn on a database branch for Preview deployments, or create a `uat` branch in the Neon console and set the Preview `DATABASE_URL` to its connection string (branch `uat` only).
4. **Settings → Environment Variables** → add `CRON_SECRET` with a long random value (for example the output of `openssl rand -base64 32`). Tick Production and Preview. This is also your **setup code** for the first visit, so keep it somewhere safe.
5. **Settings → Environments → Production**: make sure the production branch is `main`.
6. **Deployments → Redeploy** (or push to `main`). The database tables are created automatically during the build.

### 4. First visit: the setup page

1. Open your live link, e.g. `https://nairawise.vercel.app`. The first visit opens **`/install`**.
2. Enter:
   - the **setup code** (your `CRON_SECRET`),
   - **your email** (you become the owner),
   - the email service (Gmail or Yahoo), the app's Gmail address and the **App Password**.
3. The app sends a test email. If it arrives, the settings are saved and you go to sign in.
4. Sign in: type your email → open the email → type the 6-digit code into NairaWise.

Later, the owner can change the email settings in **Setup → App email**. After setup, `/install` can't be used again.

> Prefer environment variables? Set `AUTH_SECRET`, `AUTH_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` and `APP_TZ` in Vercel (see `.env.example`). They take priority over the setup page.

### 5. Set up your plan

1. **Setup**: salary, payday window (20–25 by default), savings %, opening savings, rent (yearly or monthly, amount, next due date), fixed costs (Going to work, Food, Light bill, Other utilities), plans and extra income.
2. Type the **last 4 digits** of your savings account. They stay on your phone only (used to check screenshots).
3. Add your **loans** and **people**.
4. The next morning (about 7am Lagos time) check that the reminder email arrived.

### 6. Install it on your phone and turn on notifications

1. Open your live link on your phone.
   - **Android (Chrome)**: tap **Install app** in Setup, or the browser menu → *Install app*.
   - **iPhone (Safari)**: tap **Share** → **Add to Home Screen**, then open NairaWise from the home screen.
2. Sign in, go to **Setup → Phone app and notifications** → **Turn on** → allow notifications.
3. Tap **Send a test notification**. It should pop up within a few seconds.

Reminders arrive with the daily job (about 7am Lagos time). Email and notifications are separate: turn email off in Setup if you only want notifications.

### 7. Test and release (uat → main)

1. Push to `uat` → Vercel builds a UAT link (`https://nairawise-git-uat-<your-team>.vercel.app`, shown on the deployment page) → GitHub Actions runs the checks.
2. On a new UAT database, visit `/install` on the UAT link once (same steps as above).
3. UAT links are protected by Vercel login by default (Settings → Deployment Protection). That's fine for you; turn it off only if someone else needs to test.
4. The daily reminder job runs **only on production**. To test it on UAT:
   ```bash
   curl -H "Authorization: Bearer <CRON_SECRET>" https://<uat-link>/api/cron/daily
   ```
   If Deployment Protection is on, use a Protection Bypass token from Vercel, or test from the browser with the header added.
5. Open a pull request `uat → main` on GitHub. When every check is green and UAT works, click **Merge**. Vercel deploys `main` to production.
6. The repo is public, so you can require the checks for free: **Settings → Branches → Add rule** for `main` → *Require status checks to pass* → pick `test`, `deps`, `secrets` and `sast`.

### Free-tier limits to remember

- **Vercel Hobby**: personal, non-commercial use only. Keep the app free with no ads or payments. Cron runs once a day.
- **Neon Free**: the database sleeps when idle, so the first load after a quiet period can take a few seconds.
- **Gmail**: about 500 emails a day. The app sends at most one reminder email per person per day, and at most 5 sign-in emails per address per hour.

## Run it on your computer

You need Node.js 22.12+ and a Postgres database (a free Neon branch works, or a local Postgres).

```bash
npm install
cp .env.example .env.local
```

Set `DATABASE_URL` and `CRON_SECRET` in `.env.local`, then create the tables:

```bash
node --env-file=.env.local scripts/migrate.mjs
```

```bash
npm run dev
```

Open http://localhost:3000. It sends you to `/install` the first time. To skip it, set the `SMTP_*`, `MAIL_FROM` and `AUTH_SECRET` values in `.env.local`.

## Tests and checks

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run build
```

The tests cover the plan maths (including the worked example below), urgency rules, payday, extra-pay and loan advice, random checks, the screenshot/statement parser (GTBank, Access, Opay, Kuda, PiggyVest and a statement), verification rules and the reminder email.

GitHub Actions (`.github/workflows/ci.yml`) runs on every push to `uat` and every pull request to `main`:

| Job | What it runs |
|---|---|
| `test` | `npm ci`, lint, typecheck, tests, build |
| `deps` | `npm audit --audit-level=high` |
| `secrets` | Gitleaks: fails if a key or password is committed |
| `sast` | Semgrep: JavaScript, TypeScript, React, Next.js and secrets rules |

## Privacy and security

- **Screenshots and statements never leave your device.** They are read in the browser (Tesseract for images, PDF.js for statements; both are served from the app itself). Only the result is saved: passed or flagged, and the numbers compared. A Content-Security-Policy with `connect-src 'self'` stops the page from sending data to any other site.
- **Account numbers**: only the last 4 digits are kept, in your browser's local storage, never in the database.
- **Sign-in** is by a 6-digit email code (no passwords). The code works once, for 15 minutes, and only the newest code works. At most 5 sign-in emails per address per hour. After 5 wrong codes in 15 minutes the code is thrown away, and after 10 wrong codes in a day the email is locked until tomorrow. The sign-in route only accepts a code that went through this check (a short-lived signed cookie), so it can't be guessed directly. Sessions last 30 days.
- **Notifications** only go to the real browser push services (Google, Apple, Mozilla, Microsoft), never to any other address. The private key is stored encrypted. Signing out turns notifications off on that device. Notifications show a short summary only.
- **Hide amounts PIN** is stored as a salted scrypt hash, never as the PIN, and never sent to the browser. It's checked on the server, with at most 5 wrong tries per 15 minutes. Showing amounts sets a signed, HTTP-only cookie for 15 minutes.
- **Side-gig prompts** open claude.ai only when you tap *Ask Claude*. The prompt holds the shortfall and month, nothing else.
- **Every read and write** goes through server actions that check your session and only touch your own rows.
- **Setup page**: protected by the setup code (`CRON_SECRET`, compared in constant time), and locked once setup is done. The email password is stored encrypted (AES-256-GCM). The sign-in secret is generated for you and stored in the database; anyone with database access could read it, so keep the database private (or set `AUTH_SECRET` in Vercel instead).
- **Reminder job**: `/api/cron/daily` refuses requests without `Authorization: Bearer <CRON_SECRET>`.
- **Headers**: CSP, HSTS, no framing, `nosniff`, strict referrer, and camera/microphone/location turned off.
- **No secrets in git**: `.env*` files are ignored (only `.env.example` is committed), and Gitleaks checks every push.

## How the numbers work

For a month:

- **Money in** = salary (once confirmed, or expected) + extra pay + money people paid back + savings taken out to spend.
- **Debts** = loan payments (or the payoff amount in the month you clear a loan) + borrowed money due.
- **Base** = money in − debts − getting to work.
- **Spare** = base − food, light and other utilities − rent set-aside − money lent this month − plans.
- **Suggested savings** = the smaller of *save % of base* and *half of spare*, rounded **down** to ₦1,000 (never below ₦0).
- **Free to spend** = spare − savings you accepted. Spending you log is taken from this to show what's left.
- **Plan-ahead pot**: going back from the 12th month, each short month adds to what earlier months must keep, and a month with money to spare pays some of it off. *Move* = what's still needed − what's already in the pot, but no more than this month's free money. It comes off spare money **before** the savings suggestion, so: spare = base − food, light and other utilities − rent set-aside − **plan-ahead pot** − money lent − plans. Money you take out of the pot (or savings) in a short month counts as money in.
- **Covering a short month**: plan-ahead pot first, then savings, and anything left is money you need to earn. Safe to spend = free to spend − last month's overspend (never below ₦0).
- Fixed costs and salary are dated: each change applies from the month you make it, so past months keep their old amounts.

**Worked example (December 2026, checked by a test):** salary ₦534,000 + medical allowance ₦801,000; four small loans cleared in December (₦146,118.80, ₦160,852.78, ₦134,060.54, ₦92,117.45) + big loan ₦105,827.36; work ₦100,000; food ₦90,000; plans ₦220,000; save 30%.
→ debts ₦638,977, base ₦596,023, spare ₦286,023, suggested **₦143,000**; after accepting it, free to spend **₦143,023**.

**Quick-loan advisor**
- **Not a good idea** if any month would go short, the interest is 10% a month or more, or all loan payments would be more than half your salary.
- **Think twice** if the interest is 4% a month or more, loan payments would be more than a third of your salary, a month would get tight, or your savings already cover the amount.
- Otherwise **Looks manageable**. Flat interest is used when you don't give the monthly payment.

## Project layout

```
app/            pages (Home, People, Loans, Savings, Setup, History, login, install) and API routes (auth, daily cron)
components/     UI for each page, plus shared pieces (sheets, forms, tab bar)
lib/plan.ts     the money maths
lib/urgency.ts  who to ask for money and when
lib/payday.ts   payday window and "have you been paid?"
lib/advice.ts   extra-pay advice     lib/loan-advice.ts  quick-loan advice
lib/ahead.ts    plan ahead (safe to spend)   lib/side-gigs.ts  side gigs and Claude prompts
lib/amount-*.ts hide amounts (PIN and unlock)
lib/parse.ts    reading amounts and balances from screenshot/statement text
lib/digest.ts   the daily reminder (email and notification)
lib/otp*.ts     sign-in codes and wrong-code limits
lib/push*.ts    phone notifications
public/sw.js    service worker: shows notifications (no offline cache)
lib/db/         Drizzle schema and connection     drizzle/  SQL migrations
tests/          Vitest tests
docs/           screenshots and design mock-ups
```

Built with Next.js, React, TypeScript, Tailwind CSS, Drizzle ORM, Auth.js, Neon Postgres, Tesseract.js and PDF.js. Font: Plus Jakarta Sans. Icons: Tabler.
