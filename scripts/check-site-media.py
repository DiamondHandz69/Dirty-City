#!/usr/bin/env python3
"""Check the homepage's media paths and playback targets at a Git revision."""
import argparse
from collections import Counter
from html.parser import HTMLParser
import posixpath
import subprocess
from urllib.parse import unquote, urlsplit


class Homepage(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.tags = []
        self.crew_intros = []
        self.in_cast_card = False
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag == "article":
            self.in_cast_card = "cast-card" in (attrs.get("class") or "").split()
        if self.in_cast_card and tag in ("a", "button") and "intro-link" in (attrs.get("class") or "").split():
            self.crew_intros.append(attrs.get("data-intro"))

    def handle_endtag(self, tag):
        if tag == "article":
            self.in_cast_card = False


def git(*args):
    return subprocess.check_output(["git", *args], text=True)


def local_path(url):
    parts = urlsplit(url)
    if parts.netloc and parts.netloc.lower() != "dirtycity.xyz":
        return None
    if parts.scheme and parts.scheme not in ("http", "https"):
        return None
    return posixpath.normpath(unquote(parts.path).lstrip("/"))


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

    crew_intros = homepage.crew_intros
    if len(crew_intros) != 9 or len(set(crew_intros)) != 9 or None in crew_intros:
        errors.append("Expected nine distinct crew intro controls")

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
    if errors:
        print("\n".join(errors))
        return 1
    print(f"Verified {count} tracked media paths, nine crew intros, and homepage control targets.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
