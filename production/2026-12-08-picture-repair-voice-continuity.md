# Episode 1 — picture repair and voice continuity pass
Date: 2026-12-08. Production work order; no new footage has been rendered.

## Source and edit protection
The inspected private review file is `Dirty-City-E1-Last-Ferry-The-Return-iPhone.mp4`, duration 4:08.479 at 24 fps, SHA-256 `7f29e4e1a46399a6c63c7386fe1fbc6a01d408579e77c47ae0088dc5ea9cf021`. Match the review file before applying timestamps. Preserve original audio stems and export a separate revision.

### Shot locations verified in this review file

Times below are elapsed media time. Frame samples identify these shots. The original defect report may refer to a different cut.

| Reported marker | Verified shot | Edit decision |
|---|---|---|
| 0:17 pause | 0:11.646–0:19.521, Dirty beside the crate. His head and the background figure move through 0:17. | The 0:12–0:24 scan found no freeze or silence lasting 0.18 seconds or more at the tested thresholds. Check dialogue pacing by ear before making a trim. |
| 1:45 floating truck | At 1:45 the truck is behind Jobber. The isolated rear truck shot starts at 1:46.646 and ends at 1:54.563. Rain and reflections obscure the tires from this angle. | Review the isolated rear shot for ground contact first. Keep the foreground Jobber coverage unless frame review identifies a defect there. |
| Around 2:00 truck flips | Dread and the closed truck occupy the bridge wide from 1:54.563–1:58.521. At 2:00 the file is on Dread’s phone close-up, which ends at 2:02.521. | Check screen direction in the preceding wide. Keep the phone close-up unless the actual defect is reproduced. |
| 3:23 SUV and glove exchange | The SUV is visible behind the red-clad worker in the short 3:21.854–3:22.771 shot. At 3:23 the file is on the worker alone in close-up. | Review the short SUV shot at frame level and preserve the worker’s reaction if the fault is isolated to the SUV. |

Freeze threshold was −47 dB and silence threshold was −42 dB. This pass located the shots and did not render a repair.

| Review marker | Repair | Replacement target |
|---|---|---|
| Opening | Dirty's first line starts after visible mouth movement | Align original approved audio to first matching mouth articulation; if timing cannot be matched naturally, cut to a listening reaction or radio insert over the line. |
| 0:17 | Unnatural pause | Check for duplicated/frozen frames, preserve dialogue and ambient continuity; remove only the actual redundant hold. |
| 1:45 | Truck appears to float over water | Replace only defective shot with grounded side view, all tires firmly on wet concrete, visible contact shadows, dock edge beyond truck. |
| Around 2:00 | Truck flips/reverses unnaturally | Stable grounded truck, consistent facing and screen direction; no flip, reverse motion, morphing or wheel sliding. |
| Near 3:23 and glove exchange | SUV distortion and red-hatted worker's missing lower body | Review latest cut first; replace remaining defective frames with a complete-body worker shot and a separate mitten insert. |

## Targeted picture generation prompts (silent, 16:9)
1. Dock geography (8 s): Photoreal live-action crime thriller, same freight truck from approved reference stationary on a rain-slick concrete pier at night, camera at wheel height, every visible tire planted on the pavement, natural suspension, contact shadows and reflections. Harbor water beyond a clearly visible curb, steady restrained camera, unchanged paint and cab orientation, no captions, no floating.
2. Truck transition (8 s): Same vehicle and exact dock geography, locked medium-wide three-quarter angle, truck either stationary or moving slowly forward in established screen direction as the cut requires. Consistent axle positions and body geometry, realistic wheel rotation, no reversal or flipping, no camera orbit.
3. Red-hatted dock worker (8 s): Same approved worker and red rainwear, full-length view from hat to both boots, standing securely on wet concrete near the parked truck. She takes one natural step and raises the yellow mitten. Keep both legs and feet visible, anatomy consistent, static medium-wide camera, no clipping through truck or ground. If whole-body generation fails, use a separate clean mitten insert rather than an invalid body shot.

## Voice audition candidates (not approved replacements)
- Nadya: Russian-native female voice, composed low-register English delivery, restrained Russian accent. HeyGen public candidate Svetlana (ru-RU), voice ID e73c775c2e6f4400a125dd6ee2f07e2e. Audition line: "The harbor went dark before the call came in. Someone was expecting us."
- Jobber: Nigerian English male voice, grounded conversational delivery, controlled intensity. HeyGen public candidate Chidi (en-NG), voice ID 49a8e7dda6a049f490f888546abee4bf. Audition line: "That shipment was already missing when I got there. Somebody changed the paperwork."
- These are candidates, not recovered original voices. Verify the English accents by listening before any replacement. No imitation of a specific real person.
- Preserve La Jefa's approved Mexican delivery unchanged. Preserve Dirty's approved Colombian delivery; adjust synchronization rather than recast. Keep other established character voices and portraits.
- Record dialogue independently of picture, retain room tone and radio filtering where applicable; cut against actual word timing.

## Chapter Two continuation — after Two Cases
Three new shots, approximately 20 seconds total, not a repeat of the existing cold open:
1. 0–7 s: Connect enters the empty waterfront diner, amber glasses and black jacket with gold dragon embroidery matching original portrait. Wet window, red booths. He notices two cases without touching them. Silent.
2. 7–14 s: Close on Connect at the booth, phone screen left unlettered for post. Offscreen Nadya: "Don't open either one. The second signature isn't yours." Use approved voice only; otherwise leave silent for assembly.
3. 14–20 s: Cut to Sheikh in a dim workspace looking at a suddenly blank monitor; use approved design, natural hand movement. Sheikh: "We're not the only ones looking for it." Cut to black after the line.
Picture and dialogue separate; do not reveal the contents of the cases yet. Preserve established neon color grade and previous scene geography.

## Acceptance gates
Frame-step each replacement at start, midpoint, and end and across both edit joins; no malformed anatomy, floating tires, reversed travel, visible warping, or reused frames. Check all speech timing with the audio waveform and listen for unnatural cut joins. Export H.264/yuv420p + AAC, fast-start MP4 for iPhone. Preserve current live website until the corrected video is actually verified. No Google Flow credit expenditure is recorded for this preparation pass.

For picture-only repairs against the approved website radio cut, verify that the existing AAC audio packets and timestamps are intact. Use the original 41-second radio cut as the reference and compare a candidate with the same timeline before assessing the revised picture separately.

```sh
python scripts/check-episode-radio.py assets/movie/dirty-city-episode-1-radio-cut.mp4 candidate.mp4 --opening --audio-only
```

This check covers the opening through La Jefa’s reply. Run with `--la-jefa-reply --audio-only` to isolate her reply. A pass confirms the embedded audio is intact at the original timestamps. Review lip-sync separately.

## Soundtrack
The completed joined vocal cut selected for evaluation is approximately 4:43 (Suno clip 17ac0729-2b42-4e16-991c-0bc32c3cc37c). Suno download check returned requires_credit with zero download credits remaining. Keep existing website instrumental intact; do not expose a personal Suno profile, temporary signed URL, or falsely label the instrumental as the full song. Once an authorized MP3 is available, strip personal metadata, confirm public distribution rights, host locally, and test direct and embedded iPhone playback.
