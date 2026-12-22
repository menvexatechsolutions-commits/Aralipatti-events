# Dry run — Aralipatti Pongal 2027

**For: the organising team.** Read this through once before the day you rehearse. Print it, or keep
it open on a laptop while the rehearsal runs.

The point of a dry run is not to prove the app works. It is to find out what goes wrong **while it
still costs nothing**. A rehearsal where nothing goes wrong has told you nothing; a rehearsal where
three things go wrong on 2 January has saved you three things going wrong on 15 January in front of
the whole village.

So: do not help people. Do not stand over their shoulder and tap for them. Hand them a phone, tell
them what to do in words, and **write down every moment somebody hesitates**. Hesitation is the
finding. It is more useful than a crash, because a crash announces itself and hesitation does not.

---

## Before the rehearsal

These are yours, and nothing can be rehearsed until they exist.

| | What | Where |
|---|---|---|
| 1 | Create an account for every organiser and judge, **and for anyone who might stand in** | `/admin/people` |
| 2 | Assign an organiser to each competition | `/admin/competitions` |
| 3 | Put people into judge teams | `/admin/people` |
| 4 | Write the invitation and add a contact number | `/admin/share` |
| 5 | Take a backup, so the rehearsal starts from a known point | `npm run backup` |

**Give each person their PIN separately** — a message to each of them, not one group message with
everybody's PIN in it.

### What you need on the day

- **4 to 6 phones**, each belonging to the person who will use it on 15 January. Not your phone
  handed round. The whole question is whether *their* phone, on *their* network, works.
- One laptop for you.
- The printed paper sheets as backup, exactly as you would have them on the day.
- About **two and a half hours**.

---

## Who plays what

| Role | How many | What they need |
|---|---|---|
| Admin | you | laptop or phone |
| Organiser | 2 | own phone, own account |
| Judge team | 2 teams, 1 phone each | own phone, own account, each in a different team |
| Stand-in | 1 | own phone, an organiser account |

Two judge teams is enough to prove the averaging. Four is better if you can get them, because four
is what the day will have.

---

## Part 1 — Everybody signs in · 20 minutes

Do this **on the ground where the competitions will happen**, not in somebody's front room. Signal
at the ground is the thing being tested.

Give each person the link, the way they will get it on the day — a WhatsApp message.

**What each person does, in their own words, with no help from you:**

1. Open the link.
2. Scroll to the bottom of the invitation.
3. Tap **ஏற்பாட்டாளர் / நடுவர் உள்நுழைவு**.
4. Type their phone number and 6-digit PIN. Tap **உள்நுழை**.

**What must happen:** each person lands on their own screen — an organiser sees **என் போட்டிகள்**
with only their own competitions; a judge sees **வீடுகள்**.

### Write down

- [ ] How long from tapping the link to being signed in, for the slowest person
- [ ] Did anybody fail to find the sign-in button? **This is the most important question on the
      page.** If one person in six hesitates, it needs to be more obvious
- [ ] Did any phone fail to load the page at all, and where were they standing
- [ ] Did anybody type their PIN wrong, and did they understand the message

### Then test the lockout, deliberately

Pick one person. Have them sign out and type the **wrong** PIN five times.

**What must happen:** after the fifth, the account locks for 15 minutes and says so in Tamil.

Now the real test: **you** reset their PIN while they wait, and they sign in again.

```
npm run user:pin -- --phone <their number> --pin <new 6 digits>
```

> On 15 January somebody will lock themselves out. The question is not whether the lock works — it
> does. It is whether **you** can unlock them in under a minute while a race is waiting. If that
> command is on a laptop in your house and you are at the ground, the answer is no. Decide now where
> that laptop will be.

---

## Part 2 — Rangoli, both judge teams · 45 minutes

This is the part that replaces the sitting-and-calculating meeting, and the part most worth
rehearsing properly. **Use real houses.** Walk the street.

### Team 1 walks first

For each of **six houses**, the team:

1. Taps **புதிய வீடு சேர்**
2. Asks the household for a mobile number and types it
3. Types the owner's name, and the door number if there is one
4. Gives a mark out of 100
5. Taps **சேமி**

At one house that has no kolam, tap **இந்த வீட்டில் கோலம் இல்லை** instead of giving a mark.

### Team 2 follows, 15 minutes behind

For each of the same six houses, the team:

1. Asks the household for their mobile number
2. Types it into the search box
3. **Finds the house already on the list** and opens it
4. Gives their own mark

At **two** of the six houses, have team 2 do something awkward on purpose:

| Make them do this | What must happen |
|---|---|
| Type the number with one digit wrong | The house is **not** found by number — but the name warns them it may already be there |
| Try to add a house team 1 already added | Refused, and it **names whose house it is** so they can go and mark it |
| Mark the house team 1 said had no kolam | Allowed — the house comes back into the ranking |

### Write down

- [ ] **How long one house takes for team 1, and for team 2.** Team 2 should be much faster. If it
      is not, the search is not working the way it needs to
- [ ] Did a household refuse to give a mobile number? What did the team do? (The house should still
      be judgeable on name and street)
- [ ] Could they read the screen **in sunlight**
- [ ] Did anyone struggle to type Tamil names on their phone

### Then: nobody sees anybody's marks

While both teams are still judging, you open `/admin/rangoli` on the laptop.

**What must be true:**

- You see how many houses each team has marked, and whether they have finished
- **You cannot see a single mark.** Not one
- There are no averages anywhere

Now have team 1 open the app and try to find team 2's marks. **They must not be able to.**

### Then: finish and submit

Team 1 taps **முடித்து அனுப்பு**, confirms.

Have them then try to change a mark. **It must be refused**, and say so in plain Tamil.

Team 2 submits.

**The moment the second team submits, the ranking appears on your screen.** Time this. It is the
thing the whole project exists for.

### Check the arithmetic by hand

Take a piece of paper. Add up the marks for three houses yourself and divide. Compare with the
screen.

**Check the house that only one team marked especially.** Its average must be over **one** team,
not over two. The screen must say how many teams marked it.

- [ ] Hand arithmetic matches the screen, for all three houses
- [ ] The part-judged house is averaged over the teams that marked it
- [ ] If two houses tied, the tie is flagged

---

## Part 3 — Races and winners · 30 minutes

Run **three real races** with real children. Not a pretend list typed at a table — the whole point
is an organiser entering names while children are still milling about and somebody is asking when
the next race starts.

For each race the organiser:

1. Opens the race from **என் போட்டிகள்**
2. Types 1st, 2nd and 3rd, with father's names
3. Sends it for approval

### Make these things happen on purpose

| Do this | What must happen |
|---|---|
| Lock the phone halfway through typing the list, wait a minute, open it again | The half-typed list is **still there** |
| Turn mobile data off, type a list, turn it back on | Nothing is lost |
| Try to open another organiser's race | Not possible |

### Then approve

You open `/admin/approvals`.

- Approve one race. **It appears on the public page.** Check it on a phone that is not signed in
- **Send one back** with a reason. The organiser must see it has come back
- Correct one approved result. The app **must refuse without a reason** — check that it does

### Write down

- [ ] How long one race takes to enter, from the race finishing to the list being sent
- [ ] Was the organiser confident, or did they ask you something? What
- [ ] How long until an approved result shows publicly

---

## Part 4 — Registration and stand-ins · 20 minutes

### Register two cricket teams

An organiser registers two teams, with captain and **every player**.

Then: **put the same player in both teams.** It must be refused, and say why.

### Hand over to a stand-in

The cricket organiser taps **மாற்று ஏற்பாட்டாளர் சேர்** and picks somebody.

The stand-in, **on their own phone**, must then be able to:

- See cricket on their **என் போட்டிகள்**
- Register a team
- Enter the winner

And must **not** be able to:

- Touch any other competition
- Add another stand-in

Then the organiser removes them, and the stand-in loses access.

- [ ] Did the organiser find the stand-in button without being told where it was
- [ ] Was the right person in the list to pick? (If not, the account was never made)

---

## Part 5 — The things that break · 20 minutes

Do these on purpose. Each one will happen on 15 January.

| Break it | What should happen | Note what actually happened |
|---|---|---|
| Phone goes to 1% and dies mid-entry | Another phone can sign in to the same account and carry on | |
| Someone signs in on two phones at once | Both work | |
| Walk to the far corner of the ground | Page still loads, or fails clearly | |
| Turn off wifi and use mobile data only | Works | |
| Two organisers enter winners at the same moment | Both saved | |
| Open the QR with a phone camera | Lands on the invitation | |
| Type a wrong address, e.g. `/resultz` | A page offering the invitation and the winner list | |

---

## Part 6 — The paper, and getting back from it · 15 minutes

**Print the prize list and the paper fallback sheets.** Hold them.

- [ ] Can the prize list be read **standing up, at arm's length, in sunlight**
- [ ] Is there a tick box beside each name
- [ ] Is any competition split across two pages? (It must not be)

### The real test

Pretend the app is down for 30 minutes. One organiser records two races **on paper**, the way they
would.

Then type them in afterwards.

- [ ] How long did it take to catch up
- [ ] Did anything go in wrong

### And a backup

```
npm run backup
npm run restore -- <that file>
```

The second command changes nothing — it rehearses and rolls back. **Watch it count the rows.**

- [ ] Do you know where the backup file is saved
- [ ] Do you know which laptop will have it on 15 January

---

## At the end

Clear the rehearsal data before the event — houses, marks, results, teams, registrations.

```
npm run backup                 # first, always
npm run clear                  # counts what would go, changes nothing
npm run clear -- --confirm     # for real
```

It keeps the event, the competitions, the accounts, the judge teams, the settings and the audit
log. Those took work to set up and a rehearsal does not invalidate them. It also lets the judge
teams submit again, which they otherwise could not, having already finished once.

**Then take a fresh backup**, so 15 January starts from a clean, known state.

---

## What to bring back to me

Not "it worked". Bring:

1. **Every moment anybody hesitated**, and at which screen
2. **Every word anybody had to ask about** — wrong Tamil, confusing label, wrong button name
3. **The timings**: one rangoli house for each team, one race entered, approval to public page
4. **Anything that failed**, and exactly what was on the screen
5. **Anything slower than paper.** If the app is slower than the notebook at any point, that part is
   wrong and needs changing, whatever else it does well

Expect the findings to be about **wording and speed, not logic**. The logic has 198 automated checks
behind it. The wording has only ever been read by me, and I am not standing in a field in January
with a child asking where their prize is.

---

## Second rehearsal, around 10 January

Shorter — about two hours. Only two things:

1. **Everything that was wrong the first time, re-tested.** Not the whole script again
2. **Every single person signs in on their own phone, at the ground.** Every time. This is the one
   that is worth repeating, because it is the one that stops the day dead

---

## On the day

The paper notebook is on the ground as the backup. If anything fails, **write on paper and type it
in afterwards.** The public page catches up and nobody outside the village ever knows there was a
gap.

The app is there to save you the calculation meeting and the arguments about who won. It is not
there to be the only copy of anything.
