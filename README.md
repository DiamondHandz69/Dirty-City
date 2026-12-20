# Dirty-City

Run the site media check from the repository root before publishing footage:

```sh
python3 scripts/check-site-media.py
```

The check reads the committed homepage, character pages and library at `HEAD` by default. Pass a commit or ref to check a different revision. It verifies local media and download paths, all nine crew intro buttons, and the targets used by playback controls and in-page links. Use browser playback to check the media itself.

## Feature film

Publish the completed master as `assets/movie/dirty-city-full.mp4`. Use 16:9 H.264 with AAC stereo, fast-start MP4 metadata and HTTP byte ranges. The homepage checks this path, reads the actual duration and enables playback only once metadata loads. Keep the file absent until the finished film is available. For a large master hosted elsewhere, update the data-film attribute and media check together and enable cross-origin HEAD requests.

Serve the repository over HTTP for testing. Check inline playback, seeking, audio and native fullscreen on Safari before announcing the film.
