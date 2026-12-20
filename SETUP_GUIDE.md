# Setup Guide — publish your Market Breadth dashboard (zero coding)

You only have to do this **once** (about 10–15 minutes on your PC). After that,
the dashboard updates itself automatically every weekday evening and you just
open it on your Android phone.

**What you will get**

- A website at **`https://<your-github-username>.github.io/market/`**
- A public GitHub repository named **`market`** that holds the project and its data
- Automatic runs at **7:15 pm and 9:15 pm IST, Monday–Friday** (plus a manual
  "Run workflow" button whenever you want one)
- No servers, no API keys, no payment, no coding

**Before you start** make sure you have:

- [ ] The project folder that was delivered to you (`indian-market-breadth`),
      containing `.github`, `data`, `etl`, `web`, `README.md`, `SETUP_GUIDE.md`
- [ ] A free GitHub account — create one at <https://github.com/signup> if needed,
      and remember your **username** (the part after `github.com/` in your profile URL)
- [ ] Your PC (Windows) with internet, and your Android phone nearby

---

## Part 1 — Create the empty repository (in the browser)

1. Sign in at <https://github.com>.
2. Click the **`+`** button at the top-right corner → **New repository**.
3. Fill in exactly:
   - **Repository name:** `market`
   - **Description:** optional (e.g. "NSE market breadth dashboard")
   - **Visibility:** **Public** (required for free GitHub Pages)
   - **Do NOT tick** "Add a README file", "Add .gitignore" or "Choose a license".
     The repository must start completely empty.
4. Click the green **Create repository** button. Leave this page open.

## Part 2 — Turn on the two required settings (still in the browser)

On the page of your new `market` repository:

1. **GitHub Pages:** click **Settings** (top menu) → **Pages** in the left sidebar.
   Under **Build and deployment → Source**, choose **GitHub Actions**
   (if you see a "GitHub Pages" starter-workflow box, ignore it — our own workflow
   is already included in the project).
2. **Let the workflow save data back to the repo:** click **Settings** →
   **Actions** → **General** (left sidebar) → scroll down to **Workflow permissions**
   → select **Read and write permissions** → click **Save**.
   (If it is already selected, you are done.)

That is all the configuration needed — no secrets or environment variables.

## Part 3 — Install GitHub Desktop and clone your empty repo

1. Download and install **GitHub Desktop** from <https://desktop.github.com/>.
2. Open it and sign in with the same GitHub account.
3. In GitHub Desktop, click **File → Clone repository…**
   (or **Clone a repository from the Internet** on the welcome screen).
4. Choose the **GitHub.com** tab, click your **`market`** repository in the list.
5. Set **Local path** to `C:\Users\mhifa\Documents\Default Project`
   (or any folder you like) and click **Clone**.
   - GitHub Desktop creates a new folder named `market` inside that location,
     for example `C:\Users\mhifa\Documents\Default Project\market`.
   - If it warns that the repository is empty, that is expected — continue.
   - Make a note of the exact path of this **new `market` folder**.

> Use GitHub Desktop's clone so the hidden `.git` folder and branch are set up
> correctly. Do **not** create the repository from scratch locally.

## Part 4 — Copy the project into the cloned `market` folder

1. Open File Explorer and go to the delivered **`indian-market-breadth`** folder.
2. Select all items inside it (`Ctrl+A`) and copy (`Ctrl+C`).
   You should be copying, at minimum:
   - the hidden-ish folders **`.github`**, **`etl`**, **`web`**, **`data`**
   - files **`.gitignore`**, **`README.md`**, **`SETUP_GUIDE.md`**
3. Open the **`market`** folder you cloned in Part 3 and paste (`Ctrl+V`).
   - If asked to merge/overwrite, choose **Replace/Yes** for destination files.
   - Do **not** paste into a sub-folder like `market\indian-market-breadth`;
     the files must sit directly inside `market`.
4. Check that `market` now contains `.github`, `data`, `etl`, `web`, `README.md`,
   `SETUP_GUIDE.md` **next to** the hidden `.git` folder (turn on
   View → Show → Hidden items if needed to see `.git`).

## Part 5 — Commit and push (in GitHub Desktop)

1. Switch back to **GitHub Desktop**. You should see a long list of added files
   under **Changes** on the left.
   - Do **not** worry if `web/node_modules`, `web/dist`, or `__pycache__` folders
     exist on your PC — they are ignored automatically.
2. At the bottom-left, in **Summary**, type: `Initial dashboard`
   (the **Description** box can stay empty).
3. Click **Commit to main**.
4. Click **Push origin** (top bar). You should not see a "Publish repository"
   dialog because the repo already exists online; if you do, keep the name
   `market`, keep it public, and click **Publish repository**.

## Part 6 — Watch the first automatic run

1. Go to <https://github.com> and open your **`market`** repository.
2. Click the **Actions** tab. You should see a run named
   **Update data and deploy dashboard** (yellow dot = running).
   - If nothing appears after a minute, open **Actions → Update data and deploy
     dashboard** in the left sidebar, click **Run workflow** (branch `main`),
     then the green **Run workflow** button.
3. Click the run → click the job **update-and-deploy** to watch the steps.
   The first run normally takes **2–4 minutes** (it checks NSE data, installs the
   web packages, builds the page and deploys it).
4. When the workflow shows a **green tick**, open your site:
   **`https://<your-github-username>.github.io/market/`**
   - Example: if your username is `mhifa`, the address is
     `https://mhifa.github.io/market/`.
   - The **Settings → Pages** screen also shows the exact URL under
     "Your site is live at".
   - If the page shows 404, wait 1–2 minutes and refresh; or check that Pages
     source is "GitHub Actions" (Part 2) and re-run the workflow from the
     Actions tab.

✅ Done — the dashboard is live.

## Part 7 — Put it on your Android home screen

1. Open **Chrome** on your phone.
2. Go to `https://<your-github-username>.github.io/market/`
   (easy way to avoid typing: in Chrome on your PC, use the **Share** icon in the
   address bar → **Send to your devices**, then open it on the phone).
3. Tap the **⋮** menu (top-right) → **Add to Home screen** → confirm
   (Chrome may say **Install** first, then **Install** / **Add**).
4. An icon named **Market Breadth** is added. Open it from there any time — it
   opens full-screen without the browser address bar.
5. **Dark mode:** tap the moon icon in the header. Your phone remembers the choice.
6. **Tips for phone use:** the three tabs at the top switch between NIFTY 50,
   NIFTY 500 and All NSE Equities. Tap or drag a finger across either chart to
   see exact values for any day. The sector matrix is ranked by **3-month return**
   by default. Tap a sector card to see **all stocks in that sector**, ranked by
   their **3-month return** (with latest price and 1-day move as secondary
   detail). Use **Sort by** to reorder the sectors by another measure.

---

## How the daily updates work (nothing for you to do)

- Every weekday at **7:15 pm** and again at **9:15 pm IST**, GitHub runs the
  workflow `update-and-deploy` on its own servers.
- It downloads the new NSE end-of-day files, updates statistics, saves the new
  data back into your repository, rebuilds the page and republishes it.
  A normal run takes about 1–2 minutes.
- **NSE holidays / late publication:** if there is no new file, the workflow
  simply keeps the last available session — the site continues to show the
  latest trading day. The 9:15 pm run is the safety net for late files.
- **No new data is ever typed in by hand** — everything is fetched from official
  NSE files.
- The first run commits the database file (`data/market.db`, about 24 MB) and
  the dashboard data file (`web/public/data/data.json`) to your repository; you
  will see a commit named *"chore: update NSE market breadth data"*. Later runs
  only create a new commit on days when NSE actually published new data or
  changed an index constituent list.

### Manual refresh (if you ever want it right now)

1. On github.com, open your `market` repository → **Actions**.
2. Click **Update data and deploy dashboard** in the left sidebar.
3. Click **Run workflow** → keep branch `main` → click the green **Run workflow**.
4. After ~1–2 minutes the deployment is done. On your phone, close and reopen the
   app (or pull down to refresh in Chrome).

## Troubleshooting

| What you see | What to do |
| --- | --- |
| 404 at `https://<username>.github.io/market/` | Wait 2 minutes after a green run. Then check **Settings → Pages**: Source must be **GitHub Actions**, and the URL shown there must include `/market/`. |
| The run stops with an error at **Commit refreshed database** or **git push** | Go to **Settings → Actions → General → Workflow permissions** and select **Read and write permissions** → Save. Then re-run the workflow. |
| The run stops at **Deploy to GitHub Pages** | **Settings → Pages → Source** must be **GitHub Actions**. Fix it, then open the failed run → **Re-run all jobs**. |
| Data did not change after market close | NSE sometimes publishes later than usual. Try **Run workflow** manually (see above) after 8 pm. You can check the last run's log in the **Actions** tab — the `[prices]` lines show which sessions were downloaded. |
| A red run but the site still shows yesterday's data | That is safe — the old site and data stay live. Re-run the workflow later. If the next scheduled run succeeds it heals itself. |
| Phone still shows old data after a successful run | Close the app from recent apps and reopen; or in Chrome tap ⋮ → Refresh. |
| Phone shows a "stuck" page or wrong theme | Pull to refresh. Theme is stored per device; tap the moon/sun icon to change it. |
| Scheduled runs stop after a long break | GitHub pauses schedules after ~60 days with no repository activity. Open repo → **Actions** tab → enable / re-run the workflow. (Normal daily data commits keep the repo active automatically.) |
| Want to update text or design later | Edit files inside your local `market` folder on the PC → open GitHub Desktop → write a Summary → **Commit to main** → **Push origin**. Pushes containing code changes automatically rebuild and redeploy the site. |

## Optional: upload without installing GitHub Desktop (browser only)

If you cannot install GitHub Desktop, you can use GitHub's website instead:

1. On the empty `market` repository page, click the **uploading an existing file** link.
2. In File Explorer open `indian-market-breadth`, then drag these items into the
   browser's upload area: the folders **`.github`**, **`etl`**, **`web`** and the
   files **`.gitignore`**, **`README.md`**, **`SETUP_GUIDE.md`**.
3. Also drag **`data`** if you can — but skip **`data/market.db`** if GitHub
   rejects it (it is about 24 MB, right below the 25 MB web-upload limit). The
   first workflow run will fetch the full history and create the database
   automatically in a couple of minutes.
   - Never upload `web/node_modules` (delete it on your PC if it exists — it has
     thousands of files and is not needed). `web/dist` is also unnecessary.
4. Type a short commit message such as `Initial dashboard` and click
   **Commit changes**.
5. Continue from **Part 6**. (If the uploader struggles with whole folders, drag
   them one folder at a time or use GitHub Desktop.)

## Good to know

- **Public means visible:** the `market` repository and the site are public to
  anyone who has the link. Nothing secret is stored in it. The site is unlisted
  (no custom domain, no promotion, no analytics or cookies; the only browser
  storage used is your chosen light/dark theme).
- **Free forever:** GitHub Actions minutes and GitHub Pages hosting are free for
  public repositories, and the data comes from NSE's public archive files.
- **Data volume:** the database is about 24 MB and grows roughly 50 KB per trading
  day — far inside GitHub's limits.
- **Not investment advice:** this is a personal educational dashboard. See the
  disclaimer at the bottom of the page and in `README.md`.
