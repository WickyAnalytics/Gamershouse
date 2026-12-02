# Boost Team site

Static, no build step. Games, price lists, team, reviews and FAQ are editable from the live site after signing in.
Content lives in Supabase; without it the site shows `assets/data/seed.json`. **Setup: [SETUP.md](SETUP.md)**

```
index.html           page shell
assets/css/main.css  all styles (colours are variables at the top)
assets/js/config.js  Supabase URL + key  ← the only file you must edit
assets/js/app.js     routing (#/ and #/game/<slug>), cart, orders, admin actions
assets/js/render.js  HTML rendering (all content is escaped)
assets/js/admin.js   login, editor dialogs, orders inbox, price import
assets/js/schema.js  which fields each thing has (add a field = one line)
assets/js/data.js    database / login / upload client
assets/data/seed.json  starter content (Aion 2 price list)
supabase/setup.sql   tables, security rules, storage
```
Preview locally: `python3 -m http.server 8000` → http://localhost:8000
