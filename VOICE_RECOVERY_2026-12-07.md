# Voice recovery and dialogue recording sheet — 2026-12-07

Production handoff, not a rendered asset. This supplements the existing Episode One pickup and Terminal Call shot plans; do not generate duplicate story coverage.

## Recovered source references
- Historical commit `f957092f97e3cb03cc0f92756671a18b05bc6651` contains recorded HeyGen WAV references for La Jefa (Mexican Spanish, 5.419 s), Nadya (native Russian, 5.848 s), and Sheikh (Arabic, 5.976 s). These are original-language audition references, not confirmed approved English-accent voice identities. Recover them from the profiles in that revision of index.html; verify access and rights before reuse. The voice IDs in these URLs must not be assumed to identify a reusable synthesis voice.
- Historical commit `e6c4ea02a2fa560725e35e9804d7a8f27904c822` declared local recording paths. Current default branch lookups for assets/voices/dirty.mp3, la-jefa.mp3, nadya.mp3 and jobber.mp3 returned 404. Do not present these paths as recovered audio or silently use browser speech as a substitute.
- Current published intro MP4s below are listening references; their accents and approvals have not been independently auditioned in this run.
- Episode One radio cut: assets/movie/dirty-city-episode-1-radio-cut.mp4 (41.605 s per prior production documentation). Preserve original opening and especially La Jefa's response beginning at 32.937663 s. The 3:23 SUV issue reported in a longer cut cannot be located in this preview; obtain the actual longer master before retiming or replacing it.

## Voice recording order
All lines below are proposed English audition lines for comparison, not recordings or automatically approved replacements. Keep accent natural, no exaggerated phonetic spelling, no imitation or cloning of real people. Record each line dry at normal speed, with half a second of room before and after. Use the same approved voice identity across introductions, trailers and episodes.

| Cast | Current listening reference (under assets/movie/) | Voice direction | Audition line |
|---|---|---|---|
| Dirty | the-boss-final.mp4 | Low, conversational Colombian English; retain approved identity | "Somebody knew we were coming." |
| La Jefa | la-jefa-intro.mp4 | Assertive Mexican English; preserve original approved voice and radio response | "I'm here. Tell me what happened." |
| Nadya | nadya-intro.mp4 | Controlled Russian-accented English, clearly not American; use original Russian recording as an accent reference | "I've heard that voice before." |
| Jobber | the-jobber-intro.mp4 | Natural Nigerian English, light Pidgin when appropriate; match prior approved voice | "No wahala. We'll sort it out." |
| Dread | dread-intro.mp4 | Quiet Jamaican English; understated | "Something's wrong down here." |
| Connect | connect-intro-cinematic.mp4 | Natural Mandarin-influenced English, smooth delivery | "That signature isn't mine." |
| Sheikh | sheikh-intro-cinematic.mp4 | Natural Arabic-influenced English; exact country not established | "Wait. Listen to the background." |
| Tank | tank-intro.mp4 | Low, steady American English | "Tell me we're not doing this again." |
| Outlaw | outlaw-intro-cinematic.mp4 | Subtle American Western drawl; published ninth, older removal decision unresolved | "I got the same call." (Hold new recording.) |

## Acceptance and assembly
1. Start with Nadya and Jobber: audition new English dialogue against historical or approved references; preserve existing audio until a replacement is accepted. Do not change Dirty or La Jefa merely to standardize delivery.
2. Save each accepted clean WAV (48 kHz PCM) alongside its source, licensed voice preset ID, language/accent, exact dialogue, take number and approval status. Avoid relying on expiring provider URLs as masters.
3. Use the selected voice audio for the existing pickup and Terminal Call sequences. Prefer a reaction shot or offscreen radio line if the mouth movement cannot match. Check beginning and ending consonants and visible lip closure, with a target of one frame of alignment; do not time-stretch a voice to force an unnatural delivery.
4. Mix room tone and ambience continuously; duck music under speech. Export H.264/AAC MP4 for iPhone, then review actual playback and compare against the approved radio cut using scripts/check-episode-radio.py --opening and --la-jefa-reply in separate invocations before publishing.
5. No change to public media until the audio and picture pass review. The new shot order stays freight tag -> duplicated manifest -> harbor blackout -> Terminal Call. Generate only missing footage after checking the current Flow project and available approved takes.

No Google Flow or HeyGen credits spent; no footage or voice synthesized in this handoff. Provider access, original recording availability, voice approval and longer-master access remain outstanding.

## Review existing samples before recording

The following private files are available by filename. Start with Nadya’s comparison and English audition, then move to Jobber’s audition. The English audition files use still portraits and are for listening. Accent approval, voice reuse rights, and lip-sync against the moving footage are still pending.

| File | Duration | Use |
| --- | --- | --- |
| `Dirty-City-Nadya-Voice-Comparison-iPhone.mp4` | 22.333 s | At 0:00.833 the earlier preview cuts from Tank to Nadya. At 0:06.500 it switches to the first Last Ferry excerpt. At 0:14.417 it switches to the second. Use the earlier Nadya section as a candidate reference. |
| `Dirty-City-Nadya-English-Voice-Audition-iPhone.mp4` | 6.560 s | Existing English candidate. Compare against the earlier preview and check whether the Russian accent comes through naturally. |
| `Dirty-City-Nadya-Original-Russian-Voice.wav` | 5.848 s | Native-language reference for cadence. Confirm the source voice and usage rights before reusing it. |
| `Dirty-City-Jobber-English-Voice-Audition-iPhone.mp4` | 5.920 s | Existing Nigerian English candidate. Compare with the previously approved delivery once it can be identified in the source media. |

The three review MP4s decoded locally and have fast-start H.264/AAC streams. The WAV decoded as 44.1 kHz mono PCM. The times in the comparison table are picture cuts. Confirm the dialogue in an audition before marking any take approved. The samples were located and checked without synthesis or any changes to the public cast, episode, or La Jefa’s original radio audio.
