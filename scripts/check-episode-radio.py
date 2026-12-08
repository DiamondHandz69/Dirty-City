#!/usr/bin/env python3
"""Verify that an Episode 1 continuation preserves approved radio footage."""
import argparse
from fractions import Fraction
import json
import subprocess
import sys


RADIO_LEAD_IN = Fraction("24.800")
# The approved radio cut switches from Dirty to La Jefa on the frame at 32.937663s.
LA_JEFA_LEAD_IN = Fraction("32.937")
EPISODE_START = Fraction(0)
MAX_PICTURE_OFFSET_US = 1000


def probe_audio(path):
    output = subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "a:0",
        "-show_streams", "-show_packets", "-show_data_hash", "sha256",
        "-show_entries", "stream=codec_name,sample_rate,channels,time_base,extradata_hash"
        ":packet=pts,duration,data_hash", "-of", "json", str(path),
    ])
    data = json.loads(output)
    if not data.get("streams") or not data.get("packets"):
        raise ValueError(f"No readable audio track in {path}")
    stream = data["streams"][0]
    time_base = Fraction(stream["time_base"])
    config = tuple(stream.get(key) for key in ("codec_name", "sample_rate", "channels", "extradata_hash"))
    packets = [
        (packet["pts"] * time_base, packet["duration"] * time_base, packet["data_hash"])
        for packet in data["packets"]
    ]
    return config, packets


def audio_window(packets, start, end):
    # Include the packet already playing at the start. A pickup can start
    # exactly at the end of the approved audio without changing this window.
    return [
        packet for packet in packets
        if packet[0] + packet[1] > start and packet[0] < end
    ]


def probe_picture(path, start, end):
    output = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-copyts", "-i", str(path),
        "-map", "0:v:0", "-vf", f"trim=start={float(start):.3f}:end={float(end):.6f}",
        "-fps_mode", "passthrough", "-enc_time_base", "1:1000000", "-f", "framehash", "-",
    ], text=True)
    layout = tuple(line for line in output.splitlines() if line.startswith(("#dimensions", "#sar")))
    frames = []
    for line in output.splitlines():
        if line and not line.startswith("#"):
            _, _, pts, _, _, checksum = line.split(",")
            frames.append((int(pts), checksum.strip()))
    if not frames:
        raise ValueError(f"No decoded picture in the selected window of {path}")
    return layout, frames


def compare_picture(reference, candidate, start, end):
    layout, expected = probe_picture(reference, start, end)
    candidate_layout, actual = probe_picture(candidate, start, end)
    if layout != candidate_layout or len(expected) != len(actual):
        raise ValueError(f"Picture layout or frame count differs ({len(expected)} vs. {len(actual)} frames).")
    for (time, checksum), (candidate_time, candidate_checksum) in zip(expected, actual):
        # MP4 edit lists can round the displayed video timeline to a millisecond.
        if checksum != candidate_checksum or abs(time - candidate_time) > MAX_PICTURE_OFFSET_US:
            raise ValueError(f"Picture or timing differs at {time / 1000000:.6f}s in the reference.")
    offset = max(abs(time - candidate_time) for (time, _), (candidate_time, _) in zip(expected, actual))
    print(f"Verified {len(expected)} decoded video frames. Largest timestamp difference: {offset} µs.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", help="approved Episode 1 radio cut")
    parser.add_argument("candidate", help="proposed continuation or replacement cut")
    picture = parser.add_mutually_exclusive_group()
    picture.add_argument("--picture", action="store_true", help="also compare decoded video frames and timing")
    picture.add_argument("--audio-only", action="store_true",
                         help="compare only the original audio packets and timestamps, allowing picture repairs")
    window = parser.add_mutually_exclusive_group()
    window.add_argument("--opening", action="store_const", dest="start", const=EPISODE_START,
                        help="compare audio and picture from 0:00 through the end of the radio cut")
    window.add_argument("--la-jefa-reply", action="store_const", dest="start", const=LA_JEFA_LEAD_IN,
                        help="compare audio and picture from La Jefa's reply through the end of the radio cut")
    parser.set_defaults(start=RADIO_LEAD_IN)
    args = parser.parse_args()
    start = args.start

    try:
        reference_config, reference_packets = probe_audio(args.reference)
        candidate_config, candidate_packets = probe_audio(args.candidate)
    except (OSError, subprocess.CalledProcessError, ValueError, KeyError) as error:
        print(f"Could not check the audio: {error}", file=sys.stderr)
        return 1

    if reference_config != candidate_config:
        print("The candidate changes the audio codec configuration.", file=sys.stderr)
        return 1

    end = max(pts + duration for pts, duration, _ in reference_packets)
    expected = audio_window(reference_packets, start, end)
    actual = audio_window(candidate_packets, start, end)
    if not expected:
        print("The reference has no audio in the selected window.", file=sys.stderr)
        return 1

    for before, after in zip(expected, actual):
        if before != after:
            print(f"Audio differs at {float(before[0]):.6f}s in the reference.", file=sys.stderr)
            return 1
    if len(expected) != len(actual):
        print(f"Audio packet count differs: expected {len(expected)}, found {len(actual)}.", file=sys.stderr)
        return 1

    print(f"Verified {len(expected)} original audio packets and timestamps from "
          f"{float(start):.3f}s through {float(end):.6f}s.")
    if not args.audio_only and (args.picture or start != RADIO_LEAD_IN):
        try:
            compare_picture(args.reference, args.candidate, start, end)
        except (OSError, subprocess.CalledProcessError, ValueError) as error:
            print(f"Could not verify the picture: {error}", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
