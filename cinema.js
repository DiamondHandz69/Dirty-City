const opening = document.querySelector('#opening');
const radio = document.querySelector('#radio');
const radioButton = document.querySelector('#radio-button');
const radioStatus = document.querySelector('#radio-status');
const soundtrack = document.querySelector('#soundtrack-audio');
const introDialog = document.querySelector('#intro-dialog');
const introVideo = document.querySelector('#intro-video');
const introPlaybackStatus = document.querySelector('#intro-playback-status');
const introTitle = document.querySelector('#intro-title');
const introPrev = document.querySelector('#intro-prev');
const introNext = document.querySelector('#intro-next');
const introShare = document.querySelector('#intro-share');
const introShareStatus = document.querySelector('#intro-share-status');
const introOpen = document.querySelector('#intro-open');
const introDownload = document.querySelector('#intro-download');
const crewIntros = [...document.querySelectorAll('.crew-grid .intro-link[data-intro]')];
const introNavigation = [[introPrev, -1, 'Previous intro'], [introNext, 1, 'Next intro']];
const videos = [...document.querySelectorAll('video')];
const videoErrors = new Map();
const shareRequests = new WeakMap();
let radioEnabled = false;
let radioPlayAttempt = null;
let radioBuffering = false;
let introTrigger;
let introIndex = -1;
let introPlayAttempt;

function isPlayingWithSound(video) {
  return !video.error && !video.paused && !video.ended && !video.muted && video.volume > 0;
}

function showRadioStatus(label, announcement = label) {
  if (radioButton.textContent !== label) radioButton.textContent = label;
  if (radioStatus && radioStatus.textContent !== announcement) radioStatus.textContent = announcement;
}

function hasForegroundAudio() {
  return (soundtrack && isPlayingWithSound(soundtrack)) || videos.some(isPlayingWithSound);
}

function syncRadio() {
  const featureHasSound = radioEnabled && hasForegroundAudio();
  if (radioEnabled) {
    let label = 'Radio on';
    if (featureHasSound) label = 'Radio paused';
    else if (radioBuffering) label = 'Buffering radio…';
    else if (radio.paused || radioPlayAttempt) label = 'Loading radio…';
    showRadioStatus(label, featureHasSound ? 'Radio paused while a video or soundtrack plays.' : label);
  }
  if (!radioEnabled || featureHasSound) {
    radioPlayAttempt = null;
    radioBuffering = false;
    radio.pause();
    return;
  }
  if (!radio.paused || radioPlayAttempt) return;

  const attempt = radio.play();
  radioPlayAttempt = attempt;
  attempt.then(
    () => {
      if (radioPlayAttempt !== attempt) return;
      radioPlayAttempt = null;
      syncRadio();
    },
    error => {
      if (radioPlayAttempt !== attempt) return;
      if (error.name === 'NotAllowedError') {
        setRadio(false, 'Resume radio', 'Radio playback was blocked. Activate Radio to resume.');
      } else {
        reportRadioFailure();
      }
    }
  );
}

function setRadio(enabled, label = 'Radio off', announcement = label) {
  radioEnabled = enabled;
  radioButton.setAttribute('aria-pressed', String(enabled));
  if (!enabled) showRadioStatus(label, announcement);
  syncRadio();
}

function reportRadioFailure() {
  setRadio(false, 'Retry radio', 'The radio stream could not play. Activate Radio to retry.');
}

radioButton.addEventListener('click', () => {
  if (!radioEnabled && radio.error) radio.load();
  setRadio(!radioEnabled);
});

radio.addEventListener('pause', () => {
  if (radioEnabled && radio.paused && !radio.error && !radioPlayAttempt && !hasForegroundAudio()) {
    setRadio(false, 'Resume radio', 'Radio playback was interrupted. Activate Radio to resume.');
  }
});

function showRadioBuffering() {
  if (radio.paused || radio.error) return;
  radioBuffering = true;
  syncRadio();
}

radio.addEventListener('waiting', showRadioBuffering);
radio.addEventListener('stalled', () => {
  if (radio.readyState < radio.HAVE_FUTURE_DATA) showRadioBuffering();
});

radio.addEventListener('playing', () => {
  radioBuffering = false;
  syncRadio();
});

radio.addEventListener('error', () => {
  if (radioEnabled) reportRadioFailure();
});

if (soundtrack) {
  soundtrack.addEventListener('playing', () => {
    if (soundtrack.paused) return;
    for (const video of videos) video.pause();
    syncRadio();
  });

  for (const event of ['pause', 'ended', 'volumechange', 'error']) {
    soundtrack.addEventListener(event, syncRadio);
  }

  const status = document.querySelector('#soundtrack-playback-status');
  if (status) {
    soundtrack.addEventListener('waiting', () => {
      if (!soundtrack.paused && !soundtrack.error) status.textContent = 'Buffering soundtrack…';
    });
    soundtrack.addEventListener('error', () => {
      status.textContent = 'The player could not load the soundtrack. Try Open MP3 below.';
    });
    for (const event of ['playing', 'pause', 'ended', 'loadstart', 'emptied']) {
      soundtrack.addEventListener(event, () => {
        if (!soundtrack.error) status.textContent = '';
      });
    }
  }
}

for (const video of videos) {
  video.addEventListener('play', () => {
    if (video.paused) return;
    soundtrack?.pause();
    for (const other of videos) {
      if (other !== video) other.pause();
    }
    syncRadio();
  });

  for (const event of ['pause', 'ended', 'volumechange']) {
    video.addEventListener(event, syncRadio);
  }

  let retryAttempt;
  let retryFailureSource;
  video.addEventListener('playing', () => {
    retryAttempt = undefined;
    retryFailureSource = undefined;
    clearVideoError();
  });

  function showVideoError(message) {
    const copy = video.nextElementSibling;
    if (copy?.matches('.feature-copy, .scene-card-copy')) {
      const playControl = copy.querySelector('[data-cinema-play]');
      if (playControl) playControl.after(message);
      else copy.append(message);
    } else {
      video.after(message);
    }
    videoErrors.set(video, message);
  }

  function clearVideoError() {
    if (retryFailureSource === video.src) return;
    retryFailureSource = undefined;
    videoErrors.get(video)?.remove();
    videoErrors.delete(video);
  }

  video.addEventListener('loadstart', clearVideoError);
  video.addEventListener('emptied', clearVideoError);

  video.addEventListener('error', () => {
    if (!video.getAttribute('src')) return;
    if (retryFailureSource !== undefined) {
      retryFailureSource = undefined;
      clearVideoError();
    }
    if (videoErrors.has(video)) return;
    const message = document.createElement('p');
    message.className = 'media-error';
    message.setAttribute('role', 'status');
    const position = video.currentTime;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'intro-link';
    retry.textContent = 'Retry playback';
    retry.addEventListener('click', () => {
      video.focus({preventScroll: true});
      video.scrollIntoView({block: 'nearest', behavior: 'auto'});
      retryFailureSource = undefined;
      video.load();
      if (position > 0) video.currentTime = position;
      const source = video.src;
      const attempt = video.play();
      retryAttempt = attempt;
      attempt.catch(error => {
        if (retryAttempt !== attempt || video.src !== source || error.name === 'AbortError' || !video.paused || video.error) return;
        const currentMessage = videoErrors.get(video);
        if (currentMessage && currentMessage !== message) return;
        retryFailureSource = source;
        const failure = error.name === 'NotAllowedError' ? 'Playback was blocked. ' : 'Playback could not restart. ';
        message.replaceChildren(failure, retry, ' ', link);
        if (!currentMessage) showVideoError(message);
      });
    });

    const link = document.createElement('a');
    const directUrl = new URL(video.src);
    if (position > 0.25) directUrl.hash = 't=' + position.toFixed(3);
    link.href = directUrl.href;
    link.textContent = 'Open the MP4 directly';
    const label = (video.getAttribute('aria-labelledby') || '').split(/\s+/)
      .filter(Boolean)
      .map(id => document.getElementById(id)?.textContent.trim())
      .filter(Boolean).join(' ') || video.getAttribute('aria-label');
    if (label) {
      retry.setAttribute('aria-label', 'Retry playback: ' + label);
      link.setAttribute('aria-label', 'Open the MP4 directly: ' + label);
    }
    message.append('Video could not load. ', retry, ' ', link);
    showVideoError(message);
    syncRadio();
  });
}

function setIntroLink(position) {
  const resume = Number.isFinite(position) && position > 0.25;
  const label = resume ? 'Resume in MP4' : 'Open MP4';
  introOpen.href = introVideo.src + (resume ? '#t=' + position.toFixed(3) : '');
  if (introOpen.textContent !== label) introOpen.textContent = label;
  introOpen.setAttribute('aria-label', label + ': ' + introVideo.getAttribute('aria-label'));
}

function refreshIntroLink() {
  if (!introDialog.open || !introVideo.getAttribute('src')) return;
  setIntroLink(introVideo.ended ? 0 : introVideo.currentTime);
}

for (const event of ['pause', 'seeked', 'ended', 'error', 'waiting']) {
  introVideo.addEventListener(event, refreshIntroLink);
}
introOpen.addEventListener('click', refreshIntroLink);

function adjacentIntro(step) {
  return crewIntros[(introIndex + step + crewIntros.length) % crewIntros.length];
}

function playIntro(button) {
  introPlaybackStatus.textContent = '';
  introIndex = crewIntros.findIndex(intro => intro.dataset.intro === button.dataset.intro);
  introTitle.textContent = introIndex >= 0
    ? button.dataset.name + ' · Intro ' + (introIndex + 1) + ' of ' + crewIntros.length
    : button.dataset.name;
  for (const [control, step, label] of introNavigation) {
    const name = adjacentIntro(step)?.dataset.name;
    control.setAttribute('aria-label', name ? label + ': ' + name : label);
  }
  const castCard = crewIntros[introIndex]?.closest('.cast-card');
  introShare.disabled = !castCard;
  introShare.dataset.shareUrl = castCard?.id ?? '';
  introShare.dataset.shareTitle = button.dataset.name + ' | Dirty City';
  shareRequests.delete(introShareStatus);
  introShareStatus.textContent = '';
  introVideo.setAttribute('aria-label', button.dataset.name + ' intro');
  introVideo.poster = button.dataset.poster;
  const source = 'assets/movie/' + button.dataset.intro + '.mp4';
  introVideo.src = source;
  setIntroLink(0);
  introDownload.href = source;
  introDownload.setAttribute('aria-label', 'Download MP4: ' + button.dataset.name + ' intro');
  if (!introDialog.open) {
    introDialog.showModal();
    introDialog.scrollTop = 0;
  }
  const attempt = introVideo.play();
  introPlayAttempt = attempt;
  attempt.catch(error => {
    if (error.name === 'AbortError' || introPlayAttempt !== attempt || !introDialog.open
        || !introVideo.paused || introVideo.error) return;
    const directLink = document.createElement('a');
    directLink.href = source;
    directLink.textContent = 'Open ' + button.dataset.name + ' intro directly';
    const message = error.name === 'NotAllowedError'
      ? 'Playback was blocked. Try Play in the video player or '
      : 'Playback could not start. Try Play in the video player or ';
    introPlaybackStatus.replaceChildren(message, directLink, '.');
  });
}

for (const event of ['playing', 'error']) {
  introVideo.addEventListener(event, () => { introPlaybackStatus.textContent = ''; });
}

for (const trigger of document.querySelectorAll('[data-intro]')) {
  if (typeof introDialog.showModal !== 'function') break;
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.addEventListener('click', event => {
    if (trigger.tagName === 'A') {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
      event.preventDefault();
    }
    introTrigger = trigger;
    playIntro(trigger);
  });
}

for (const [control, step] of introNavigation) {
  control.addEventListener('click', () => {
    const intro = adjacentIntro(step);
    if (intro) playIntro(intro);
  });
}

introDialog.addEventListener('close', () => {
  if (introDialog.open) return;
  shareRequests.delete(introShareStatus);
  introShareStatus.textContent = '';
  introPlayAttempt = null;
  introPlaybackStatus.textContent = '';
  introVideo.pause();
  introVideo.removeAttribute('src');
  introVideo.load();
  introTrigger?.focus({preventScroll: true});
});

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function canAutoplayTrailer() {
  const connection = navigator.connection;
  const slowConnection = ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
  return !location.hash && !reducedMotion.matches && !connection?.saveData && !slowConnection;
}

function autoplayTrailer() {
  if (!canAutoplayTrailer() || radioEnabled || opening.currentTime > 0 || videos.some(video => !video.paused)) return;
  if (soundtrack && !soundtrack.paused && !soundtrack.ended && !soundtrack.error) return;
  opening.muted = true;
  return opening.play();
}

if (canAutoplayTrailer() && typeof IntersectionObserver === 'function') {
  let automaticPreview = false;
  let watchingPreview = true;
  let enoughOnscreen = false;
  const connection = navigator.connection;

  function stopWatchingPreview() {
    watchingPreview = false;
    observer.disconnect();
    opening.removeEventListener('timeupdate', limitAutomaticPreview);
    radioButton.removeEventListener('click', handOffPreviewToRadio);
    document.removeEventListener('visibilitychange', updateAutomaticPreview);
    window.removeEventListener('hashchange', honorPreviewPreferences);
    reducedMotion.removeEventListener?.('change', honorPreviewPreferences);
    connection?.removeEventListener?.('change', honorPreviewPreferences);
  }

  function pauseAutomaticPreview() {
    stopWatchingPreview();
    if (opening.muted && !opening.paused) opening.pause();
  }

  function limitAutomaticPreview() {
    if (automaticPreview && opening.currentTime >= 10) pauseAutomaticPreview();
  }

  function handOffPreviewToRadio() {
    if (automaticPreview) pauseAutomaticPreview();
    else stopWatchingPreview();
  }

  function honorPreviewPreferences() {
    if (canAutoplayTrailer()) return;
    if (automaticPreview) pauseAutomaticPreview();
    else stopWatchingPreview();
  }

  function updateAutomaticPreview() {
    if (document.hidden) {
      if (automaticPreview) pauseAutomaticPreview();
      return;
    }
    if (automaticPreview || !enoughOnscreen) return;
    automaticPreview = true;
    const playback = autoplayTrailer();
    if (playback) playback.catch(stopWatchingPreview);
    else stopWatchingPreview();
  }

  opening.addEventListener('play', () => {
    if (!automaticPreview) stopWatchingPreview();
  }, {once: true});
  for (const event of ['pointerdown', 'seeking', 'pause', 'ended', 'error']) {
    opening.addEventListener(event, stopWatchingPreview, {once: true});
  }
  // Keyboard input on the player takes over the preview, as a pointer press does.
  opening.addEventListener('keydown', event => {
    if ([' ', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      stopWatchingPreview();
    }
  });
  opening.addEventListener('volumechange', () => {
    if (!opening.muted) stopWatchingPreview();
  });

  document.querySelector('#teaser-sound')?.addEventListener('click', stopWatchingPreview, {once: true});
  radioButton.addEventListener('click', handOffPreviewToRadio, {once: true});
  opening.addEventListener('timeupdate', limitAutomaticPreview);
  document.addEventListener('visibilitychange', updateAutomaticPreview);
  window.addEventListener('hashchange', honorPreviewPreferences);
  reducedMotion.addEventListener?.('change', honorPreviewPreferences);
  connection?.addEventListener?.('change', honorPreviewPreferences);
  const observer = new IntersectionObserver(([entry]) => {
    if (!watchingPreview) return;
    enoughOnscreen = entry.intersectionRatio >= 0.25;
    if (automaticPreview && !enoughOnscreen) pauseAutomaticPreview();
    else updateAutomaticPreview();
  }, {threshold: [0, 0.25]});
  observer.observe(opening);
}

const teaserSound = document.querySelector('#teaser-sound');
if (teaserSound) {
  const teaserSoundStatus = document.querySelector('#teaser-sound-status');
  let soundAttempt;
  const updateTeaserSound = () => {
    if (opening.error) {
      teaserSound.textContent = 'Retry trailer with sound';
      return;
    }
    teaserSound.textContent = opening.ended
      ? 'Replay trailer with sound'
      : opening.paused ? (opening.currentTime > 0.25 ? 'Resume trailer with sound' : 'Play trailer with sound')
      : isPlayingWithSound(opening) ? 'Mute trailer' : 'Turn trailer sound on';
  };

  for (const event of ['play', 'playing', 'pause', 'ended', 'volumechange', 'seeked', 'emptied', 'error']) {
    opening.addEventListener(event, updateTeaserSound);
  }

  const clearTeaserSoundStatus = () => {
    soundAttempt = null;
    if (teaserSoundStatus) teaserSoundStatus.textContent = '';
  };
  opening.addEventListener('playing', clearTeaserSoundStatus);
  opening.addEventListener('error', clearTeaserSoundStatus);

  teaserSound.addEventListener('click', event => {
    clearTeaserSoundStatus();
    if (isPlayingWithSound(opening)) {
      opening.muted = true;
      return;
    }
    const focusPlayer = event.detail === 0 && (opening.paused || opening.ended || opening.error);
    const start = opening.ended ? 0 : opening.currentTime;
    if (opening.error) opening.load();
    if (opening.currentTime !== start) opening.currentTime = start;
    if (opening.volume === 0) opening.volume = 1;
    opening.muted = false;
    const attempt = opening.play();
    soundAttempt = attempt;
    if (focusPlayer) {
      opening.focus({preventScroll: true});
      opening.scrollIntoView({block: 'center'});
    }
    attempt.catch(error => {
      if (soundAttempt !== attempt) return;
      updateTeaserSound();
      if (!teaserSoundStatus || error.name === 'AbortError' || !opening.paused || opening.error) return;
      const url = new URL(opening.src);
      if (start > 0.25) url.hash = 't=' + start.toFixed(3);
      const link = document.createElement('a');
      link.href = url.href;
      link.textContent = 'Open the trailer MP4';
      const message = error.name === 'NotAllowedError' ? 'Playback was blocked. ' : 'Playback could not start. ';
      teaserSoundStatus.replaceChildren(message + 'Try Play in the video player or ', link, '.');
    });
  });

  updateTeaserSound();
}

for (const button of document.querySelectorAll('[data-share-url]')) {
  button.addEventListener('click', async () => {
    const url = new URL('./', location.href);
    const shareTarget = button.dataset.shareUrl;
    url.hash = shareTarget;
    const status = document.getElementById(button.dataset.shareStatus);
    const request = Symbol();
    shareRequests.set(status, request);
    status.textContent = '';
    const isCurrentShare = () => shareRequests.get(status) === request
      && button.dataset.shareUrl === shareTarget && (button !== introShare || introDialog.open);

    if (navigator.share) {
      try {
        const title = button.dataset.shareTitle || (url.hash === '#launch' ? '$DIRTY launch | Dirty City' : 'DIRTY CITY');
        await navigator.share({title, url: url.href});
        return;
      } catch (error) {
        if (error.name === 'AbortError' || !isCurrentShare()) return;
      }
    }
    try {
      await navigator.clipboard.writeText(url.href);
      if (isCurrentShare()) status.textContent = 'Link copied.';
    } catch (error) {
      if (error.name !== 'AbortError' && isCurrentShare()) {
        const link = document.createElement('a');
        link.href = url.href;
        link.textContent = url.href;
        link.className = 'share-fallback';
        status.replaceChildren('Open or copy this link. ', link);
      }
    }
  });
}
