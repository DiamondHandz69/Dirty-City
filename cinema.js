const opening = document.querySelector('#opening');
const radio = document.querySelector('#radio');
const radioButton = document.querySelector('#radio-button');
const introDialog = document.querySelector('#intro-dialog');
const introVideo = document.querySelector('#intro-video');
const videos = [...document.querySelectorAll('video')];
const videoErrors = new Map();
let radioEnabled = false;
let introTrigger;

function syncRadio() {
  const filmHasSound = videos.some(video => !video.paused && !video.ended && !video.muted && video.volume > 0);
  if (radioEnabled && !filmHasSound) {
    radio.play().catch(() => {
      if (!radioEnabled || !radio.paused || videos.some(video => !video.paused && !video.muted)) return;
      setRadio(false);
    });
  } else {
    radio.pause();
  }
}

function setRadio(enabled) {
  radioEnabled = enabled;
  radioButton.setAttribute('aria-pressed', String(enabled));
  radioButton.textContent = enabled ? 'Radio on' : 'Radio off';
  syncRadio();
}

radioButton.addEventListener('click', () => setRadio(!radioEnabled));

for (const video of videos) {
  video.addEventListener('play', () => {
    for (const other of videos) {
      if (other !== video) other.pause();
    }
    syncRadio();
  });

  for (const event of ['pause', 'ended', 'volumechange']) {
    video.addEventListener(event, syncRadio);
  }

  video.addEventListener('loadstart', () => {
    videoErrors.get(video)?.remove();
    videoErrors.delete(video);
  });

  video.addEventListener('error', () => {
    if (!video.getAttribute('src') || videoErrors.has(video)) return;
    const message = document.createElement('p');
    message.className = 'media-error';
    message.setAttribute('role', 'status');
    const link = document.createElement('a');
    link.href = video.src;
    link.textContent = 'Open the MP4 directly';
    message.append('Video could not load. ', link);
    video.after(message);
    videoErrors.set(video, message);
    syncRadio();
  });
}

for (const button of document.querySelectorAll('[data-intro]')) {
  button.addEventListener('click', () => {
    introTrigger = button;
    document.querySelector('#intro-title').textContent = button.dataset.name;
    introVideo.setAttribute('aria-label', button.dataset.name + ' intro');
    introVideo.poster = button.dataset.poster;
    introVideo.src = 'assets/movie/' + button.dataset.intro + '.mp4';
    introDialog.showModal();
    introVideo.play().catch(() => {});
  });
}

introDialog.addEventListener('close', () => {
  introVideo.pause();
  introVideo.removeAttribute('src');
  introVideo.load();
  introTrigger?.focus({preventScroll: true});
});

if (!location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) {
  opening.muted = true;
  opening.play().catch(() => {});
}

document.querySelector('#share').addEventListener('click', async () => {
  const url = new URL('./', location.href).href;
  const status = document.querySelector('#share-status');
  try {
    if (navigator.share) {
      await navigator.share({title: 'DIRTY CITY', url});
      return;
    }
    await navigator.clipboard.writeText(url);
    status.textContent = 'Website link copied.';
  } catch (error) {
    if (error.name !== 'AbortError') status.textContent = url;
  }
});
