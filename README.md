# Dirty-City

Run the homepage media check from the repository root before publishing footage:

```sh
python3 scripts/check-site-media.py
```

The check reads the committed homepage at `HEAD` by default. Pass a commit or ref to check a different revision. It verifies local media and download paths, all nine crew intro buttons, and the targets used by playback controls and in-page links. Use browser playback to check the media itself.
