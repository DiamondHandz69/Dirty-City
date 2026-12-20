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
        self.download_links = []
        self.download_link = None
        self.cast_cards = {}
        self.cast_card = None
        self.details = []
        self.episode_scene_starts = []
        self.video_id = None
        self.chapter_tracks = {}
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag == "a" and "download" in attrs:
            self.download_link = (attrs.get("href") or "", [])
        if tag == "video":
            self.video_id = attrs.get("id")
        if self.video_id and tag == "track" and attrs.get("kind") == "chapters":
            self.chapter_tracks.setdefault(self.video_id, []).append(attrs.get("src") or "")
        if tag == "details":
            self.details.append("episode-scenes" in (attrs.get("class") or "").split())
        if "data-episode-start" in attrs and any(self.details):
            self.episode_scene_starts.append(attrs["data-episode-start"])
        if tag == "article" and "cast-card" in (attrs.get("class") or "").split():
            self.cast_card = self.cast_cards.setdefault(attrs.get("id"), [])
        if self.cast_card is not None:
            self.cast_card.append((tag, attrs))

    def handle_data(self, data):
        if self.download_link is not None:
            self.download_link[1].append(data)

    def handle_endtag(self, tag):
        if tag == "a" and self.download_link is not None:
            href, text = self.download_link
            self.download_links.append((href, "".join(text)))
            self.download_link = None
        if tag == "video":
            self.video_id = None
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


def mp4_boxes(data):
    offset = 0
    while offset + 8 <= len(data):
        size, box_type = struct.unpack_from(">I4s", data, offset)
        header_size = 8
        if size == 1:
            header_size = 16
            if offset + header_size > len(data):
                return
            size = struct.unpack_from(">Q", data, offset + 8)[0]
        elif size == 0:
            size = len(data) - offset
        if size < header_size or offset + size > len(data):
            return
        yield box_type, data[offset + header_size:offset + size]
        offset += size


def mp4_display_duration(data):
    """Read the movie header only when metadata precedes the media payload."""
    metadata = None
    for box_type, payload in mp4_boxes(memoryview(data)):
        if box_type == b"moov":
            metadata = payload
        elif box_type == b"mdat":
            break
    else:
        return None
    if metadata is None:
        return None
    for box_type, header in mp4_boxes(metadata):
        if box_type != b"mvhd" or not header:
            continue
        # Version 1 uses 64-bit creation, modification and duration fields.
        if header[0] == 0 and len(header) >= 20:
            scale, duration = struct.unpack_from(">II", header, 12)
        elif header[0] == 1 and len(header) >= 32:
            scale, duration = struct.unpack_from(">IQ", header, 20)
        else:
            return None
        return Decimal(duration) / scale if scale and duration else None
    return None


def check_chapters(label, scene_starts, vtt, duration):
    # Native chapter timestamps may include hours or start at minutes.
    timestamp = r"(?:(\d{2,}):)?([0-5]\d):([0-5]\d\.\d{3})"

    def seconds(parts):
        hours, minutes, second = parts
        return int(hours or 0) * 3600 + int(minutes) * 60 + Decimal(second)

    ranges = [
        (seconds(parts[:3]), seconds(parts[3:]))
        for parts in re.findall(rf"^{timestamp}[ \t]+-->[ \t]+{timestamp}(?=[ \t]|$)", vtt, re.MULTILINE)
    ]
    cue_starts = [start for start, _ in ranges]

    if not scene_starts or any(not re.fullmatch(r"\d+(?:\.\d+)?", start or "") for start in scene_starts):
        return [f"{label} scene menu needs valid start times"]
    if [Decimal(start) for start in scene_starts] != cue_starts:
        native = ", ".join(map(str, cue_starts)) or "none"
        return [f"{label} scene menu starts ({', '.join(scene_starts)}) differ from its chapter track ({native})"]
    if any(end <= start for start, end in ranges) or any(
        previous_end > start for (_, previous_end), (start, _) in zip(ranges, ranges[1:])
    ):
        return [f"{label} chapter ranges must have positive lengths and must not overlap"]
    if ranges[0][0] != 0 or any(
        previous_end < start for (_, previous_end), (start, _) in zip(ranges, ranges[1:])
    ):
        return [f"{label} chapter track must cover playback from 0:00 without gaps"]
    if duration is not None and abs(ranges[-1][1] - duration) > Decimal("0.001"):
        return [f"{label} chapter track ends at {ranges[-1][1]:.3f}s but the MP4 ends at {duration:.3f}s"]
    return []


def check_timestamp_links(tags, video_path, video_id, start_attribute, label):
    errors = []
    for tag, attrs in tags:
        if start_attribute not in attrs:
            continue
        start = attrs[start_attribute] or ""
        href = attrs.get("href") or ""
        target = urlsplit(href).fragment
        match = re.fullmatch(r"t=(\d+(?:\.\d+)?)", target)
        if (tag != "a" or attrs.get("aria-controls") != video_id
                or local_path(href) != video_path or not match
                or not re.fullmatch(r"\d+(?:\.\d+)?", start)
                or Decimal(match[1]) != Decimal(start)):
            errors.append(f"{label} shortcut at {start}s must control #{video_id} and link to {video_path} at the same time")
    return errors


def check_playback_fallbacks(tags, video_path, label, link_prefix):
    errors = []
    for action, download in (("open", False), ("download", True)):
        link_id = f"{link_prefix}-{action}-mp4"
        links = [attrs for tag, attrs in tags if tag == "a" and attrs.get("id") == link_id]
        if len(links) != 1:
            errors.append(f"Expected one {label} link #{link_id}")
            continue
        link = links[0]
        href = link.get("href") or ""
        if (local_path(href) != video_path or urlsplit(href).fragment
                or ("download" in link) != download):
            errors.append(f"{label} link #{link_id} must use the complete MP4 at {video_path}")
    return errors


def check_download_sizes(links, movie_sizes):
    errors = []
    for href, text in links:
        path = local_path(href)
        if path not in movie_sizes:
            continue
        size = Decimal(movie_sizes[path]) / 1_000_000
        expected = f"(MP4, {size:.1f} MB)"
        if not " ".join(text.split()).endswith(expected):
            errors.append(f"Download label for {path} must end with {expected}")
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


def check(homepage, tracked, *, library=True):
    ids = Counter(attrs["id"] for _, attrs in homepage.tags if attrs.get("id"))
    errors = [f"Duplicate homepage ID #{name}" for name, count in ids.items() if count > 1]
    media_paths = set()

    for tag, attrs in homepage.tags:
        if tag == "video" and ("playsinline" not in attrs or "controls" not in attrs):
            label = attrs.get("id") or attrs.get("src") or "without an ID"
            errors.append(f"Homepage video {label} needs playsinline and native controls")
        if tag in ("video", "audio", "source", "track", "img", "script") and attrs.get("src"):
            media_paths.add(attrs["src"])
        if tag in ("img", "source") and attrs.get("srcset"):
            # Homepage srcsets list file URLs followed by width or density descriptors.
            for candidate in attrs["srcset"].split(","):
                fields = candidate.split()
                if fields:
                    media_paths.add(fields[0])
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
        share_target = attrs.get("data-share-url")
        if share_target and unquote(share_target.removeprefix("#")) not in ids:
            errors.append(f"data-share-url points to missing homepage anchor {share_target}")
        if tag == "a" and "download" in attrs and href:
            media_paths.add(href)
        for attribute in ("data-cinema-play", "aria-controls", "aria-describedby", "aria-labelledby", "data-share-status"):
            for target in (attrs.get(attribute) or "").split():
                if target not in ids:
                    errors.append(f"{attribute} points to missing #{target}")

    if library:
        errors.extend(check_cast_cards(homepage.cast_cards))
    local = {local_path(url) for url in media_paths} - {None}
    errors.extend(f"Missing tracked media path {path}" for path in sorted(local - tracked))
    return sorted(set(errors)), local


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("revision", nargs="?", default="HEAD", help="commit or ref to inspect")
    args = parser.parse_args()
    commit = git("rev-parse", "--verify", "--end-of-options", f"{args.revision}^{{commit}}").strip()
    tracked = set(git("ls-tree", "-r", "--name-only", "-z", commit).split("\0"))
    catalog = "library.html" if "library.html" in tracked else "index.html"
    homepage = Homepage(git("show", f"{commit}:{catalog}"))
    errors, media_paths = check(homepage, tracked)
    if "library.html" in tracked:
        sections = ["cinema.html", "crew.html", "memes.html", "token.html"] if "cinema.html" in tracked else []
        for page in ["index.html", *sections, *(f"{slug}.html" for slug in homepage.cast_cards)]:
            if page not in tracked:
                errors.append(f"Missing page {page}")
                continue
            screen = Homepage(git("show", f"{commit}:{page}"))
            issues, paths = check(screen, tracked, library=False)
            errors.extend(f"{page}: {issue}" for issue in issues)
            media_paths.update(paths)
            players = [attrs for tag, attrs in screen.tags if tag == "video"]
            if page in sections:
                if page == "cinema.html":
                    clips = {local_path(attrs["href"]) for tag, attrs in screen.tags
                             if tag == "a" and "data-guide" in attrs}
                    if not clips or clips - tracked:
                        errors.append(f"Cinema clips missing: {clips - tracked}")
                    media_paths.update(clips)
                continue
            if len(players) != 1 or not players[0].get("poster"):
                errors.append(f"{page} needs one player with a poster")
            elif page == "index.html" and sections:
                master = "assets/movie/dirty-city-full.mp4"
                if players[0].get("data-film") != master or players[0].get("src"):
                    errors.append("Reserve the homepage player for the full movie")
                if master in tracked:
                    media_paths.add(master)
                else:
                    print(f"Full movie unavailable: {master}. Watch Movie must remain disabled.")
                    if not any(tag == "button" and "disabled" in attrs for tag, attrs in screen.tags):
                        errors.append("Missing film needs a disabled Watch Movie button")
            elif not players[0].get("src"):
                errors.append(f"{page} needs a video source")
    movie_durations = {}
    movie_sizes = {}
    for path in sorted(media_paths & tracked):
        if not path.endswith(".mp4"):
            continue
        movie = subprocess.check_output(["git", "show", f"{commit}:{path}"])
        duration = mp4_display_duration(movie)
        movie_durations[path] = duration
        movie_sizes[path] = len(movie)
        if duration is None:
            errors.append(f"{path} needs readable movie metadata before its media payload. Re-export with -movflags +faststart.")

    errors.extend(check_download_sizes(homepage.download_links, movie_sizes))

    cast_starts = [
        attrs["data-cast-reel-start"] for _, attrs in homepage.tags if "data-cast-reel-start" in attrs
    ]
    if len(cast_starts) != 9:
        errors.append("Expected nine cast reel chapter shortcuts")
    chaptered_videos = (
        ("Episode 1", "episode-one-video", "data-episode-start", homepage.episode_scene_starts, "episode"),
        ("Cast reel", "cast-reel-video", "data-cast-reel-start", cast_starts, "cast-reel"),
    )
    for label, video_id, start_attribute, scene_starts, link_prefix in chaptered_videos:
        chapter_paths = [local_path(src) for src in homepage.chapter_tracks.get(video_id, [])]
        vtt = None
        if len(chapter_paths) != 1 or chapter_paths[0] not in tracked:
            errors.append(f"Expected one tracked {label} chapter file")
        else:
            vtt = git("show", f"{commit}:{chapter_paths[0]}")

        sources = [
            local_path(attrs.get("src") or "") for tag, attrs in homepage.tags
            if tag == "video" and attrs.get("id") == video_id
        ]
        duration = None
        if len(sources) != 1 or sources[0] not in tracked:
            errors.append(f"Expected one tracked {label} video source")
        else:
            path = sources[0]
            errors.extend(check_timestamp_links(homepage.tags, path, video_id, start_attribute, label))
            errors.extend(check_playback_fallbacks(homepage.tags, path, label, link_prefix))
            duration = movie_durations.get(path)

        if vtt is not None:
            errors.extend(check_chapters(label, scene_starts, vtt, duration))
    if errors:
        print("\n".join(errors))
        return 1
    print(f"Verified {len(media_paths)} tracked media paths, fast start for {len(movie_durations)} site MP4s, nine matching crew intro controls, playback links, download links and sizes, and synchronized Episode 1 and cast reel chapters.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
