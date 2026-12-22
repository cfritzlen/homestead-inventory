# Porchlight — the plan

Working title in your brief: The Millerton Porch. Written 2026-12-20. Nothing here is built yet except the browser prototype in `prototype/`.

## 1. The name

**Porchlight.** A porch light left on means "we are thinking of you." It is also literally in the picture: the lantern on her porch. The parts keep their own names:

- **The Cardinal Post** — messages between the family and her.
- **Pollyanna Press** — the morning paper.

Other names I considered: "The Cardinal Post" for the whole thing (too narrow) and "Yeti's Porch" (sweet, but makes it about the dog).

## 2. Where it lives

In the homestead app, not the construction app. The homestead app already has what this needs:

| Need | What the homestead app already has |
|---|---|
| Family sign-in | Emailed sign-in links, households with owner and member roles |
| Private data per family | Row-level rules based on household membership |
| Private files | Private storage buckets (used today for family documents) |
| A caller that is not a person | The color chart's teacher link: a secret token checked by a server function |
| Things that happen on a timer | Database timers already run the daily mail scans |

| Recording a voice in the browser | The games' "grown-up's own voice" recorder, with a private `voice` bucket (added December 10) |
| Family photos | Kids Hub Photos, with a private `photos` bucket (added December 10) |
| Setting up a screen with no keyboard | "Sign in the kiosk by scanning its screen with a phone" (added December 10) |
| Sign-in for the children | Email and password sign-in beside the emailed link (added October) |
| Shipping server functions | They deploy by themselves when a change is merged on GitHub |

What it does not have yet, and this project adds: messages with a delivery time and an opened time, a limited key for a device outside your home, a status page for that device, and any way to notify your phone.

**One decision that differs from your kiosk.** The kiosk in your house signs in as you, with your whole family account. Her frame should not. It sits in another home on old software, so it gets its own narrow key that can only fetch and answer messages (section 4). The scan-with-a-phone step can still be reused to set the frame up: scan its screen once at your desk and it is paired.

**This folder is current.** It was 207 changes behind GitHub and was updated on 2026-12-20 to the December 10 state. The other copy (`C:\Users\zomha\homestead-inventory`) is now the stale one: it stops at September 25 and lacks everything in the last five rows above.

## 3. The frame: what is realistic

Findings from research on near-identical Pastigio frames (yours still needs checking by hand):

- **Replacing the operating system is not realistic.** Nobody has a working replacement for this chip family in a photo frame, and there is no safe way back if a flash fails.
- **The workable route:** keep the stock Android 8.1, install our own small app as the home screen, and switch Frameo off (reversible).
- **The biggest technical risk is the built-in web engine.** On a sibling frame it dated from 2017. The owner had to replace it with a 2022 version before modern pages would run, which needed full administrator ("root") access. That frame did grant root. Yours is unknown.
- **Unknown until the cable arrives:** the real chip and memory, whether it has a microphone at all, speaker quality, and whether the frame leaves a debugging door open on Wi-Fi.
- **Avoid Fully Kiosk.** It is the popular choice, and on these frames it has locked several owners out with a black screen.

**My recommendation: a small custom Android app ("the shell") that shows a web page stored on the frame.**

- The shell is the home screen, so it starts on power-up and restarts after a crash.
- The picture itself is a web page, the same code as the browser prototype. That means you can preview exactly what she sees from your own computer.
- The page is stored on the frame, so the porch still works with no internet.
- Updates arrive as a new copy of the page. The shell keeps the last good copy and goes back to it by itself if the new one fails to start.

**Challenge to consider.** If your frame turns out to have the 2017 web engine and no root access, the honest answer is different hardware: a Raspberry Pi behind a 15.6-inch touch screen. You already run Pis. It would be fully under your control, with a current, patched system. It would take more work to make it look like a finished object. I would decide this in the first hour with the cable, before building anything for the frame.

## 4. Security

The frame is the weak point, not the family app. Android 8.1 stopped getting security fixes years ago. In 2025 researchers found a different brand of cheap photo frame downloading malware at startup; Frameo frames were not named, but the hardware comes from the same kind of factory.

How the design handles that:

- **The frame only ever calls out.** It talks to one address (the homestead server) over an encrypted connection. Nothing can call in. No router changes at her house.
- **The frame never opens a website.** Not the Times, not a link, nothing. It only shows our own page. This is what makes the old web engine tolerable.
- **Its own key.** The frame holds one long random key. The server keeps only a scrambled copy. You can cancel it from the admin page if the frame is ever lost.
- **It cannot see the family database.** It can ask one server function three things: "anything for me?", "she opened it", and "here is her reply."
- **Photos and voice notes are private.** The frame gets a link that expires in minutes.
- **The microphone is off unless she taps Record**, with a visible sign while recording. No wake word, no listening.
- **Before it ships:** debugging switched off, the Wi-Fi debugging door confirmed closed, Frameo and the factory update services disabled.
- **No remote control beyond a short fixed list:** reload, go back a version, set brightness, restart. There is deliberately no way to run arbitrary commands on it from afar.

Two things I recommend that are not software:

1. **Watch it on your own network first.** You have UniFi. Run the frame at home for a week or two and look at what addresses it contacts. If it talks to anything unexpected, we know before it reaches her house.
2. **Put it on her guest Wi-Fi if her router has one.** That keeps it away from her computer and phone. It is one phone call, once.

## 5. Creative direction

Keep from the mockups: the porch as the whole screen, the clock top left, the weather top right, Yeti at left, the cardinal on the railing, the evergreen and ivory panels, the sun and moon faces.

Change or watch:

- **The cardinal never nags.** No counts, no badges, no repeating chime. If a message is unopened by night, the cardinal tucks in and sleeps on the railing and is still there in the morning.
- **Nothing arrives loudly at night.** During quiet hours the cardinal lands silently and the screen stays dim.
- **Pollyanna Press must be chosen by a person.** Automatic "good news" will disappoint someone this sharp. The system can suggest; you approve.
- **The artwork is the real work.** The prototype is drawn in code so we can test the behavior. The finished porch needs painted layers: one master painting of the view, then the same view in four seasons, the porch as separate pieces, Yeti in four poses, and the cardinal in flight. The light, sky and weather are then added by code on top. This is the only way it stays "the same place" in every season. Your photos of Yeti go in here.

Ideas to add:

- **The lantern as a hello.** One tap on your phone makes her lantern glow warmer for a minute. One tap on her lantern shows on your phone. Presence with no words, for the days nobody has anything to say.
- **A true sky.** The moon in its real phase, the Geminids and Perseids on their real nights, the days visibly lengthening after tomorrow's solstice. A line in the corner: "two more minutes of light than yesterday."
- **The right birds.** Juncos in winter, a hummingbird in July. She will notice.
- **Your voice reading the Press**, not a computer voice.
- **A child's drawing pinned to the porch post**, changed whenever one of the children sends a new one.
- **Occasions.** Her birthday, the first snow, the first day of school: small changes in the scene that she finds on her own.
- **A book at the end of the year** of everything the cardinal carried.

## 6. How it works

**Data (new tables in the homestead database, all tied to your household):**

- *Devices* — the frame: its key, last check-in, versions, settings such as brightness and quiet hours.
- *Messages* — who sent it, which way it is going, the text, when to deliver it, and the times it was sent, landed, and opened.
- *Message media* — the photos and voice recordings attached to a message.
- *Editions* — each Pollyanna Press: date, headline, the write-up, source and link, your note, optional narration, and whether it is a draft or approved.
- *Check-ins and errors* — what the frame reports, kept for 30 days.

**Media:** one new private storage bucket. Photos are shrunk on the phone before upload.

**Messaging:** the frame asks the server every minute. It downloads the photos and audio first, and only then does Yeti lift his head and the cardinal fly in, so playback is instant. Scheduled messages are sent to the frame ahead of time with their delivery time, so a birthday surprise still arrives if her Wi-Fi is down that morning.

**Weather:** Open-Meteo, which is free and needs no account, fetched by the server and passed to the frame, using the town of Millerton and not her address. Sunrise and sunset are calculated on the frame so they work offline. If the weather is more than a few hours old, the scene falls back to a typical day for the season.

**Pollyanna Press and the Times:** the frame shows a short write-up in our own words with the source named. It never shows the article itself. For the full article, the edition can carry a small code she scans with her phone, pointing at a gift link you made. The Times gives subscribers a limited number of gift links; the exact number needs checking in your account. The Times also offers free listings of headlines and summaries for personal use, which can feed your list of suggestions. Sources that openly allow reuse (NASA, The Conversation, Knowable) can be used more freely.

**Your replies from her:** the homestead app has no way to notify a phone today. Simplest first step is an email when she replies. Phone notifications can come later.

**Remote care — what the app can do versus what needs deeper access:**

| The app can do it | Needs root or a cable |
|---|---|
| Online or not, last check-in, versions, errors | Updating the shell app silently |
| Brightness, quiet hours, theme | Restarting the whole frame |
| Sending a new version of the page, and going back | Replacing the web engine |
| A live preview of what she sees | Changing her Wi-Fi |
| A photo of the actual screen on request | Disabling Frameo and factory updates |

Everything in the right-hand column is done once, at your desk, before it ships.

## 7. Roadmap

1. **Now, no cable needed.** Try the prototype. Settle the name. Commission or generate one test set of painted layers to prove the art approach.
2. **Cable day (about an hour).** Read the real chip, memory, Android and web engine versions. Test root, the microphone and speaker. Decide: this frame, or a Pi.
3. **The family side.** Tables, storage, the server function, and a "Send a cardinal" page in the homestead app. The porch runs in a browser tab against real messages. This is already usable by the children.
4. **The frame.** The shell app, start on power-up, crash recovery, offline copy, updates with automatic going-back. Then one to two weeks at your house on UniFi.
5. **The Press, occasions and the admin page.**
6. **Send it.** Debugging off, doors checked, a one-page welcome card in the box.

## 7a. Cable day results (2026-12-21)

The frame was connected and checked by hand. Decision: **this frame, not a Pi.**

- **What it is:** Pastigio FRAME156, Rockchip RK3326, Android 8.1 (last patched November 2020), 2 GB memory, 26 GB storage, 1920 × 1080.
- **Web engine:** version 106 (2022). No replacement needed to run the porch.
- **Root access:** works with no prompt.
- **Connecting it:** a direct USB-C to USB-C cable never registers. It needs a USB-A to USB-C data cable (through the Surface dock). After the first cabled session, debugging runs over Wi-Fi.
- **No built-in microphone.** A small USB microphone in the frame's USB-A port works, but only when the app does the recording itself; a web page asking for the microphone gets silence. Recordings are made louder before playback because the microphone is quiet.
- **One usable USB port.** The frame's two ports share one controller, so the microphone and a computer cable cannot be used together.
- **Heat, found and fixed the same day.** Run as in a browser, the porch kept the processor at about 60% and took the frame from 51°C to 79°C in minutes, because any motion at all makes this frame redraw the whole picture 30 times a second. On the frame the never-ending motions (stars, clouds, mist, branch, breathing, lantern) now move together 4 times a second (`shell/www/frame-calm.js`), and snow and rain are drawn 10 times a second (`MP.fx.rate` in `porch/js/weather-fx.js`). Measured after the fix: about 17% and 60 to 63°C in clear weather, about 25 to 35% and 67°C in snow. Still to do: a run of several hours, and a look at what happens while Yeti walks or a video plays.
- **Test app:** `shell/` holds a first version of the shell: the porch stored inside the app, a Wi-Fi screen, and recording from the USB microphone. It is installed beside Frameo; Frameo is untouched.

Two requirements confirmed the same day:

1. **She sets up Wi-Fi inside the app.** Pick the network from a list, type the password, land on the porch. She never sees Android's settings (there is no way back out of them on this frame).
2. **The frame can be looked after from here once it is at her house.** The debugging link cannot do this: it only works on the same network and is switched off before shipping. Remote care is the check-in described in section 6: status, new versions of the page with going-back, brightness and quiet hours, all through the homestead server. This must be built and tested at home before the frame ships, because after that it is the only way in.

**The built-in speaker is fine once the app boosts speech (same day).** Recording and playback both work. Played plain, the paper's reading was far too quiet even with the frame at 15 of 15, and the sound chip has no further level control. With a boost applied in the app (bass below about 220 Hz cut, speech range lifted, level evened out and raised about seven times, then limited) at volume 15, it was judged very loud and great. The boost is now built into the frame app (`shell/www/frame-sound.js`) for every spoken recording, and the frame's volume buttons work while the porch is showing (the app handles them itself; Android ignored them). Still to do: hear a real voice message and the paper through the built-in boost, pick the starting volume, and boost videos too if they turn out quiet. A powered speaker on the frame's headphone jack stays as a fallback and is not needed.

**The frame's own key (same day).** Built as section 4 describes. The frame makes a random key the first time it runs and keeps it in the app; the page on the frame cannot read it. The server function `porch-frame` (deployed) checks a scrambled copy held in the new table `porch_frames` (`supabase/migrations/039_porch_frame.sql`) and then answers a fixed list of questions for that one household: messages, earlier letters, links to photos and recordings, landed, opened, hello, voice reply, the paper, the calendar. The frame is let in by adding its scrambled key to that table, and shut out by removing it. Before shipping: remove the test-only `js` and `js64` start-up options from the app, which let anyone on the same network with the debugging link run script in the page.

**The rule for shipping (said 2026-12-21): she does one thing, ever: type her Wi-Fi password.** Everything else is done before it leaves or from here afterwards. So before it ships the frame must: start straight into the porch on power-up and after a power cut; never show Frameo, Android or a system message; recover by itself if the page or the app stops; arrive with the microphone already plugged in; and be updatable from here (check in, fetch a newer porch page, go back a version if the new one fails). The aim is to ship within days, not weeks, so the at-home watching period shrinks to two or three days and the extras (bird feeder and the rest of 7b) follow over the air.

**Remote care, first version (same day, tested on the frame).** The app checks in every ten minutes through `porch-frame` (action `checkin`). Its report is kept as `frame/status.json` in the family's storage folder. It is told which porch page to show from `frame/current.json` beside it, fetches `frame/page-<version>.zip`, checks the fingerprint, and shows the new page on trial for 90 seconds; a page that does not come up is marked bad and the frame returns to the one before (`shell/src/.../Pages.java`). Three errands can be sent: reload, restart, back. `shell/publish-page.ps1` builds and sends a page, sends an errand, or shows the status. Tested: the frame let in by the family's script, real messages, letters, paper and calendar fetched; a good update kept; a deliberately broken update refused after 90 seconds and not tried again. Not yet built: a status view in the family app, night dimming, start on power-up, waiting for the router after a power cut, and updating the app itself (only the page can be updated from afar).

## 7b. Ideas to add later (2026-12-21)

Two rules for all of these:

- **No holidays.** The family does not celebrate them, so nothing holiday-themed, ever: no wreaths, pumpkins, or decorations tied to a date.
- **Porch only.** The background already changes with the season, the weather and the time of day. New touches go on the porch itself (the railing, the post, the floor) and never as a layer over the background. Snow on the railing in winter is already there.

The ideas, with the first one the favourite:

- **A bird feeder.** A different bird visits each day, with its name shown.
- **The real moon.** At night the moon shows its true phase.
- **Birthdays and anniversaries on the calendar.** Possibly with a balloon tied to the railing on the day.
- **A voice reply to a postcard.** She taps to record a short reply that goes back to the family. The frame needs its USB microphone for this. (Working on the frame as of 2026-12-21.)
- **Christmas music, all year round. Wanted sooner than the others (said 2026-12-21).** A playlist she can start and stop from the porch. This is a stated exception to the no-holidays rule above: music she chooses to play, not decoration. A little Santa on the porch: she taps him and the music plays, taps again and it stops (confirmed 2026-12-21). He needs painting in the porch's style, like the birds. Where the songs come from is open: a streaming account (Amazon Music and the like) cannot play inside the porch page and would mean putting another app and a sign-in on her frame, so the likely answer is song files the family is allowed to use, kept in the family's storage and fetched by the frame. Music should not go through the speech boost. The built-in speaker is small; the headphone jack could feed a better one.

Keep any new motion gentle and slow: on the frame, every moving thing costs heat (see 7a).

## 8. Still unknown

- The frame's real chip, memory, web engine, and whether it has a microphone.
- Whether root access works on your unit.
- Whether the homestead site is served from GitHub Pages or from your NAS today; the repository describes both.
- Whether the homestead repository is public. If it is, the code for this would be too (never the data or keys).
- How many Times gift links your subscription includes.
- Whether her router has a guest network.
