# Poway Automobile Online

Free-roam driving and mayhem in a real-scale Poway, California, in the browser. Steal cars, outrun the Sheriff,
tune your ride at the garage, and play with friends on one of five online servers: **Silverwood, Elysium,
Asgard, Avalon and Vaeloria**.

The town is built from real data: OpenStreetMap streets and buildings, USGS elevation and aerial imagery. Around it,
50 km of San Diego County each way (the beaches, La Jolla, downtown San Diego, Miramar, Escondido, the back country,
the edge of Tijuana) streams in as you travel, 2 km at a time, so only what's near you is ever loaded. It's built by
`tools/world` (see its README) into `assets/world`.

## Playing

- **Play online:** pick a server, then pick a username. The game asks for your name every time you join. Names must be
  unique on that server (case doesn't count), 3–16 letters, numbers or `_`. Don't use your real name. Online,
  everyone has the whole map; what you've explored offline is kept for free roam.
- **Free roam:** offline single player with jobs and story missions. A new game opens with Tommy's last night at
  Lake Poway; the story then opens up street crime a piece at a time (the pause menu's journal lists every crime and
  what unlocks it). Crimes only bring the Sheriff if somebody sees them: a deputy, a security camera, or a witness who
  gets to a phone. The map shows only what you've explored.
- **Character:** choose your look from the Microsoft Rocketbox cast. Other players see it.
- **Settings:** graphics presets from *Potato* to *Ultra*, picked for your computer automatically, plus dynamic
  resolution that lowers the render scale when the frame rate drops. From *Medium* up the sky lights and reflects in
  the scene and haze gathers in the valley; *High* adds ambient occlusion and sharper shadows near you. The *Look* is
  *Realistic* (bloom, eye adaptation, a film tone curve) by default, or the half-cartoon *Stylized* look.
- **Hide bad words and rude names** (Settings, on by default): online, swear words in chat show as `****` (spaced-out,
  leetspeak and look-alike letters included), and a player whose name is rude shows up under a made-up first name that
  suits their character. Turn it off to see what people typed. It only changes what you see; nobody else is affected.

Online you can see other players on the minimap and the big map (M), chat (Enter), check who's on (hold L), and
fight. Kills, deaths and busts show in the feed at the top of the screen.

**Crew garages (online):** three garages in town (the orange shed icon on the map) lead down a tunnel to worlds of
their own, played with whoever else is on your server:

- **Long Jump** (Lakeside Jump Club, Lake Poway Road): an 880 m dirt lane, a big wooden kicker, a landing strip between
  grandstands. The board ranks the distance from the lip to where your car first touches down (air time is the second
  number): it's what the crowd sees and the tyre tracks show, and it can't be stretched by tumbling. In the air, W/S
  and A/D straighten the car out for the landing; there's no glide or nitro up there.
- **Hide & Seek** (Midtown Crew, Poway Road): a walled downtown grid with heavy traffic and no cops. Each round one
  player, picked at random, seeks with a rocket launcher whose aim assist boxes the cars in view and locks onto the
  nearest one; everyone else starts in an ordinary car and has 30 s to disappear into the traffic, the parking lots or
  an alley. One hit and a hider is out; if anyone's still hidden after 3 minutes, the hiders win.
- **Races** (Kirkham Raceway, Kirkham Way): Kirkham Circuit (3 laps), Canyon Sprint (point to point over hills) and
  Poway Speedway (4 laps). T starts a time trial whenever you like; C puts you in the queue for a race against the
  others (it starts 15 s after a second driver joins, up to eight cars). Each course has a board of best times.

If the game server can't be reached (the site then plays online over Firebase), the garages still open: your browser
runs the same rules for you alone, so Long Jump and the races work solo, with your best times kept on this computer;
Hide & Seek needs other players. Offline, the doors stay shut and say so.

Inside, the exit tunnel (or K twice) takes you back to the garage door. Nobody can hurt anyone in there except the
seeker, and nothing counts toward kills and deaths. The server judges all of it: who's in which world, the jumps,
the checkpoints and times, the rounds and knock-outs, the boards.

Everything you own (money, cars in your garage, weapons, your look, your last usernames) is saved in your browser on
this computer. Nothing is stored on a server except what other players need to see while you're online: your name,
your look, where you are, and chat from the last hour.

## Running it locally

It must be served over HTTP (opening the file directly won't load the scripts):

```bash
python3 -m http.server 8642
```

Open http://localhost:8642/. Free roam works without anything else. URL options: `?gfx=potato|low|medium|high|ultra`,
`?grass=0..2`, `?join=silverwood` (straight onto a server: a link to send a friend).

### Online play against local emulators

```bash
npx firebase emulators:start --only auth,database --project demo-pw-auto-online
```

Then open http://localhost:8642/?emu=1 in two browser profiles (or one normal and one private window).

## Setting up the online servers (Firebase)

The servers are one Firebase Realtime Database, split into five areas. There's no server program to run: the
browser talks to the database, and `database.rules.json` decides what each player may write (only their own state,
names claimed one at a time, chat length limits, and so on).

1. Create a project at https://console.firebase.google.com (the free Spark plan is enough to start).
2. **Build → Realtime Database → Create database.** Start in locked mode; the rules file replaces that.
3. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable.** Players get an anonymous ID; no
   email or password.
4. **Project settings → General → Your apps → Web app (`</>`).** Copy the config object into `FIREBASE_CONFIG` in
   [`src/online/config.js`](src/online/config.js). These values are public by design; the rules are what protect the
   database.
5. Deploy the rules (and optionally the site):

   ```bash
   npm i -g firebase-tools
   firebase login
   firebase use --add               # pick your project
   firebase deploy --only database
   firebase deploy --only hosting   # optional: serve the game from <project>.web.app
   ```

The game also runs on GitHub Pages; only the database has to be on Firebase.

### Launching on Firebase (automatic deploys)

Once steps 1 to 4 are done, every push to `main` can deploy the site and the rules by itself
([`.github/workflows/firebase.yml`](.github/workflows/firebase.yml)):

1. In the Firebase console, **Project settings → Service accounts → Generate new private key**. That downloads a JSON
   key. It is a secret: never commit it.
2. On GitHub, **Settings → Secrets and variables → Actions**:
   - **Secrets → New repository secret**: name `FIREBASE_SERVICE_ACCOUNT`, value: paste the whole JSON file.
   - **Variables → New repository variable**: name `FIREBASE_PROJECT`, value: your project id (shown under Project
     settings → General).
3. **Actions → Deploy to Firebase → Run workflow** (or push to `main`). When it finishes, the game is live at
   `https://<project id>.web.app`.

Until the secret and variable exist, the workflow runs and does nothing.

**Hosting bandwidth:** a first visit downloads roughly 100 to 150 MB (people, ground, terrain, music, Poway High).
With an asset host set up (`tools/packs/README.md`, `server/assets/README.md`), that comes from the host and Firebase
Hosting only sends the page and its code (a couple of MB); a second visit downloads almost nothing. Without one, the
free Spark plan allows 360 MB of hosting downloads a day, about three new players.

**Limits on the free plan:** 100 simultaneous connections (20 per server here) and 10 GB of downloads a month. Each
player sends about 6 small updates a second while moving and nothing while standing still. A few friends playing in
the evenings fits easily; a busy public server would need the pay-as-you-go Blaze plan (set a budget alert).

**Trust model:** each game applies the damage it receives and reports its own position, so a modified client could
cheat. That's fine for playing with friends; it isn't an anti-cheat system.

## Layout

- `index.html`: the game (HTML, CSS, main script)
- `src/`: modules. `src/online/` (Firebase, remote players), `src/ui/shell.js` (menus, chat, feed), `src/gfx.js`
  (graphics presets), `src/post.js` (the looks), `src/skyenv.js` (sky light and reflections), `src/atmos.js` (height
  fog and aerial perspective), `src/cascades.js` (shadow cascades)
- `poway-data.js`: map data (roads, buildings, terrain) as `window.POWAY_DATA`
- `assets/`: models, textures, imagery, people, music
- `sw.js`, `assets-manifest.json`, `tools/packs/`: the asset packs. Players download `assets/` as a few zip files
  from an asset host of our own (`server/assets/`) and keep them; Firebase Hosting serves the page and its code, and
  stays the fallback for every asset. See [`tools/packs/README.md`](tools/packs/README.md)
- `vendor/firebase.mjs`: the Firebase JS SDK (Apache-2.0), bundled by `tools/vendor/build_firebase.sh`
- `database.rules.json`, `firebase.json`: Firebase rules and hosting config

## Credits

Map data © OpenStreetMap contributors (ODbL); `data/roads.json` (lanes, turn lanes, signs, crossings) is an extract of it and
is under the ODbL too. Building footprints also from Microsoft (ODbL). Aerial imagery: USGS
NAIP (public domain); the painted medians in `data/medians.json` and the school's roofs were read off the SANDAG / SanGIS 2023
aerial (public domain). Terrain: Mapzen / AWS Terrain Tiles, USGS 3DEP. Textures and trees: Poly Haven (CC0). Scratches, dust and finger marks: ambientCG (CC0). Bark, some leaves and the scrub's sprigs: SeedThree by SkyeShark,
higgs-foliage by jalexiscv and PolyPlant by Henry Luo (MIT, see `assets/nature/LICENSE-bark-leaves.md`; what each is for: `assets/nature/CREDITS.md`). Cars:
Sketchfab artists (CC BY and CC0; each model, its author, its link and its licence are in `assets/sf/CREDITS.md`). Aircraft: Poly by Google, Vojtěch Balák, Gilang Romadhan and jeremy via Poly Pizza (CC BY
3.0, see `assets/aircraft/LICENSE.md`). People: Marco is made here from Google's GNM body (Apache 2.0) and CC0 skin and cloth photographs (see `assets/humans/hero/LICENSE.md`), and so is the opening film's cowboy, who is only in the film; the others are the Microsoft Rocketbox Avatar Library (MIT, see `assets/humans/LICENSE-Rocketbox.md`); their animations are from Mixamo by Adobe, re-aimed onto the Rocketbox skeleton by `tools/humans/mixamo.mjs` (the clips are listed in `tools/humans/mixamo.json`). Outlaws: rigged characters from Sketchfab by
renderpeople and others (CC BY 4.0; each model, its author, its link and what was changed are in `assets/humans/outlaws.json`). Music: Kevin
MacLeod, incompetech.com (CC BY 4.0). Firebase JS SDK (Apache-2.0). meshoptimizer by Arseny Kapoulkine (MIT).

A fan-made game. Not affiliated with or endorsed by the City of Poway, Poway Unified School District or any business
shown.

Signs are lettered in typefaces from Google Fonts. Apache License 2.0: Chewy, Ultra, Smokum, Yellowtail, Permanent Marker, Rock Salt, Roboto Slab. SIL
Open Font License: Overpass, Stardos Stencil, Archivo Black, Montserrat, Nunito Sans, Poppins, Josefin Sans, Barlow, Barlow Condensed, Oswald, Anton,
Bowlby One, Kanit, Racing Sans One, Fugaz One, Lilita One, Passion One, Alfa Slab One, Bevan, Arvo, Rye, Holtwood One SC, Playfair Display, Cormorant
Garamond, Lora, Lobster, Pacifico, Mr Dafoe, Oleo Script, Kaushan Script, Leckerli One, Caveat Brush, Courier Prime.
