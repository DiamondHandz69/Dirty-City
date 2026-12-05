# Episode 1 clean export map

Verified December 4, 2026 against [main at `62df746`](https://github.com/DiamondHandz69/Dirty-City/commit/62df7461e842f61b8323556bc15e17c6f6ff0800). The [live Episode 1 preview](https://dirtycity.xyz/#dc-film-feature) uses `assets/movie/dirty-city-episode-1-radio-cut.mp4`, blob `054901b030d27fcdad40793f523680a02010c5d5`, running 41.605 seconds. Times refer to that cut.

| Time in Episode 1 | Picture | What to source or preserve |
| --- | --- | --- |
| 00:00.000–00:07.521 | SUV arrival and Dirty stepping out | Source a clean original export that matches the SUV, coat, street, and framing. Lower-right HeyGen mark visible at 0.30 and 3.00 seconds. |
| 00:07.521–00:17.688 | Convoy, overhead warehouse view, and explosion | Source the original convoy and warehouse shots at the same timing. Mark visible at 8.00, 12.00, and 15.00 seconds. |
| 00:17.688–00:25.021 | Escape past the warehouse and into the tunnel | Source the matching escape shots. Mark visible at 18.50, 21.50, and 24.95 seconds. |
| 00:25.021–00:41.605 | Dirty's radio call and La Jefa's reply | Keep the current picture and original audio. No HeyGen mark visible on the samples at 25.10, 30.00, 33.10, and 38.00 seconds. |

The standalone `the-convoy-final.mp4` and `the-escape-final.mp4` also show the mark at 2.00 seconds. Use the source projects or authorized clean exports for replacements. Preserve the marked masters.

## Edit and release checks

- Start with the three opening ranges. Keep La Jefa's original dialogue, timing, voice and audio track. Preserve the Dirty-to-La-Jefa cut at 00:32.938 and the radio shortcut's 00:24.800 lead-in.
- Leave the clue, Connect's manifest and Dread's blackout in the private Radio-to-Blackout continuity review until their production footage is ready. The freight-tag insert is a placeholder for La Jefa spotting the clue.
- Verify faces, wardrobe, geography and sound against the current episode. Compare the radio section's decoded frames and audio packet hashes. Check the episode player, download and chapter starts against the finished cut before release.

Run the radio audio check against the approved cut before releasing a continuation.
The check compares the first audio track, including packet contents and timestamps
from the 00:24.800 lead-in through the end of the approved cut. It requires Python
and `ffprobe`.

```sh
python scripts/check-episode-radio.py assets/movie/dirty-city-episode-1-radio-cut.mp4 candidate.mp4
```

Add `--picture` to compare the decoded radio shots as well. This requires `ffmpeg`
and checks frame contents, dimensions, aspect ratio, and timestamps with up to
one millisecond of tolerance for MP4 edit-list rounding.
