#!/usr/bin/env python3
"""Verify that an Episode 1 continuation preserves the approved radio audio."""
import argparse
from fractions import Fraction
import json
import subprocess
import sys


RADIO_LEAD_IN = Fraction("24.800")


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


def radio_window(packets, end):
    # Include the packet already playing at the start. A pickup can start
    # exactly at the end of the approved audio without changing this window.
    return [
        packet for packet in packets
        if packet[0] + packet[1] > RADIO_LEAD_IN and packet[0] < end
    ]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", help="approved Episode 1 radio cut")
    parser.add_argument("candidate", help="proposed continuation or replacement cut")
    args = parser.parse_args()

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
    expected = radio_window(reference_packets, end)
    actual = radio_window(candidate_packets, end)
    if not expected:
        print("The reference has no audio in the radio window.", file=sys.stderr)
        return 1

    for before, after in zip(expected, actual):
        if before != after:
            print(f"Radio audio differs at {float(before[0]):.6f}s in the reference.", file=sys.stderr)
            return 1
    if len(expected) != len(actual):
        print(f"Radio packet count differs: expected {len(expected)}, found {len(actual)}.", file=sys.stderr)
        return 1

    print(f"Verified {len(expected)} original audio packets and timestamps from "
          f"{float(RADIO_LEAD_IN):.3f}s through {float(end):.6f}s.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
