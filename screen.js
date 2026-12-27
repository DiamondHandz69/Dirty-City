const get = selector => document.querySelector(selector);
const menu = get('#menu');
const radio = get('#radio');
const sound = get('#sound');
const video = get('video');
const stage = get('.stage');
const dialog = get('dialog');

function closeMenu() {
  menu?.setAttribute('aria-expanded', 'false');
}
if (menu) menu.onclick = () => menu.setAttribute('aria-expanded', menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
    closeMenu();
    menu.focus();
  }
});
document.addEventListener('click', event => {
  if (!event.target.closest('header')) closeMenu();
});
// Keep the original speaker icon and button hit area during network changes.
const speaker = sound?.querySelector('svg');
const radioIndicator = document.createElement('span');
radioIndicator.setAttribute('aria-hidden', 'true');
radioIndicator.hidden = true;
if (speaker) sound.append(radioIndicator);

function indicateRadio(symbol) {
  if (!speaker) return;
  speaker.style.display = symbol ? 'none' : '';
  radioIndicator.textContent = symbol;
  radioIndicator.hidden = !symbol;
}

function setRadioLoading(loading) {
  indicateRadio(loading ? '…' : '');
  sound.setAttribute('aria-busy', String(loading));
  sound.setAttribute('aria-label', loading ? 'Radio loading. Tap to cancel' : 'Radio');
}

function showRadioFailure() {
  setRadioLoading(false);
  sound.setAttribute('aria-pressed', 'false');
  indicateRadio('↻');
  sound.setAttribute('aria-label', 'Radio unavailable. Retry');
}

let radioRequest = 0;
if (sound && radio) sound.onclick = async () => {
  const request = ++radioRequest;
  // A failed stream can still report paused=false. Retry it on the first tap.
  if (radio.error) {
    radio.load();
  } else if (!radio.paused) {
    setRadioLoading(false);
    return radio.pause();
  }
  try {
    setRadioLoading(true);
    await radio.play();
  } catch (error) {
    if (request !== radioRequest) return;
    if (error.name === 'AbortError') setRadioLoading(false);
    else if (radio.paused || radio.error) showRadioFailure();
    else setRadioLoading(false);
  }
};
function onRadioBuffering() {
  if (!sound || radio.paused || radio.ended || radio.error || radio.readyState >= 3) return;
  setRadioLoading(true);
}
radio?.addEventListener('waiting', onRadioBuffering);
radio?.addEventListener('stalled', onRadioBuffering);
radio?.addEventListener('playing', () => {
  if (radio.paused || radio.error) return;
  video?.pause();
  sound.setAttribute('aria-pressed', 'true');
  setRadioLoading(false);
});
radio?.addEventListener('pause', () => {
  if (!radio.paused || radio.error) return;
  setRadioLoading(false);
  sound.setAttribute('aria-pressed', 'false');
});
radio?.addEventListener('error', showRadioFailure);
video?.addEventListener('play', () => {
  if (video.paused || video.ended) return;
  radioRequest++;
  radio?.pause();
});

const shareRequests = new WeakMap();
async function share(url, status) {
  const request = Symbol();
  shareRequests.set(status, request);
  status.textContent = '';
  if (navigator.share) {
    try {
      await navigator.share({url});
      return;
    } catch (error) {
      if (error.name === 'AbortError' || shareRequests.get(status) !== request) return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    if (shareRequests.get(status) === request) status.textContent = 'Link copied';
  } catch (error) {
    if (error.name === 'AbortError' || shareRequests.get(status) !== request) return;
    const fallback = document.createElement('a');
    fallback.href = url;
    fallback.textContent = 'Open the link';
    status.replaceChildren('Sharing unavailable. ', fallback);
  }
}
const launch = get('.launch-share');
if (launch) launch.onclick = () => share(location.href, get('#launch-share-status'));

if (stage) {
  const button = get('.cover button');
  const error = get('.error');
  function cover() {
    video.controls = false;
    stage.classList.add('ready');
  }
  const playbackSource = video.dataset.film || video.getAttribute('src');
  function showPlaybackOptions() {
    if (playbackSource) {
      const link = get('.error a');
      const position = video.currentTime;
      const resume = !video.ended && Number.isFinite(position) && position > 0.25;
      link.href = playbackSource + (resume ? '#t=' + position.toFixed(3) : '');
      link.textContent = resume ? 'Resume in MP4 ↗' : 'Open MP4 ↗';
    }
    error.hidden = false;
  }

  let waitingTimer;
  let showingBufferHelp = false;
  function clearBufferHelp() {
    clearTimeout(waitingTimer);
    waitingTimer = undefined;
    if (!showingBufferHelp) return;
    showingBufferHelp = false;
    error.hidden = true;
    error.firstChild.textContent = 'Playback interrupted. ';
  }

  if (playbackSource) {
    error.setAttribute('role', 'status');
    function scheduleBufferHelp() {
      if (waitingTimer !== undefined || showingBufferHelp || video.paused || video.ended || video.error) return;
      if (video.readyState >= 3) return;
      waitingTimer = setTimeout(() => {
        waitingTimer = undefined;
        if (video.paused || video.ended || video.error || !video.controls || video.readyState >= 3) return;
        showingBufferHelp = true;
        error.firstChild.textContent = 'Still buffering. ';
        showPlaybackOptions();
      }, 8000);
    }
    // A seek can change the resume point while the buffering link stays visible.
    function refreshBufferLink() {
      if (showingBufferHelp && !error.hidden) showPlaybackOptions();
    }
    video.addEventListener('seeking', refreshBufferLink);
    video.addEventListener('seeked', refreshBufferLink);
    for (const event of ['waiting', 'stalled']) video.addEventListener(event, scheduleBufferHelp);
    for (const event of ['playing', 'canplay', 'pause', 'ended', 'emptied']) {
      video.addEventListener(event, clearBufferHelp);
    }
  }

  function showStageError() {
    clearBufferHelp();
    showPlaybackOptions();
    if (!video.controls) return;
    const restoreFocus = document.activeElement === video;
    cover();
    if (restoreFocus) button.focus({preventScroll:true});
  }

  const synopsis = video.dataset.film && get('.cover p:not(#runtime)');
  const previewLink = synopsis && get('.cover a[href="library.html#dc-film-feature"]');
  let recapLink;
  let chapterPrompt;
  let stagePlayAttempt;
  cover();
  button.onclick = () => {
    if (chapterPrompt) {
      chapterPrompt.replaceWith(synopsis);
      if (recapLink) {
        recapLink.replaceWith(previewLink);
        recapLink = null;
      }
      chapterPrompt = null;
    }
    if (video.error) {
      const position = video.ended ? 0 : video.currentTime;
      video.load();
      if (Number.isFinite(position) && position > 0) video.currentTime = position;
    }
    stage.classList.remove('ready');
    error.hidden = true;
    video.controls = true;
    const attempt = video.play();
    stagePlayAttempt = attempt;
    attempt.catch(reason => {
      if (stagePlayAttempt === attempt && reason.name !== 'AbortError') showStageError();
    });
    video.focus({preventScroll:true});
  };
  video.onended = () => {
    const restoreFocus = document.activeElement === video;
    video.load();
    if (synopsis && !chapterPrompt) {
      const link = document.createElement('a');
      link.className = 'browse';
      link.href = 'library.html#next-chapter';
      link.textContent = 'Preview Chapter Two · The Missing Cargo →';
      chapterPrompt = document.createElement('p');
      chapterPrompt.append(link);
      synopsis.replaceWith(chapterPrompt);
      // Reuse the preview slot so the end screen stays compact on phones.
      if (previewLink) {
        recapLink = document.createElement('a');
        recapLink.className = 'browse';
        recapLink.href = 'library.html#episode-next-watch';
        recapLink.textContent = 'Follow the Berth 9 clues →';
        previewLink.replaceWith(recapLink);
      }
    }
    cover();
    // Start at the first end-screen action so Tab reaches replay and the recap.
    if (restoreFocus) {
      const firstAction = chapterPrompt?.querySelector('a') ?? button;
      firstAction.focus({preventScroll:true});
    }
  };
  video.onerror = () => {
    if (video.dataset.film && stage.classList.contains('ready')) {
      button.disabled = false;
      get('#runtime').textContent = 'Playback not confirmed — tap Watch Movie to retry or open the MP4 directly.';
    }
    showStageError();
  };
  if (video.dataset.film) {
    const film = video.dataset.film;
    const progressKey = 'dirty-city:position:' + film;
    let resumeButton;
    function savePosition() {
      const time = video.currentTime;
      if (!video.readyState || video.error || !Number.isFinite(time)) return;
      try {
        if (video.ended || time < 5 || time >= video.duration - 5) {
          sessionStorage.removeItem(progressKey);
        } else {
          sessionStorage.setItem(progressKey, String(time));
        }
      } catch { /* Playback also works with storage disabled. */ }
    }
    // Mobile tabs can be suspended before pause or pagehide fires.
    let lastCheckpoint = -Infinity;
    function checkpoint() {
      if (!video.controls || video.seeking) return;
      savePosition();
      lastCheckpoint = performance.now();
    }
    video.addEventListener('timeupdate', () => {
      if (!video.paused && performance.now() - lastCheckpoint >= 10000) checkpoint();
    });
    video.addEventListener('seeked', checkpoint);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) checkpoint();
    });
    video.addEventListener('pause', savePosition);
    window.addEventListener('pagehide', () => {
      if (video.controls) savePosition();
    });
    video.addEventListener('ended', () => {
      try { sessionStorage.removeItem(progressKey); } catch {}
    });
    button.addEventListener('click', () => resumeButton?.remove());
    function offerResume(duration) {
      if (video.controls || resumeButton || chapterPrompt) return;
      let time;
      try { time = Number(sessionStorage.getItem(progressKey)); } catch { return; }
      if (!Number.isFinite(time) || time < 5 || time >= duration - 5) return;
      resumeButton = document.createElement('button');
      resumeButton.type = 'button';
      resumeButton.style.cssText = 'margin-top:8px;background:#28171d;color:#efc888;min-height:44px;padding:10px 16px';
      resumeButton.textContent = 'Resume at ' + Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0');
      resumeButton.onclick = () => {
        video.currentTime = time;
        button.click();
      };
      button.after(resumeButton);
    }
    video.onloadedmetadata = () => {
      const seconds = Math.round(video.duration);
      if (!Number.isFinite(seconds) || seconds <= 0) return;
      offerResume(video.duration);
      get('#runtime').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      button.disabled = false;
    };
    video.preload = 'metadata';
    if (!video.getAttribute('src')) video.src = film;
  }
}

if (typeof dialog?.showModal === 'function') {
  const status = get('dialog p');
  const options = get('dialog details');
  // Match the scene guide's cast reel offsets, including fractional seconds.
  const introCues = [[0,"Dirty"],[7.48,"La Jefa"],[17.48,"Dread"],[27.48,"Nadya"],[37.48,"Sheikh"],[45.396,"Connect"],[53.313,"Tank"],[63.313,"The Jobber"],[73.313,"Outlaw"]];
  const cuePicker = document.createElement('select');
  const trailerCues = [[0,"Harbor opening"],[19,"Dirty and La Jefa"],[35,"Crew montage"],[53,"Closing title"]];
  const episodeCues = [[0,"Dirty arrives"],[7.521,"The convoy"],[17.688,"The escape"],[24.8,"Radio exchange"],[32.938,"La Jefa’s reply"]];
  cuePicker.style.cssText = 'max-width:100%;min-height:44px;padding:8px;font:inherit;color:white;background:#17171c;border:1px solid #888;border-radius:6px';
  cuePicker.hidden = true;
  function configureCues(link) {
    const cast = link.dataset.guide === 'cast-reel';
    const episode = link.href.endsWith('/dirty-city-episode-1-radio-cut.mp4');
    const trailer = link.href.endsWith('/dirty-city-launch-trailer.mp4');
    const cues = cast ? introCues : episode ? episodeCues : trailer ? trailerCues : null;
    cuePicker.replaceChildren();
    cuePicker.hidden = !cues;
    if (cuePicker.hidden) return;
    const label = cast ? 'Jump to a crew intro' : episode ? 'Jump to an Episode 1 scene' : 'Jump to a launch trailer scene';
    cuePicker.setAttribute('aria-label', label);
    cuePicker.add(new Option(label + '…', ''));
    for (const [seconds, name] of cues) {
      cuePicker.add(new Option(name, String(seconds)));
    }
  }
  options.before(cuePicker);
  function playClip() {
    const attempt = video.play();
    playAttempt = attempt;
    attempt.catch(error => {
      if (playAttempt !== attempt || !dialog.open || !video.paused || video.error || error.name === 'AbortError') return;
      const fallback = document.createElement('a');
      updateClipLink(fallback);
      status.replaceChildren('Tap play to start, or ', fallback, '.');
    });
  }
  cuePicker.onchange = () => {
    if (cuePicker.hidden || !dialog.open || cuePicker.value === '') return;
    const seconds = Number(cuePicker.value);
    const replay = video.ended;
    cuePicker.selectedIndex = 0;
    video.currentTime = seconds;
    if (replay) playClip();
  };
  const shareStatus = document.createElement('div');
  shareStatus.setAttribute('role', 'status');
  options.append(shareStatus);
  let playAttempt;
  let clipTrigger;
  let bufferingTimer;
  let recoveryTimer;
  let recoveryLink;
  const bufferingMessage = 'Buffering clip…';

  function clearBuffering() {
    clearTimeout(bufferingTimer);
    clearTimeout(recoveryTimer);
    recoveryTimer = undefined;
    if (recoveryLink && status.contains(recoveryLink)) status.textContent = '';
    recoveryLink = undefined;
    bufferingTimer = undefined;
    if (status.textContent === bufferingMessage) status.textContent = '';
  }

  function showSustainedBuffering() {
    if (recoveryTimer !== undefined || !dialog.open || video.paused || video.error || bufferingTimer !== undefined) return;
    bufferingTimer = setTimeout(() => {
      bufferingTimer = undefined;
      if (dialog.open && !video.paused && !video.error &&
          video.readyState < video.HAVE_FUTURE_DATA && !status.textContent) {
        status.textContent = bufferingMessage;
        recoveryTimer = setTimeout(() => {
          if (!dialog.open || video.paused || video.error || video.ended || !video.src ||
              video.readyState >= video.HAVE_FUTURE_DATA || status.textContent !== bufferingMessage) return;
          recoveryLink = showClipOptions('Still buffering. ');
        }, 7500);
      }
    }, 500);
  }

  for (const event of ['waiting', 'stalled']) video.addEventListener(event, showSustainedBuffering);
  for (const event of ['canplay', 'playing', 'pause', 'ended', 'emptied', 'error']) {
    video.addEventListener(event, clearBuffering);
  }

  const continuations = new Map([
    ['the-boss-final.mp4', {
      message: 'The Boss finished.',
      anchor: 'the-convoy-final',
      label: 'Watch The Convoy',
    }],
    ['the-convoy-final.mp4', {
      message: 'The Convoy finished.',
      anchor: 'the-escape-final',
      label: 'Watch The Escape',
    }],
    ['the-escape-final.mp4', {
      message: 'The Escape finished.',
      anchor: 'episode-radio-cue',
      label: 'Jump to Dirty and La Jefa’s radio exchange',
    }],
    ['dirty-city-homepage-teaser.mp4', {
      message: 'Teaser finished.',
      anchor: 'opening',
      label: 'Watch the launch trailer',
    }],
    ['dirty-city-episode-1-opener.mp4', {
      message: 'Original opener finished.',
      anchor: 'dc-film-feature',
      label: 'Watch the Episode 1 radio cut',
    }],
    ['dirty-city-continuous-cut.mp4', {
      message: 'Continuous cut finished.',
      anchor: 'episode-radio-cue',
      label: 'Jump to Dirty and La Jefa’s radio exchange',
    }],
    ['dirty-city-cast-reel.mp4', {
      message: 'Cast reel finished.',
      anchor: 'crew',
      label: 'Browse the individual crew intros',
    }],
    ['dirty-city-launch-trailer.mp4', {
      message: 'Launch trailer finished.',
      anchor: 'dc-film-feature',
      label: 'Watch the Episode 1 radio cut',
    }],
    ['dirty-city-episode-1-radio-cut.mp4', {
      message: 'Episode 1 preview finished.',
      anchor: 'episode-crossing-clue',
      label: 'Follow La Jefa’s Berth 9 clue',
    }],
    ['dirty-city-episode-2-cold-open.mp4', {
      message: 'Two Cases finished.',
      anchor: 'chapter-two-manifest',
      label: 'Compare the signatures on Connect’s manifest',
    }],
  ]);
  function createContinuationLink(continuation) {
    const next = document.createElement('a');
    next.href = 'library.html#' + continuation.anchor;
    next.textContent = continuation.label;
    return next;
  }
  video.addEventListener('ended', () => {
    if (!dialog.open || !video.ended) return;
    const clip = new URL(video.src).pathname.split('/').pop();
    const continuation = continuations.get(clip);
    if (!continuation) return;
    status.replaceChildren(continuation.message + ' ', createContinuationLink(continuation));
  });
  video.addEventListener('playing', () => { status.textContent = ''; });
  video.addEventListener('error', () => {
    if (!dialog.open || !video.error || !video.src) return;
    showClipOptions('This clip could not play. ');
  });

  function updateClipLink(fallback) {
    const directUrl = new URL(video.src);
    const position = video.currentTime;
    const canResume = Number.isFinite(position) && position > 0.25;
    if (canResume) directUrl.hash = 't=' + position.toFixed(3);
    fallback.href = directUrl.href;
    fallback.textContent = canResume ? 'Resume in the MP4' : 'Open the MP4 directly';
    return directUrl;
  }

  function refreshClipRecovery() {
    if (dialog.open && video.src && recoveryLink && status.contains(recoveryLink)) {
      updateClipLink(recoveryLink);
    }
  }
  video.addEventListener('seeking', refreshClipRecovery);
  video.addEventListener('seeked', refreshClipRecovery);

  function showClipOptions(message) {
    const fallback = document.createElement('a');
    const directUrl = updateClipLink(fallback);
    const continuation = continuations.get(directUrl.pathname.split('/').pop());
    const actions = [message, fallback];
    if (continuation) actions.push(' · ', createContinuationLink(continuation));
    status.replaceChildren(...actions);
    return fallback;
  }

  for (const link of document.querySelectorAll('.shelf a[data-guide]')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.onclick = event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
      event.preventDefault();
      clearBuffering();
      shareRequests.delete(shareStatus);
      shareStatus.textContent = '';
      status.textContent = '';
      options.open = false;
      configureCues(link);
      get('#movie-title').textContent = getTitle(link);
      get('#guide').href = 'library.html#' + link.dataset.guide;
      get('#open').href = get('#save').href = link.href;
      get('#share').onclick = () => share(link.href, shareStatus);
      video.replaceChildren();
      video.poster = link.querySelector('img').src;
      video.src = link.href;
      const chapters = {'dc-film-feature':'episode-one','cast-reel':'cast-reel'}[link.dataset.guide];
      if (chapters && !link.href.includes('opener')) {
        const track = document.createElement('track');
        track.kind = 'chapters';
        track.label = 'Chapters';
        track.srclang = 'en';
        track.src = 'assets/movie/' + chapters + '-chapters.vtt';
        track.default = true;
        video.append(track);
      }
      clipTrigger = link;
      dialog.showModal();
      dialog.scrollTop = 0;
      playClip();
    };
  }
  dialog.onclose = () => {
    if (dialog.open) return;
    playAttempt = undefined;
    shareRequests.delete(shareStatus);
    clearBuffering();
    video.pause();
    video.replaceChildren();
    video.removeAttribute('src');
    video.load();
    if (document.activeElement === document.body || dialog.contains(document.activeElement)) {
      clipTrigger?.focus({preventScroll: true});
    }
    clipTrigger = undefined;
  };
}
function getTitle(link) {
  return link.querySelector('span').textContent;
}

const crewProfiles = [
  ['dirty', 'Dirty'],
  ['la-jefa', 'La Jefa'],
  ['dread', 'Dread'],
  ['nadya', 'Nadya'],
  ['sheikh', 'Sheikh'],
  ['connect', 'Connect'],
  ['tank', 'Tank'],
  ['the-jobber', 'The Jobber'],
  ['outlaw', 'Outlaw'],
];

function addIntroNavigation() {
  const back = get('article > a[href="crew.html"]');
  if (!back) return;
  const page = location.pathname.split('/').pop().replace(/\.html$/, '');
  const index = crewProfiles.findIndex(([slug]) => slug === page);
  if (index < 0) return;

  const next = crewProfiles[index + 1];
  const link = document.createElement('a');
  link.href = next ? next[0] + '.html' : 'library.html#cast-reel';
  link.textContent = next ? 'Next intro · ' + next[1] + ' →' : 'Watch all nine intros →';
  const row = document.createElement('p');
  row.setAttribute('role', 'navigation');
  row.setAttribute('aria-label', 'Crew introductions');
  row.append('Intro ' + (index + 1) + ' of ' + crewProfiles.length, document.createElement('br'));
  const previous = crewProfiles[index - 1];
  if (previous) {
    const prevLink = document.createElement('a');
    prevLink.href = previous[0] + '.html';
    prevLink.textContent = '← Previous intro · ' + previous[1];
    row.append(prevLink, document.createElement('br'));
  }
  row.append(link);
  back.before(row);
}
addIntroNavigation();

function bookmark() {
  if (!get('.premiere')) return;
  const id = location.hash.slice(1);
  if (!id || id === 'home') return;
  const routes = new Map([['launch','token'],['memes','memes'],['watch','cinema'],['crew','crew'],['cinema','cinema']]);
  for (const [slug] of crewProfiles) routes.set(slug,slug);
  location.replace(routes.has(id) ? routes.get(id) + '.html' : 'library.html' + location.hash);
}
bookmark();
window.addEventListener('hashchange', bookmark);
