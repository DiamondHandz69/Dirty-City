#!/usr/bin/env python3
"""Check the homepage's media paths and playback targets at a Git revision."""
import argparse
from collections import Counter
from decimal import Decimal
from html.parser import HTMLParser
import posixpath
import re
import struct
import subprocess
from urllib.parse import unquote, urlsplit


class Homepage(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.tags = []
        self.cast_cards = {}
        self.cast_card = None
        self.details = []
        self.episode_scene_starts = []
        self.in_episode_video = False
        self.episode_chapter_tracks = []
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag == "video":
            self.in_episode_video = attrs.get("id") == "episode-one-video"
        if self.in_episode_video and tag == "track" and attrs.get("kind") == "chapters":
            self.episode_chapter_tracks.append(attrs.get("src") or "")
        if tag == "details":
            self.details.append("episode-scenes" in (attrs.get("class") or "").split())
        if "data-episode-start" in attrs and any(self.details):
            self.episode_scene_starts.append(attrs["data-episode-start"])
        if tag == "article" and "cast-card" in (attrs.get("class") or "").split():
            self.cast_card = self.cast_cards.setdefault(attrs.get("id"), [])
        if self.cast_card is not None:
            self.cast_card.append((tag, attrs))

    def handle_endtag(self, tag):
        if tag == "video":
            self.in_episode_video = False
        if tag == "details" and self.details:
            self.details.pop()
        if tag == "article":
            self.cast_card = None


def git(*args):
    return subprocess.check_output(["git", *args], text=True)


def local_path(url):
    parts = urlsplit(url)
    if parts.netloc and parts.netloc.lower() != "dirtycity.xyz":
        return None
    if parts.scheme and parts.scheme not in ("http", "https"):
        return None
    return posixpath.normpath(unquote(parts.path).lstrip("/"))


def mp4_has_fast_start(data):
    """Check that the top-level movie metadata precedes the first media payload."""
    offset = 0
    found_metadata = False
    while offset + 8 <= len(data):
        size, box_type = struct.unpack_from(">I4s", data, offset)
        header_size = 8
        if size == 1:
            header_size = 16
            if offset + header_size > len(data):
                return False
            size = struct.unpack_from(">Q", data, offset + 8)[0]
        elif size == 0:
            size = len(data) - offset
        if size < header_size or offset + size > len(data):
            return False
        if box_type == b"mdat":
            return found_metadata
        if box_type == b"moov":
            found_metadata = True
        offset += size
    return False


def check_episode_chapters(scene_starts, vtt):
    cue_starts = []
    # Native chapter timestamps may include hours or start at minutes.
    pattern = r"^(?:(\d{2,}):)?([0-5]\d):([0-5]\d\.\d{3})[ \t]+-->[ \t]+"
    for hours, minutes, seconds in re.findall(pattern, vtt, re.MULTILINE):
        cue_starts.append(int(hours or 0) * 3600 + int(minutes) * 60 + Decimal(seconds))

    if not scene_starts or any(not re.fullmatch(r"\d+(?:\.\d+)?", start or "") for start in scene_starts):
        return ["Episode 1 scene menu needs valid start times"]
    if [Decimal(start) for start in scene_starts] != cue_starts:
        native = ", ".join(map(str, cue_starts)) or "none"
        return [f"Episode 1 scene menu starts ({', '.join(scene_starts)}) differ from its chapter track ({native})"]
    return []


def check_episode_links(tags, video_path):
    errors = []
    for tag, attrs in tags:
        if "data-episode-start" not in attrs:
            continue
        start = attrs["data-episode-start"] or ""
        href = attrs.get("href") or ""
        target = urlsplit(href).fragment
        match = re.fullmatch(r"t=(\d+(?:\.\d+)?)", target)
        if (tag != "a" or local_path(href) != video_path or not match
                or not re.fullmatch(r"\d+(?:\.\d+)?", start)
                or Decimal(match[1]) != Decimal(start)):
            errors.append(f"Episode 1 shortcut at {start}s must link to {video_path} at the same time")
    return errors


def check_cast_cards(cast_cards):
    errors = []
    if len(cast_cards) != 9 or None in cast_cards:
        errors.append("Expected nine crew cards with IDs")

    intro_clips = set()
    for card_id, tags in cast_cards.items():
        controls = {}
        for control_class in ("portrait-button", "intro-link"):
            candidates = [
                attrs for tag, attrs in tags
                if tag in ("a", "button") and control_class in (attrs.get("class") or "").split()
            ]
            if len(candidates) != 1 or not candidates[0].get("data-intro"):
                errors.append(f"Crew card #{card_id} needs one {control_class} intro control")
            else:
                controls[control_class] = candidates[0]

        if len(controls) != 2:
            continue
        portrait = controls["portrait-button"]
        intro = controls["intro-link"]
        intro_clips.add(intro["data-intro"])
        for attribute in ("data-intro", "data-name", "data-poster"):
            if not portrait.get(attribute) or portrait[attribute] != intro.get(attribute):
                errors.append(f"Crew card #{card_id} intro controls disagree on {attribute}")

        portrait_image = portrait.get("data-poster")
        if portrait_image and not any(
            tag == "img" and attrs.get("src") == portrait_image for tag, attrs in tags
        ):
            errors.append(f"Crew card #{card_id} intro poster differs from its card art")
    if len(intro_clips) != 9:
        errors.append("Expected nine distinct crew intro clips")
    return errors


def check(homepage, tracked):
    ids = Counter(attrs["id"] for _, attrs in homepage.tags if attrs.get("id"))
    errors = [f"Duplicate homepage ID #{name}" for name, count in ids.items() if count > 1]
    media_paths = set()

    for tag, attrs in homepage.tags:
        if tag in ("video", "audio", "source", "track", "img", "script") and attrs.get("src"):
            media_paths.add(attrs["src"])
        for attribute in ("poster", "data-poster"):
            if attrs.get(attribute):
                media_paths.add(attrs[attribute])
        if attrs.get("data-intro"):
            clip = attrs["data-intro"]
            clip_path = f"assets/movie/{clip}.mp4"
            media_paths.add(clip_path)
            if tag == "a" and local_path(attrs.get("href") or "") != clip_path:
                errors.append(f"Intro link does not open {clip_path}")

        href = attrs.get("href", "")
        if href.startswith("#") and len(href) > 1 and unquote(href[1:]) not in ids:
            errors.append(f"Missing homepage anchor {href}")
        if tag == "a" and "download" in attrs and href:
            media_paths.add(href)
        for attribute in ("data-cinema-play", "aria-controls", "data-share-status"):
            for target in (attrs.get(attribute) or "").split():
                if target not in ids:
                    errors.append(f"{attribute} points to missing #{target}")

    errors.extend(check_cast_cards(homepage.cast_cards))
    local = {local_path(url) for url in media_paths} - {None}
    errors.extend(f"Missing tracked media path {path}" for path in sorted(local - tracked))
    return sorted(set(errors)), len(local)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("revision", nargs="?", default="HEAD", help="commit or ref to inspect")
    args = parser.parse_args()
    commit = git("rev-parse", "--verify", "--end-of-options", f"{args.revision}^{{commit}}").strip()
    homepage = Homepage(git("show", f"{commit}:index.html"))
    tracked = set(git("ls-tree", "-r", "--name-only", "-z", commit).split("\0"))
    errors, count = check(homepage, tracked)
    chapter_paths = [local_path(src) for src in homepage.episode_chapter_tracks]
    if len(chapter_paths) != 1 or chapter_paths[0] not in tracked:
        errors.append("Expected one tracked Episode 1 chapter file")
    else:
        vtt = git("show", f"{commit}:{chapter_paths[0]}")
        errors.extend(check_episode_chapters(homepage.episode_scene_starts, vtt))
    episode_sources = [
        local_path(attrs.get("src") or "") for tag, attrs in homepage.tags
        if tag == "video" and attrs.get("id") == "episode-one-video"
    ]
    if len(episode_sources) != 1 or episode_sources[0] not in tracked:
        errors.append("Expected one tracked Episode 1 video source")
    else:
        path = episode_sources[0]
        errors.extend(check_episode_links(homepage.tags, path))
        movie = subprocess.check_output(["git", "show", f"{commit}:{path}"])
        if not mp4_has_fast_start(movie):
            errors.append(f"{path} needs MP4 fast start for web playback. Re-export with -movflags +faststart.")
    if errors:
        print("\n".join(errors))
        return 1
    print(f"Verified {count} tracked media paths, nine matching crew portrait and text intro controls, homepage control targets, and Episode 1 chapter timing, timestamp links, and MP4 fast start.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
