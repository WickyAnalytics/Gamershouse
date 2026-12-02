# Publish your boosting site (about 25 minutes, all free)

You need three free accounts: **GitHub** (hosts the site), **Supabase** (stores games, prices, orders and your login).
Until Supabase is connected, the site still works with the starter content (Aion 2 prices), but you can't edit it or receive orders.

## 1. Put the site on GitHub
1. Sign in at github.com → **+** → **New repository**. Name it e.g. `boost-team`. Public. Leave all boxes unticked. **Create**.
2. Click **uploading an existing file**. Unzip this project, select everything *inside* the folder (`index.html`, `assets`, `supabase`, `.nojekyll`…) and drag it in. **Commit changes**.
   (`index.html` must be at the top level. If `.nojekyll` is hidden on your computer, that's fine to skip.)
3. **Settings → Pages** → Branch **main** / **(root)** → **Save**. After 1–2 minutes your site is live at `https://<your-username>.github.io/boost-team/`.

## 2. Create the database and your login
1. Go to supabase.com → **New project** (name `boost-team`, generate and save the password, pick a region near you).
2. Open `supabase/setup.sql` in Notepad. **Replace `CHANGE_ME@example.com`** with the email you will log in with
   (you can list several: `in (lower('a@x.com'), lower('b@x.com'))`). Copy everything.
3. Supabase → **SQL Editor** → **New query** → paste → **Run**. You should see "Success".
4. **Authentication → Users → Add user → Create new user**: that same email + a strong password, tick **Auto Confirm User**.
   Add one user per admin.
5. **Authentication → Sign In / Providers → Email**: switch **off** "Allow new users to sign up" → Save.

## 3. Connect the site
1. Supabase → **Project Settings → API**. Copy the **Project URL** and the **anon / publishable** key (never the `service_role` one).
2. On GitHub open `assets/js/config.js` → pencil icon → paste both values between the quotes → **Commit changes**.

## 4. First login
Open your site, scroll to the footer and click the faint **Admin** (or add `?admin` to the address). Sign in.
A bar says "Your database is empty" → click **Import starter content** (once). Done: everything is now editable.

---
# Day to day

| I want to… | Do this |
|---|---|
| **Add a new game** (World of Warcraft…) | Home page → **+ Add game**. Fill name, tagline, colour, optional cover image. You land on the new game page. |
| **Fill its price list fast** | On the game page → **Import prices**. Copy rows from Excel / Google Sheets (columns: Category, Service, Price, ETA, Notes) and paste. |
| **Add / edit one service** | Game page → **+ Add service**, or **Edit** under any row. Leave Price empty (or write `Quote`) for custom quotes. |
| **Change a price** | **Edit** on the row → Price → Save. |
| **Reorder** | ↑ ↓ on a row, or ↑ ↓ next to a category title. |
| **Hide without deleting** | **Hide** on a row or game (only you see it, marked Hidden). Use "Coming soon" status for a game that is announced but has no prices. |
| **Change team name, headline, Discord link, colours** | Home page → **✎ Edit site settings**. |
| **Add boosters, reviews, FAQ** | The **+ Add** button in each section. Sections with nothing in them stay hidden from visitors. |
| **See orders** | Bottom bar → **Orders**. Set status new / in progress / done. Customers also get a ready-to-paste message to send you on Discord. |

Customers add services to an order, enter their name and Discord username, and press **Send order**. The order is saved in **Orders**, and they're told to join your Discord to confirm.

# If something goes wrong
| You see | Do this |
|---|---|
| Blank page / no styling | `index.html` isn't at the top level of the repo. Re-upload the files *inside* the folder. |
| "Admin isn't configured yet" | Step 3 not done, or wait 2 minutes and press Ctrl+F5. |
| "Invalid login credentials" | Wrong password, or "Auto Confirm User" wasn't ticked. |
| Saving gives a permission / "row-level security" error | You're signed in with an email that isn't in `setup.sql`. Edit `is_admin()` in the SQL Editor and run it again. |
| Site shows starter content only | The free Supabase project paused after a week with no visits. Open supabase.com → your project → **Restore**. |
| Changes don't appear | Press Ctrl+F5. Check the item isn't marked Hidden. |
