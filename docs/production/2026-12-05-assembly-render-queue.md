# Dirty City — Episode One assembly and render queue
December 5, 2026 · Editor handoff; repository inventory, not new rendered footage.

## Verified inventory (main, December 5)
The current index.html references the following existing MP4 paths under assets/movie/. File presence and page references were checked; this is not a fresh visual/audio review, rights clearance or live-device test.

| Source | File | Editorial use |
|---|---|---|
| Launch trailer | dirty-city-launch-trailer.mp4 | Trailer A source; keep existing published version |
| Cast reel | dirty-city-cast-reel.mp4 | Trailer B source; page labels it 81 seconds |
| Episode One | dirty-city-episode-1-radio-cut.mp4 | Approved baseline; documented length 41.605 seconds |
| Convoy | the-convoy-final.mp4 | Trailer C / opening action; seek authorized clean export |
| Escape | the-escape-final.mp4 | Trailer C / opening action; seek authorized clean export |
| Chapter Two | dirty-city-episode-2-cold-open.mp4 | Hold until story transition; do not reveal the two cases early |

### Character reference / existing intro pairs
Use assets/crew/realistic/ for portrait files, assets/movie/ for intro files. These are current page references, not permission to reuse unrelated speech as new dialogue.

| Character | Portrait | Intro |
|---|---|---|
| Dirty | dirty.webp | the-boss-final.mp4 |
| La Jefa | la-jefa.webp | la-jefa-intro.mp4 |
| Dread | dread.webp | dread-intro.mp4 |
| Black Ice | nadya.webp | nadya-intro.mp4 |
| Sheikh | sheikh-oil.webp | sheikh-intro-cinematic.mp4 |
| Connect | connect.webp | connect-intro-cinematic.mp4 |
| Tank | tank.webp | tank-intro.mp4 |
| Jobber | the-jobber.webp | the-jobber-intro.mp4 |
| Outlaw (published, provisional for new narrative generation) | outlaw.webp | outlaw-intro-cinematic.mp4 |

All nine existing intros are referenced by the page. Do not regenerate an intro just because it appears in the script. Do not swap faces, voices or wardrobes. Existing Outlaw footage stays intact; older screenplay conflict remains unresolved.

## Ordered assembly gates
| Order | Sequence | IDs | Source seconds if every shot rendered | Gate |
|---|---|---|---:|---|
| 0 | Existing radio cut | existing | 41.605 (documented) | Preserve audio and picture from 24.800 onward, cut at 32.938 |
| 1 | The Duplicate | E1-P01–P05 | 40 | Manifest + harbor blackout + Dirty's instruction |
| 2 | The Terminal Call | N01–N09 | 72 | Shared call established; N08 held |
| 3 | Underground Meeting | U01–U12 | 96 | Photo and voicemail established; U11 held |
| 4 | The Betrayal | B01–B10 | 80 | Future-dated photograph reveal; B09 held |

36 planned shots (288 raw seconds) across the four unrendered sequences; 3 provisional Outlaw shots held, leaving at most 33 other generations before reuse or retakes. At the previously reported 10 credits per clip, the theoretical ceiling for those 33 single attempts is 330 credits; verify actual price and balance. This is NOT the 15-minute completed film or its budget. Actual accepted runtime depends on footage, trims and additional coverage.

## First 50 credits, only if renewed balance and price confirmed
Check for previously accepted takes first. Generate in this priority order: E1-P03 (Connect: duplicated signature), E1-P04 (Dread: blackout), E1-P02 (Dirty reacts), E1-P05 (Dirty's instruction), E1-P01 (La Jefa silent reaction) only if an approved matching vehicle reaction is unavailable. If P01 is reusable, prioritize N01 (Connect receives call) once The Duplicate is complete. Do not render later sequences instead of missing earlier narrative dependencies. Stop and review after each take.

## Trailer editing without new generations
A: assemble from existing launch trailer and approved Dirty arrival/establishing clips. B: select individual moments from cast reel and existing intros, retaining correct order, names and approved voices. C: select convoy, escape, radio exchange and the new manifest/blackout only when rendered and accepted. Maintain existing published trailer until replacements are verified. Seek authorized clean source exports rather than obscuring watermarks.

## Audio sync workflow
- Keep existing radio preview master intact; do not stretch or rerecord La Jefa's voice.
- Separate new dialogue, room tone, effects and original/licensed score. For each new line, check actual onset/end against visible mouth motion. If voice mismatch persists, use a listener reaction or motivated insert instead of forcing a mismatched speaking face.
- Add matching ambience across cuts; dialogue remains intelligible, with music ducked during speech. Check voice identity and accent by listening, not just waveform inspection.
- Use the existing verification command after assembly: `python scripts/check-episode-radio.py assets/movie/dirty-city-episode-1-radio-cut.mp4 candidate.mp4 --picture`. Passing proves preservation of the original radio window, not sync of new lines. Review new shots manually and test on iPhone.
- Update assets/movie/episode-one-chapters.vtt from measured final timestamps, not planned timings. Retain radio shortcut at 24.800 while baseline remains unchanged.

## Take log (fill after actual rendering, no invented IDs)
Record shot ID, source/export path, generation ID, actual credits debited/refunded, measured duration, face and wardrobe match, dialogue sync, voice approval, background motion, rights, accept/reject, reason. Reuse only accepted takes. Preserve originals.

## Deliverables and release
Keep 3 trailer exports and 15-minute episode master as separate deliverables. Next edit milestone is the radio-to-blackout continuation, not a new standalone character montage. Publish only after authorized source review, measured duration, audio/picture checks and mobile playback verification. No new video, credits spent or deployment claimed by this document.
