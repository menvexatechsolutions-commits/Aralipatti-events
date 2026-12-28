# Aralipatti Pongal Competitions — Intake

**Village:** Aralipatti, Sivagangai district, Tamil Nadu
**Event dates:** 15–16 January 2027 (2 days)
**Document date:** 2026-12-22 · updated with organiser's answers
**Mode:** LITE (intake + one combined spec)

---

## 1. The problem today

Everything runs on a notebook and printed sheets:

| Today | Pain |
|---|---|
| Rangoli: 3–4 judge teams walk to every house and mark out of 100 on paper, then all sit together and average | Slow. The whole team is stuck calculating while the event waits. Arithmetic mistakes are possible and hard to prove wrong. |
| Winner names written in a notebook after each game | Slow to write, easy to lose, nobody else can see it |
| Organiser assigned to each competition on a paper list | People forget who is running what; no single list to check |
| Villagers ask around to find out who won | No transparency; rumours and arguments |
| A new game means a new paper sheet | No record kept year to year |

## 2. What the app must achieve

1. **Transparency** — anyone, any time, can open a public page and see the winner list. No login.
2. **Speed for rangoli** — the average is computed the moment the last judge team submits. Nobody sits and calculates.
3. **Digital winner entry** — the organiser taps the places on a phone the moment a game ends.
4. **Digital organiser assignment** — admin assigns one organiser per competition; each organiser sees only their own games.

## 3. Competitions

### 3.1 Men (adults)
- Rope pulling (team)
- Cricket (team)
- Volleyball (team)
- Lucky circle
- Slow cycle race / bike race

### 3.2 Women (adults)
- Rope pulling (team)
- Lucky circle
- Lemon on spoon

### 3.3 Kids
Age groups: **Under 5, Under 10, Under 15** — read as *under that age*: **Under 5** is ages 1–4,
**Under 10** is 5–9, **Under 15** is 10–15. **Boys and girls run separately.**

Games: running race, frog race, sack race, lemon in spoon, slow cycle race, stone picking,
apple eating in a water tub, snack eating race. More will be added later.

### 3.4 Rangoli (kolam)
- Colour powder only (rule).
- **Every** entry gets a motivational gift; the winning places get the big prizes.
- 3–4 judge teams. Each team visits every house and marks it out of 100.
- Winner = highest average of the judge-team marks.
- Roughly **100–150 houses** expected.

### 3.5 Open to all (அனைவரும்)
A fourth category alongside Men, Women and Kids. No age group, no boys/girls split — anyone in the
village may take part, young or old.

- **Pot breaking (uri adi)** — players register in advance.
- More competitions can be put in this category as they are decided.

### 3.6 Lucky circle
- The app does **not** run the draw. The organiser simply records who won.

## 4. Five kinds of competition (this drives the whole design)

| Kind | Examples | Who takes part | How the winner is decided |
|---|---|---|---|
| **Race / individual** | running, frog, sack, lemon-spoon, stone picking, apple-in-water, snack eating, slow cycle | No registration — organiser records the winners as they finish | Organiser enters the winning places |
| **Team game** | cricket, volleyball, rope pulling | Teams registered in advance with player names | Organiser records the winning teams |
| **Judged** | rangoli | Houses, entered by the admin or added by a judge on the spot | App averages the judge-team marks and ranks |
| **Registered individual** | pot breaking | Open to anyone, registered in advance | Organiser enters the winning places |
| **Chance** | lucky circle | Walk-up | Organiser records the winner; no draw logic in the app |

## 5. Decisions taken

| # | Decision |
|---|---|
| D1 | **Language:** Tamil by default, with an English toggle. Names typed in either script. |
| D2 | **Rangoli marks:** each judge team enters marks on their own phone. No team sees another team's marks until everyone has submitted. |
| D3 | **Registration:** both models. Pre-registration for pot breaking, cricket, volleyball, rope pulling. Winner-only recording for running and the other races. |
| D4 | **Public results:** open page, no login, reachable from a QR code on a poster. Searchable by name. |
| D5 | **Corrections:** every change to a result is logged — who, when, and why. |
| D6 | **Project folder:** `F:\src\aralipatti-pongal` |
| D7 | **Dates:** 15 and 16 January 2027. |
| D8 | **Age groups:** Under 5, Under 10, Under 15, read as *under that age* — Under 5 = ages 1–4, Under 10 = 5–9, Under 15 = 10–15. No overlap, and no gap before the adult games at 16 (D28). Boys and girls separate. Age is taken as the parent states it — **no proof is checked**. |
| D9 | **Two numbers per competition, both set by the admin.** **Places** is how many winners are recorded and named (say 5). **Big prizes** is how many of those get the real prize (say 3). The places below that — 4th and 5th — are recorded, named publicly, and marked as motivational. The organiser may record fewer winners than the places allow. |
| D10 | **Participation gift**, separate from the above: a small gift for everyone who took part but did not place at all. This is what rangoli uses — every house that makes a kolam gets one, and the places get the big prizes on top. Switched on or off per competition. |
| D11 | **Rangoli ties:** if a tie affects a prize place (the first 5 or so, whatever cap the admin set), the judges decide between the tied houses. Below that it does not matter — everyone outside the places receives the same motivational gift. |
| D12 | **Results are not public until the admin approves them.** The organiser enters, the admin approves, then it appears publicly. |
| D13 | **What is shown publicly about a child:** name and father's name only. No street, no house number, no photo. |
| D14 | **Mobile signal is available at the ground** — the app can be online-first. |
| D15 | **Prizes are not shown on the results page.** The admin hands them out and announces them at prize-giving. |
| D16 | **Participation counts may be shown publicly** (e.g. "42 children took part in the 5–10 boys' running race"). |
| D17 | **History is kept for 5 years.** Past years are archived as JSON to keep storage small. |
| D18 | **Admin:** Yogesh, to start. He adds the other admins, organisers and judges himself. Everyone involved has a smartphone. |
| D20 | **One language at a time.** The Tamil/English toggle switches the whole interface; labels are never shown in both languages at once. Tamil is the default. |
| D21 | **Rangoli is judged by house**, not by team or group: house number plus owner name, 100–150 of them. |
| D22 | **A house with no kolam is marked 'did not enter'**, never given 0. Such houses are left out of the averages and counted separately. |
| D23 | **Judges work from a house list** they can search and tap into, not Prev/Next alone; and they end with a deliberate finish-and-submit, which is what unlocks the averaging. |
| D24 | **No race times are recorded.** Places only. |
| D25 | **The public home page is the invitation itself** — a poster-style page with the dates, the programme and a button to the winner list, so the admin shares one link as the invite to people outside the village. |
| D26 | **The rangoli tie flag appears only after every team has submitted**, so it cannot leak the standings. |
| D28 | **Age floor for the adult games: 16.** Anyone aged 16 or over may enter the men's and women's competitions. |
| D29 | **Judges build the house list as they walk.** Nobody types it in beforehand. A team reaches a house, searches the shared list, and adds it if it is not there — door number where there is one, owner's name, street — then marks it. The list is live and shared, so the next team finds the house already there and only marks it. The admin can still pre-enter houses, but need not. |
| D30 | **A house is averaged over the teams that marked it**, not only over houses every team reached. A house must not lose because one team ran out of daylight. The screen always shows how many teams marked it, so a 3-of-4 house is never mistaken for a 4-of-4 one. |
| D31 | **Door numbers are optional.** Some houses have one, some do not. Where there is a number it is what matches two teams' entries; where there is none, the app warns a judge if a similar name is already on the list, but still lets them add it — two houses really can belong to men of the same name. |
| D32 | **A house may carry a mobile number, and it settles identity.** A name can be spelled two ways by two judge teams, and a door number can be missing or unreadable; a mobile number is neither. Optional — some households have none and some will not give one, and a judge at a gate must never be stuck. **Never public**: the public may read a house's owner name and nothing else (D13), and that is enforced by column grants, not by what a screen chooses to show. When a team adds a house that is already on the list, the app names whose house it is so they can go and mark it instead. |
| D33 | **Two controls when a judge adds a house: the mobile number and the name.** The number settles it; the name catches the moment somebody mistypes a digit, because 9811100001 and 9811100002 are both valid numbers and the number alone would cheerfully create the same Murugan twice. A near-match is a warning, never a refusal. |
| D34 | **A judge may record "no kolam here", but only before any team has marked the house.** The judge standing at the gate is the one who knows. Once a team has given a mark, saying "no kolam" would quietly delete that team's work, so from then on it is the admin's call. |
| D35 | **A mark always wins over "no kolam".** If one team finds no kolam and a later team marks the house, the house comes back into the ranking — a mark is positive evidence the kolam exists. A trigger, not a line in a screen, so it holds however the mark arrives. |
| D36 | **While judging is on the admin sees counts, never marks.** How many houses each team has marked, and who has finished. Enough to chase a slow team; not enough to know what anyone scored. |
| D37 | **The admin writes the invitation, the app does not generate it.** An ordered list of lines — a time and what happens — each in Tamil and English, added, reordered and removed on the share screen. The competition list is one button away as a starting point, and is what an unedited invitation falls back to, so the page is never blank; but once the lines are in the editor they are ordinary text, and changing a competition's time later does not reach back and rewrite them. |
| D38 | **Times are shown in village time, formatted on the server.** A relative opening the invitation from Singapore or Dubai must read the hour the competition starts in Aralipatti, not their own. The same reason the repeated entries are collapsed: *running race* exists once per age group, and six identical lines is not a programme. |
| D39 | **The QR points at the production URL, never at the page the admin happens to be on.** Printed from a Vercel preview deployment, a QR would send the whole village to a preview that disappears — and a QR on a wall cannot be corrected. |
| D40 | **The QR is drawn on our own server.** Handing the URL to a QR website would mean telling a third party where the village's results live. |
| D41 | **The public pages read through the anonymous client**, the same one a stranger with the link gets — never the service key. If a policy or a column grant were wrong, the page would break rather than quietly leak. The public page is the one place where being wrong is permanent: a screenshot of a child's street address cannot be unpublished. |
| D42 | **The admin and that competition's own organiser may register, nobody else.** The same rule that already governs entering winners, so there is one rule to explain rather than two. Before this, any organiser could edit any team's squad with nobody able to see who did it. |
| D43 | **Villagers do not register themselves.** No public form. Registration happens at a desk or over the phone and whoever is collecting names types it in — nothing to moderate, and no stranger entries from a link shared on WhatsApp. |
| D44 | **A team is recorded with its name, captain and every player.** The full squad, which is also what makes D45 possible. |
| D45 | **One player, one team per competition.** Enforced by the database, not a warning: two teams fielding the same man is a dispute on the day, and the second organiser to type the name should find out while typing it. Names are compared with case and spacing ignored, so "Raja  Kumar" and "raja kumar" are the same man. |
| D46 | **An organiser may name a stand-in for their own competition.** Somebody called away by work hands the game to another organiser rather than the admin reassigning it on the busiest morning of the year — and the organiser keeps the competition, so they can pick it up again when they return. A stand-in can do everything on that one competition and nothing anywhere else. |
| D47 | **A stand-in must already have an account, and cannot name further stand-ins.** Creating accounts means setting roles and PINs, so an organiser who could do it could make themselves an admin; accounts stay with the admin. And one hand-over must not quietly spread to people the organiser never agreed to. Every add and removal is written to the audit log, because this is a permission change. |
| D48 | **A result has exactly one subject.** When the winner is a registered team the result holds the team's id alone, with no second copy of the name to drift out of step with the registration. A team that has won a published prize cannot be deleted — the app says so plainly rather than failing on a constraint nobody can read. |
| D49 | **The public pages carry a quiet sign-in link.** The organisers and judges work from phones and reach the app through the same link everyone else has; expecting them to remember and retype a URL is how people end up locked out at 7am. |
| D50 | **Nobody is ever expected to remember a path.** Every signed-in home carries the same footer — home, results, public page, account, sign out — and the two screens of one competition link to each other. Before this a judge reaching their house list had no link out of it at all, not even to sign out, and `/results` could only be reached by typing it. On the day, in a field, that is the same as the screen not existing. |
| D51 | **The prize list is printed on paper, with a tick box beside each name.** It is read standing up, in front of a crowd, in poor light, by somebody holding a microphone in the other hand. A competition is never split across two sheets: reading the second place off the next page is how a name gets missed. |
| D52 | **The CSV carries a byte-order mark.** Without it Excel reads the file in the system codepage and turns every Tamil name into rubbish. |
| D53 | **The restore rehearses by default and overwrites only when told to.** `npm run restore -- file.json` runs the whole restore inside a transaction and rolls it back; `--confirm` commits. The first time anyone runs this will be a bad morning, so the rehearsal has to be what happens by accident, not the overwrite. |
| D54 | **A PIN is four digits, not six.** Six was never a security decision — it was Supabase's minimum password length leaking into what a person standing in a field has to remember. The lockout is what actually stops guessing: five wrong tries locks the account for fifteen minutes, so 480 attempts a day against 10,000 combinations. A four-digit PIN is padded with a fixed, public prefix before it reaches Supabase; the six-digit PINs already issued pass through unchanged and keep working, so nobody is locked out by the change. |
| D55 | **The donation book is in the app, and the total is added up by the database.** Donors, amounts in paise, cash / UPI / in kind, with the date and who recorded it. Every change is logged like a result is, because a figure that moves with nobody's name against it is how a village collection loses its name. The donor list is **not public until the admin turns it on**, and when it is, only the name, the town and the amount are shown — never the mobile number, never the private note, never who recorded it. |
| D56 | **A team win prints one line per player, not one line per team.** Eleven people take a gift home when a cricket team wins. "Thendral XI — 1st" is a list nobody can hand prizes from, so the prize list and the CSV expand a team result into its registered squad, each line carrying the team name. A team with no squad registered still prints its own line, so the gift table has something to write on. |
| D57 | **A competition can give up to 200 places, not 10.** Ten was a limit invented for running races and applied to everything. Rangoli gives prizes to the top fifty of a hundred-odd houses. Above ten places the admin screen shows a box to type the number into rather than a plus button nobody is going to tap fifty times. |
| D58 | **The rangoli standings are the prize list, with one cut line.** One button sends the top N houses — N being the rangoli competition's own prize-place setting — to the approval queue as ordinary results, so they go through the same approval D12 requires of everything else. Below the cut line, every other house that made a kolam appears as the small-gift list: a sheet to read from while handing gifts out, never written into the results, never public. No separate gift sheet, and no second place for the same facts to live. Running the button again replaces what is still waiting and leaves anything already approved alone. |
| D59 | **Every button knows when it is busy.** It shows a spinner, greys itself out, and refuses the second tap outright — the last of those because `disabled` arrives a frame late on a slow phone, and the tap that causes the trouble is the one in that frame. Before this, an organiser on one bar of signal tapped Save three times and got three identical winners in the queue. Navigation gets the same treatment: a spinner appears the instant a tap starts, because every screen is rendered fresh against a database in Mumbai. |
| D60 | **The house mobile number is hidden, not deleted.** Asking a stranger at their gate for a phone number before judging their kolam is a worse first sentence than it looked on paper. The field is gone from both house forms; the column, the policies that keep it from the public, and every line of code that writes it are left exactly as they are, so bringing it back is uncommenting one block. Matching two teams onto the same house now rests on house number and owner name, with the near-match warning (D33) doing the work the number was there to help with. |
| D61 | **The functions run in Mumbai, beside the database.** Vercel was running them in Washington DC while Supabase sat in Mumbai, so every query a page made crossed the Pacific and came back. A phone in Aralipatti was waiting on a round trip to America for each one, several per screen. One line in `vercel.json`. |
| D62 | **Every section has a skeleton screen, and a tapped tile says so itself.** The skeleton is the shape of the real page — maroon header already there, card-sized blocks where the cards will be — because a spinner on an empty page says "wait" while this says "it is coming, and here is where it will be". The tile that was tapped dims and grows its own spinner the moment the navigation starts, before the new page has rendered anything at all. |
| D63 | **The judge's list is two tabs: Pending and Done.** Pending is every house with a kolam that this team has not marked — including the ones another team found and already marked, which is the point of the shared list. Done is this team's own marks, plus the houses recorded as having no kolam, because those are settled and have no business cluttering a to-do list. A judge in a street has one question — which houses still need me — and the tab answers it. |
| D64 | **A house shows which teams have been to it, with a tick box each, and never their marks.** "Team B ✓, you ☐" tells a judge what to do next; the mark itself stays with the team that gave it until everyone has submitted (D2). This is a narrow `SECURITY DEFINER` window returning a pair of ids — there is no mark column in its result for anybody to read, by accident or otherwise, and a test fails if one ever appears. A signed-out visitor cannot open the window at all. |
| D65 | **An account nobody granted can do nothing.** Supabase's sign-up endpoint is open by default and the anon key that reaches it is in every copy of the page, as it has to be — so the question was never "can a stranger make an account", it was "and then what". Every policy in this app keys off the `profiles` row rather than off being signed in, so a stranger has an `auth.users` row, no profile, and every door shut: no unapproved result, no mark, no house, no phone number, no donation, no child's name, no audit log, and no way to give themselves a role. 19 checks hold that true, and one of them fails if an account ever exists that the app does not know about. Public sign-up should still be switched off in the Supabase dashboard — it is one toggle, and it stops the table filling with junk — but nothing rests on it. |
| D66 | **A judge may read the other teams' names, and nothing else about them.** The row policy correctly gives a judge one row — their own — because that row carries `submitted_at`, and whether another team has finished is the admin's business. But the tick boxes say "team B ✓, you ☐", and without team B's name the list drew one chip and the row was pointless: team A marked a house and team B's screen could not say so. So the names come through a window carrying id and name only. A stranger with the link can already read team names, so this gives a judge less than the public already has; it exists only because the row, rightly, hides the rest of itself. |
| D67 | **The admin sets how many judge teams go out, on the morning.** Four are seeded; on the day it may be two or three. This is not cosmetic: the averages stay shut until every team on the list has finished, so one team that exists and never walks the village holds the whole result up all day. Add, rename and remove from the rangoli screen. **Removing is guarded by the database**, not by the screen — `rangoli_scores` cascades on that key, so deleting a team that had been out would have taken its marks with it, silently, and changed every average it touched. A team that has marked nothing and has nobody signed in to it can go; anything else is refused with a sentence saying what to do instead. Every change is logged, because the number of teams changes what an average means. |
| D68 | **The app never sends an email, and must not start.** Accounts are created already confirmed (`email_confirm: true`), so no confirmation is sent; sign-in is a phone number and a PIN. The only path that sends anything is Supabase's own public sign-up endpoint, which should be switched off. Every address here is `<phone>@aralipatti.local`, a domain that cannot exist — any mail to one bounces by design, and a bouncing project gets its sending restricted. Nothing in the app would notice, but it is a warning that should never have been triggered. |
| D69 | **Publishing the rangoli result is one press, not two.** It was: send the top N to the approval queue, then walk to the approval screen and approve them — the same person, minutes apart, with a crowd waiting. The approval queue exists because an organiser records a winner and an admin checks it before the village sees it (D12); rangoli has no organiser in the middle. The admin presses the button standing in front of the standings, with the tie warnings on the same screen, so the press **is** the check — confirming again on a screen showing less than the one they were already on was a second walk, not a second pair of eyes. The press asks "are you sure" first, and says so differently when a tie is unresolved. Anything already published is left where it is; correcting it needs a reason, which is a decision for a person. |
| D70 | **The dates on the poster come from the event, not from the app's own wording.** They were a fixed line in the dictionary — "15–16 January 2027" — so an admin could change the event's dates and the page everybody reads would carry on saying the old ones. They are written out from the event row now, on the server, in whichever language is showing, and the event's name and dates are editable on the share screen. A `date` column carries no time, so it is read in UTC: giving it a zone is how the 15th becomes the 14th. |
| D71 | **A competition's time is the admin's, and it is typed in village time.** `scheduled_at` was stored and shown but could not be set from any screen, so the public programme either came from hand-written lines or said "times will be announced later" forever. The box takes 07:00 and means seven in the morning in Aralipatti, with the offset pinned to IST rather than to whatever the admin's phone believes — the same rule the programme already used when printing them (D38). |
| D72 | **Every word on the public page is the admin's.** The village line under the header, the big title on the poster, the two lines over the donation board and the winner-list button were fixed text inside the app, so changing any of them meant a code change. Twelve settings hold them now, seeded with exactly what the page already said. The app keeps only its own furniture: field labels, the sign-in button, "times announced later". The editor was put in the page's own order, top to bottom, and the admin tile renamed, because "Share the invitation" is not where anyone looks to change words. |
| D73 | **A judge team that has finished adds nothing more.** The policy asked only whether the caller was in a judge team, never whether that team had sent its marks. A finished team could still put a house on the shared list; the mark was then refused by the lock trigger, the house never reached the standings, and the family got nothing with nobody told. Silent loss is the worst kind. The screen already hid the button - the hole was in the database, which is where it is closed. |
| D74 | **The admin can reopen a judge team.** Finish-and-send had no undo at all: a judge who pressed it at ten in the morning with three streets left was finished for the day, because nothing on any screen could clear the flag. Reopening asks for a reason, writes it to the audit log with the admin's name, and is refused outright once the result is published - reopening then would change marks the village has already been shown. A judge cannot reopen themselves, or finish would stop meaning anything. |
| D75 | **Publishing writes the whole ranking, not the prize places.** The rest of the houses existed only in an admin-only gift list, so the village saw three names and no sign of the other forty. The cut line is drawn on the page from the competition's own setting, because a cut line is a presentation, not a reason to withhold rows. The place cap still guards a race, where a ninth place among three is a typing mistake; for the judged competition it is a line, not a ceiling. |
| D76 | **What each judge team gave is not the public's.** The results page showed a table of every team's mark for every house, and the grant under it was open to anyone with the project URL, not only to someone reading the page. In a village where the judges are the neighbours, "team B gave my house 45" outlasts the festival. The average is the result. |
| D77 | **A published place carries the average it went out with.** Stored on the result row rather than recomputed, because the published list is a record of what the village was shown, and a mark corrected afterwards must not quietly rewrite a number somebody read off a poster. |
| D78 | **The marks are the admin's, not every signed-in account's.** D76 closed the public door and left the other one open: the policy said `to authenticated`, which is any account at all, including one that signed itself up and was granted nothing. The same was true of the standings function. Both ask for an admin now. The test that should have caught it passed for months because no team had ever submitted on this database - a check that passes because the window happens to be shut is not a check. |
| D79 | **People can ask for an account; the admin decides.** There was no way in at all: an organiser who turned up willing to help had to find the admin, and the admin had to stop what they were doing. This is deliberately not Supabase's own public sign-up, which makes a real account the moment a form is filled. What is written is a request - a name, a number, what they want to help with - and no account exists until the admin approves it, at which point the usual service-role path makes it and shows the PIN once. Anon never touches the table; it calls one function that does the checks a stranger cannot be trusted with. A number already known is told "sent" like everyone else, because whether a number is an account here is nobody's business. |
| D80 | **A published result can be taken back.** Correcting was the only thing on offer and it edits a typed name in place, which is no use when the wrong person was announced or when a whole rangoli list went out on marks that then needed fixing. Withdrawing deletes nothing: the row returns to the approval queue it came from, carrying the reason, and the audit log holds what the village saw and when it stopped. A whole competition comes back in one press, because half a list on the public page is worse than either whole state. Republishing is the ordinary approve. |
| D81 | **A judge may correct a house while nobody has marked it; after that it is the admin's.** A judge who mistypes a name at a gate and notices ten seconds later had to ring the admin on the busiest morning of the year. The moment any mark lands the house locks, because from then on it belongs to every team rather than to whoever typed it first. The identity columns - the event it is in, its id - are closed to a judge always, enforced by a trigger, because a policy cannot restrict columns and the UPDATE grant is table-wide. |
| D82 | **Deleting a house no longer deletes its marks.** `rangoli_scores.house_id` was `on delete cascade`, so an admin tidying a duplicate could wipe three teams' work on the real house - while the screen told them the delete had been refused, because the code believed a guard existed that did not. It is refused now by a trigger that names the house, the marks and the teams, with the foreign key set to `restrict` underneath so the guarantee does not rest on the trigger. A house standing in a published result is refused too, and told to withdraw the result first. |
| D83 | **"Has anybody marked this house" has to be asked by a function that can see.** The old policy asked it inline, and a policy body runs with the caller's privileges: a judge may read only their own team's marks, so to team A a house team B had scored looked untouched. The rule "only while nobody has marked it" quietly meant "only while MY team has not", which let team A call a house empty after team B had scored it. The same trap as every other one in this codebase, and the same answer: a SECURITY DEFINER helper. |
| D84 | **A tie is the admin's to settle, on the morning, in front of the standings.** Two houses on the same average both came out 1st and there was no 2nd; the admin was warned and given nothing to do about it, which is the worst of both. Three answers now, picked at the time: share the place with the next house 3rd, share it with the next house 2nd, or split it and say which house is announced first. The numbering is one choice for the whole list, because 1,1,3 in one place and 1,1,2 in another is not a list anybody can read; the split is per group, one tap on the house to go first. Settling a tie is audited, and can be put back. |
| D85 | **The judge's house list is scoped to the event that is running.** It never was, which was harmless only while one event had ever existed. The plan for 2028 is to start from 2027's list, at which point an unscoped query would have shown judges every house of both years, side by side, with no way to tell them apart. |
| D86 | **The person asking chooses their own PIN, and it is never written down.** Approving used to invent a PIN and show it once for the admin to read out, which meant a phone call for every account on the morning the admin has least time, and a number read aloud across a noisy ground. The PIN is deliberately NOT stored on the request: a chosen PIN sitting in a table for three days, readable by whoever can read the queue, is worse than the call it saves. Instead the auth account is made at the moment of asking, with no profile row - and an account with no profile can do nothing here, which is proved by nineteen checks rather than asserted. Approving inserts the profile; declining deletes the account, so the number is free to ask again. |
| D87 | **Somebody still waiting to be approved is told so, in words, at the sign-in screen.** Since D86 their account exists from the moment they ask, so the PIN works - but there is no profile behind it, and the old code signed them out with a bare server error. A person who typed the right PIN and was told something had gone wrong would ring the admin, which is the call D86 removed. Sign-in now looks the number up in the queue and says which of the three things is true: still waiting, not approved, or approved but given no job yet. Nothing is let through that was not let through before; the door is the same, it just has a sign on it. |
| D88 | **A home screen says what to do before it says what exists.** The admin home was nine identical white rows: a menu that waits for you to already know what you want. Every person who opens it - admin, organiser, judge - is a volunteer, not a user of apps, so the home screens are rebuilt on four rules. The screen opens with the one job that is actually yours today, as a sentence and a button, not a grey warning. One card is larger than all the others and it is the job that matters. No number is left bare: "2/3" means nothing in a field, "2 of 3 teams have finished" does. And nine rows of text become a grid with a coloured mark on each, because a tile is recognised where a list has to be read. Type went up about a quarter throughout, which is the change the older organisers will feel most. Kolam corners, a bloom watermark and warm paper grain make it look like the week it belongs to. Nothing moved and nothing was renamed: the same nine places, laid out so they can be found. |
| D89 | **The judge and organiser homes follow the same four rules, and a layout bug behind all three was fixed.** PendingLink has to read the navigation state from inside the link, so it puts a wrapper element between the anchor and the children - which meant a caller's `flex` and `gap` landed one level above the things being laid out. The admin hero drew its own number on top of its heading, and the to-do button broke onto two lines. The visual classes now go on the wrapper, with `outerClassName` for the few that must stay on the anchor, such as a place in a grid. On the organiser card the status chip moved out of the title row: long Tamil status words squeezed the title box until the name ran underneath the chip, so the chip now joins the wrapping meta row where the two can never collide, and its wording is short. The judge home gains a progress bar, the next house as a button, counted tabs and a 48px search field. Two stale strings went: the house search no longer offers to find by a mobile number that has been hidden since D60, and a competition waiting with the admin no longer says so twice on the same card. Checked by rendering all five states - including a sent judge team and an organiser with nothing assigned - at a true 390px and looking at them. |
| D90 | **You can change your own PIN, and the account page is worth opening.** It used to be one card with a name on it. It now carries the one fact each role wants to check about itself - a judge's team, an organiser's number of competitions - the committee's phone number as a button a stuck volunteer can press at 7am, and a way to change your own PIN. That last one removes the call to the admin on the morning they have least time. Three rules hold it: it acts on the signed-in user and never on a phone number in the body, or any judge could change the admin's PIN; the current PIN is required, or a phone left on a bench is a way to lock its owner out; and checking that current PIN goes through the same lockout as the sign-in screen, or it would be a way to try PINs all afternoon from inside a session. Proved by eight checks against a throwaway account: signed out refused, wrong current refused, a 2-digit new PIN refused, the same PIN refused, and after a real change the new PIN works and the old one does not. A nav label can no longer break the bar either - they truncate now, after "back to my work" wrapped to three lines and pushed the first item off the side of the screen. |
| D91 | **Nothing on the people screen happens on one tap.** Reset-PIN and turn-off sat side by side, both fired straight away, and both lock a volunteer out of their own account - one changes the PIN under them, the other closes the account. A thumb landing on the wrong one is not discovered until 7am on the day, by the person who can no longer sign in. Each now asks first, naming the person and saying what will happen: that their current PIN stops working at once and the new one is shown once, or that they cannot sign in until it is turned back on. The quiet answer is on the left and the one that acts is on the right, so the safe choice is where a thumb already rests. |
| D27 | **Four categories, not three: Kids, Men, Women and Open to all.** A competition in *open to all* has no age group and no boys/girls split, so the setup screen hides both. Pot breaking is the first one in it. |
| D19 | **Team formats:** both knockout and league, chosen per game depending on how many teams enter. Decided nearer the event. |

## 6. Main risk

**The event is 24 days away (15 January 2027).** Phase 1 must cover only what is genuinely needed on
event day. Paper stays as the backup this year — if the app fails, the event does not stop.

---

## 7. Still open

Nothing is blocking the build. The items below are settled on the day by the admin inside the app.

### Needs confirming

Nothing. Every age and category question is settled: Under 5 = 1–4, Under 10 = 5–9,
Under 15 = 10–15, adult games from 16, plus *open to all* with no age limit at all.


### Set by the admin in the app, no build decision needed

| # | Item | Who decides, when |
|---|---|---|
| Q5 | Number of judge teams (3 or 4) and who is on them | Admin, at the event |
| Q7a | How many tries each player gets at pot breaking | Organiser, on the day — not recorded by the app |
| Q8 | Knockout or league per team game | Admin, once team numbers are known |
| Q9a | Number of prize places for rangoli and lucky circle | Admin, per competition setting |
| Q18 | Who prints the poster carrying the QR code, and by when | To be decided |
