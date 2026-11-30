// Run with: node test/music-background.js [--built]
// Real vendored APlayer + the two production scripts; only browser media and HTTP
// are simulated. This catches competing ended handlers that an APlayer stub misses.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const assetRoot = process.argv.includes('--built') ? 'public' : 'source';
const aplayerSource = read(assetRoot + '/lib/APlayer.min.js');
const guardSource = read(assetRoot + '/js/music-playback-guard.js');
const engineSource = read(assetRoot + '/js/music-playlist.js');
const gridSource = read(assetRoot + '/js/music-playlist-grid.js');
const cdn = 'https://cdn.jsdelivr.net/gh/MuAn1228/music-assets@master/';
const playlist = Array.from({ length: 5 }, (_, index) => ({
  id: 910001 + index,
  name: 'Background track ' + index,
  artist: 'Test artist',
  cover: '/img/music/test-' + index + '.jpg'
}));
const localIds = [2085859568, 910001, 910003];
const expectedUrl = index => localIds.includes(playlist[index].id)
  ? cdn + playlist[index].id + '.mp3'
  : 'https://music.163.com/song/media/outer/url?id=' + playlist[index].id + '.mp3';
const metingUrl = id => 'https://api.injahow.cn/meting/?server=netease&type=url&id=' + id;
const expectedSource = index => localIds.includes(playlist[index].id)
  ? expectedUrl(index) : metingUrl(playlist[index].id);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function until(predicate, description) {
  const deadline = Date.now() + 3000;
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error('Timed out: ' + description);
    await delay(5);
  }
}

async function createBrowser(options = {}) {
  const pageErrors = [];
  const console = new VirtualConsole();
  console.on('jsdomError', error => pageErrors.push(error));
  const dom = new JSDOM('<!doctype html><html><body>' +
    '<header id="page-header"><div id="page-site-info"></div></header>' +
    '</body></html>', {
    url: 'https://muan1228.github.io' + (options.path || '/fun/music/'),
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole: console
  });
  const { window } = dom;
  const { document } = window;
  const actions = {};
  const requests = [];
  const plays = [];
  const sourceChanges = [];
  const stateEvents = [];
  const diagnosticEvents = [];
  let readyEvents = 0;
  let hidden = false;
  let autoPlaying = true;
  let holdReady = false;
  const waitingReady = [];
  const deferredReadyPlays = [];
  let releasePlaylist;
  const playlistResponse = options.deferPlaylistResponse
    ? new Promise(resolve => { releasePlaylist = resolve; }) : null;
  const mediaState = new WeakMap();
  const state = audio => {
    if (!mediaState.has(audio)) mediaState.set(audio, {
      paused: true, ended: false, time: 0, src: '', readyState: 0, generation: 0, error: null
    });
    return mediaState.get(audio);
  };
  const queue = callback => window.setTimeout(callback, 0);
  const event = (audio, name) => audio.dispatchEvent(new window.Event(name));
  const mediaProto = window.HTMLMediaElement.prototype;
  Object.defineProperties(mediaProto, {
    paused: { configurable: true, get() { return state(this).paused; } },
    ended: { configurable: true, get() { return state(this).ended; } },
    error: { configurable: true, get() { return state(this).error; } },
    currentTime: {
      configurable: true,
      get() { return state(this).time; },
      set(value) { state(this).time = Number(value); }
    },
    duration: { configurable: true, get() { return 180; } },
    readyState: { configurable: true, get() { return state(this).readyState; } },
    buffered: { configurable: true, get() { return { length: 0 }; } },
    currentSrc: { configurable: true, get() { return state(this).src; } },
    src: {
      configurable: true,
      get() { return state(this).src; },
      set(value) {
        const data = state(this);
        const wasPlaying = !data.paused;
        data.src = value ? new URL(value, window.location.href).href : '';
        data.time = 0;
        data.paused = true;
        data.ended = false;
        data.readyState = 0;
        data.error = null;
        const generation = ++data.generation;
        sourceChanges.push(data.src);
        queue(() => {
          if (data.generation !== generation) return;
          if (wasPlaying) event(this, 'pause');
          event(this, 'emptied');
          event(this, 'loadstart');
          if (!data.src) return;
          const completeReady = () => {
            if (data.generation !== generation) return;
            data.readyState = 4;
            event(this, 'loadedmetadata');
            event(this, 'durationchange');
            event(this, 'canplay');
          };
          if (holdReady) waitingReady.push(completeReady);
          else completeReady();
        });
      }
    }
  });
  mediaProto.load = function () {};
  mediaProto.canPlayType = () => 'probably';
  mediaProto.play = function () {
    const data = state(this);
    plays.push({ src: data.src, hidden, readyState: data.readyState, autoplay: this.autoplay });
    if (options.hiddenPlayNeedsReady && hidden && (data.readyState < 3 || options.readyPlayStaysPending)) {
      data.paused = true;
      return new Promise(() => {}); // Device report: no play/playing and the promise never settles.
    }
    if (options.rejectReadyPlay && hidden && data.readyState >= 3) {
      data.paused = true;
      return Promise.reject(new window.DOMException('Ready playback rejected', 'NotAllowedError'));
    }
    if (options.deferReadyPlay && hidden && data.readyState >= 3) {
      return new Promise((resolve, reject) => deferredReadyPlays.push({ resolve, reject }));
    }
    const wasPaused = data.paused;
    data.paused = false;
    data.ended = false;
    const generation = data.generation;
    return new Promise(resolve => queue(() => {
      if (data.generation !== generation || data.paused) { resolve(); return; }
      if (wasPaused) event(this, 'play');
      if (autoPlaying) event(this, 'playing');
      resolve();
    }));
  };
  mediaProto.pause = function () {
    const data = state(this);
    if (data.paused) return;
    data.paused = true;
    queue(() => event(this, 'pause'));
  };
  Object.defineProperties(document, {
    hidden: { configurable: true, get: () => hidden },
    visibilityState: { configurable: true, get: () => hidden ? 'hidden' : 'visible' }
  });
  if (options.mediaSession !== false) {
    Object.defineProperty(window.navigator, 'mediaSession', { value: {
      metadata: null,
      playbackState: 'none',
      setActionHandler(name, handler) { actions[name] = handler; },
      setPositionState(value) { this.positionState = value; }
    } });
    window.MediaMetadata = class MediaMetadata { constructor(value) {
      if (options.metadataFails) throw new Error('Artwork rejected');
      Object.assign(this, value);
    } };
  }
  window.fetch = async url => {
    requests.push(String(url));
    if (String(url).includes('/data/local-playlist-ids.json')) {
      return { ok: true, json: async () => [...localIds] };
    }
    if (String(url).includes('/data/music-playlist.json')) {
      if (playlistResponse) await playlistResponse;
      return { ok: true, json: async () => playlist.map(item => ({ ...item })) };
    }
    if (String(url).includes('api.injahow.cn/meting/')) {
      if (options.metingHangs) return new Promise(() => {});
      if (options.metingFails) throw new Error('Meting unavailable');
      const id = new URL(url).searchParams.get('id');
      return { ok: true, json: async () => [{ url: 'https://audio.example.test/' + id + '.mp3' }] };
    }
    throw new Error('Unexpected HTTP request: ' + url);
  };
  document.addEventListener('blog-music-ready', () => readyEvents++);
  document.addEventListener('blog-music-statechange', e => stateEvents.push(e.detail));
  if (options.saved) window.sessionStorage.setItem('blog-music-state', JSON.stringify(options.saved));
  if (options.diagnostics) {
    window.__createBlogMusicDiagnostics = () => ({
      record(event, details) { diagnosticEvents.push({ event, details }); }
    });
  }
  // 假连续流模块：只记录引擎的接线调用，媒体元素仍由上面的仿真实现驱动。
  const stream = { calls: [], hooks: null, active: false, pending: false };
  if (options.continuous) {
    window.__createBlogContinuousStream = function (audio, hooks) {
      stream.hooks = hooks;
      stream.audio = audio;
      return {
        supported: true,
        isActive() { return stream.active; },
        isPending() { return stream.pending; },
        beginPending() { stream.pending = true; stream.calls.push({ name: 'beginPending' }); },
        start(index, settings) {
          stream.calls.push({ name: 'start', index, options: settings });
          if (options.continuousStartFails) return false;
          stream.active = true;
          stream.pending = false;
          return true;
        },
        jump(index, offset, autoplay) {
          stream.calls.push({ name: 'jump', index, offset, autoplay });
          return true;
        },
        stop() {
          stream.calls.push({ name: 'stop' });
          stream.active = false;
          stream.pending = false;
        },
        prefetchBurst() {
          stream.calls.push({ name: 'prefetchBurst' });
          return stream.active ? 1 : 0;
        }
      };
    };
  }
  window.eval(aplayerSource);
  window.eval(guardSource);
  if (options.grid !== false && options.gridFirst) window.eval(gridSource);
  window.eval(engineSource);
  await until(() => window.__blogMusic && window.__blogMusic.ap, 'engine initializes');
  await delay(20);
  if (options.grid !== false && !options.gridFirst) window.eval(gridSource);
  if (options.grid !== false) {
    await until(() => document.querySelectorAll('.mf-row').length === playlist.length, 'grid loads');
    await delay(20);
  }
  const engine = window.__blogMusic;
  const browser = {
    window, document, engine, actions, requests, plays, sourceChanges, stateEvents, pageErrors, stream, diagnosticEvents,
    readyCount: () => readyEvents,
    releasePlaylist() { if (releasePlaylist) releasePlaylist(); },
    setAutoPlaying(value) { autoPlaying = value; },
    holdReady(value = true) { holdReady = value; },
    releaseReady() { holdReady = false; waitingReady.splice(0).forEach(complete => complete()); },
    mediaEvent(name) { event(engine.audio(), name); },
    setMediaError(value) { state(engine.audio()).error = value; },
    rejectDeferredReadyPlay(index, name = 'NotAllowedError') {
      assert.ok(deferredReadyPlays[index], 'readiness retry promise exists');
      deferredReadyPlays[index].reject(new window.DOMException('Late old-source failure', name));
    },
    hide(value = true) {
      hidden = value;
      document.dispatchEvent(new window.Event('visibilitychange'));
    },
    mediaKey(name, code) {
      const event = new window.Event('keydown', { bubbles: true, cancelable: true });
      event.key = name;
      event.keyCode = code;
      document.dispatchEvent(event);
      return event;
    },
    async clickTrack(index) {
      document.querySelector('.mf-row[data-i="' + index + '"]').click();
      await delay(20);
    },
    async finish() {
      const audio = engine.audio();
      const data = state(audio);
      assert.equal(data.paused, false, 'song must be playing before natural end');
      data.time = 180;
      data.ended = true;
      data.paused = true;
      event(audio, 'timeupdate');
      event(audio, 'pause');
      event(audio, 'ended');
      await delay(20);
    },
    async failSource() {
      state(engine.audio()).error = { code: 4 };
      event(engine.audio(), 'error');
      await delay(20);
    },
    async fail() {
      const before = engine.getState();
      const source = engine.audio().src;
      await this.failSource();
      // A song failure exhausts both network sources; a primary-source failure alone is a retry.
      if (source.includes('api.injahow.cn/meting/') && engine.getState().owner === before.owner &&
          engine.getState().index === before.index && engine.audio().src === before.src) {
        await this.failSource();
      }
    },
    async navigateAway() {
      document.dispatchEvent(new window.Event('pjax:send'));
      document.getElementById('page-header').remove();
      window.history.replaceState(null, '', '/about-site/');
      document.dispatchEvent(new window.Event('pjax:complete'));
      await delay(20);
    },
    async enterMusic() {
      window.history.replaceState(null, '', '/fun/music/');
      const header = document.createElement('header');
      header.id = 'page-header';
      header.innerHTML = '<div id="page-site-info"></div>';
      document.body.prepend(header);
      window.eval(gridSource);
      document.dispatchEvent(new window.Event('pjax:complete'));
      await until(() => document.querySelectorAll('.mf-row').length === playlist.length, 'reentered grid loads');
      await delay(20);
    },
    close() { dom.window.close(); }
  };
  return browser;
}

function assertTrack(browser, owner, index) {
  const result = browser.engine.getState();
  assert.equal(result.owner, owner);
  assert.equal(result.index, index);
  assert.equal(browser.engine.ap.list.index, index);
  if (owner === 'big') assert.equal(result.src, expectedUrl(index));
  return result;
}

let passed = 0;
let failed = 0;
async function test(name, options, run) {
  let browser;
  try {
    browser = await createBrowser(options);
    await run(browser);
    assert.deepEqual(browser.pageErrors.map(error => error.message), [], 'no uncaught browser errors');
    passed++;
    console.log('PASS ' + name);
  } catch (error) {
    failed++;
    console.error('FAIL ' + name + '\n' + error.stack);
  } finally {
    if (browser) browser.close();
  }
}

(async () => {
  await test('unrequested remote songs never block player readiness or trigger metadata requests', {
    grid: false, metingHangs: true
  }, async b => {
    assert.equal(b.readyCount(), 1);
    assert.equal(b.requests.some(url => url.includes('api.injahow.cn/meting/')), false);
    assert.ok(b.engine.ap.list.audios.length > 40);
    b.engine.play();
    await delay(20);
    assert.equal(b.engine.getState().playing, true);
  });

  await test('real APlayer initializes mini queue and announces readiness once', {}, async b => {
    assert.ok(b.engine.ap instanceof b.window.APlayer);
    assert.equal(b.readyCount(), 1);
    assertTrack(b, 'mini', 0);
    assert.equal(b.engine.getState().src, cdn + '2085859568.mp3');
    assert.ok(b.engine.ap.list.audios.length > playlist.length);
    assert.equal(b.requests.some(url => url.includes('api.injahow.cn/meting/')), false);
    b.window.eval(engineSource);
    assert.equal(b.readyCount(), 1);
    assert.equal(b.document.querySelectorAll('.aplayer').length, 1);
  });

  await test('grid started before engine registers full big queue using whitelist URLs', { gridFirst: true }, async b => {
    await b.clickTrack(2);
    assertTrack(b, 'big', 2);
    assert.deepEqual(Array.from(b.engine.ap.list.audios, item => item.url), playlist.map((_, i) => expectedUrl(i)));
    assert.equal(b.engine.getState().playing, true);
    assert.equal(b.document.querySelector('.mf-active').dataset.i, '2');
  });

  await test('classic remote playback tries Meting then official audio before marking the song unavailable', {}, async b => {
    b.setAutoPlaying(false);
    await b.clickTrack(1);
    assert.equal(b.engine.audio().src, metingUrl(playlist[1].id));
    let errors = 0;
    b.document.addEventListener('blog-music-error', () => errors++);
    const plays = b.plays.length;
    await b.failSource();
    assertTrack(b, 'big', 1);
    assert.equal(b.engine.audio().src, expectedUrl(1));
    assert.equal(b.plays.length, plays + 1, 'the replacement source requests playback exactly once');
    assert.equal(errors, 0, 'a working fallback does not mark the row unavailable');
    await b.failSource();
    assertTrack(b, 'big', 2);
    assert.equal(errors, 1, 'the song fails only after both sources fail');
  });

  await test('classic source fallback respects pause and does not request playback', {}, async b => {
    await b.clickTrack(1);
    b.engine.pause();
    await delay(20);
    const plays = b.plays.length;
    await b.failSource();
    assertTrack(b, 'big', 1);
    assert.equal(b.engine.audio().src, expectedUrl(1));
    assert.equal(b.plays.length, plays);
    assert.equal(b.engine.getState().playing, false);
  });

  await test('late error events without a current media error cannot override a newer selection', {}, async b => {
    await b.clickTrack(1);
    await b.clickTrack(3);
    const sources = b.sourceChanges.length;
    b.mediaEvent('error');
    await delay(20);
    assertTrack(b, 'big', 3);
    assert.equal(b.sourceChanges.length, sources);
    assert.equal(b.engine.getState().playing, true);
  });

  await test('hidden natural end switches once, starts next track once, never plays mini', {}, async b => {
    await b.clickTrack(0);
    b.hide();
    let switches = 0;
    b.engine.ap.on('listswitch', () => switches++);
    const previousPlays = b.plays.length;
    const previousSources = b.sourceChanges.length;
    await b.finish();
    assert.equal(switches, 1);
    assertTrack(b, 'big', 1);
    assert.equal(b.engine.getState().playing, true);
    assert.equal(b.plays.length - previousPlays, 1);
    assert.deepEqual(b.sourceChanges.slice(previousSources), [expectedSource(1)]);
    assert.deepEqual(b.plays.slice(previousPlays).map(call => call.src), [expectedSource(1)]);
    assert.equal(b.stateEvents.at(-1).index, 1);
  });

  await test('several hidden track endings keep order and wrap last track to first', {}, async b => {
    await b.clickTrack(0);
    b.hide();
    for (const index of [1, 2, 3, 4, 0, 1]) {
      await b.finish();
      assertTrack(b, 'big', index);
      assert.equal(b.engine.getState().playing, true);
    }
  });

  await test('removing music page during PJAX preserves queue and background continuation', {}, async b => {
    await b.clickTrack(1);
    const audio = b.engine.audio();
    const playCount = b.plays.length;
    await b.navigateAway();
    assert.equal(b.plays.length, playCount);
    b.hide();
    await b.finish();
    assertTrack(b, 'big', 2);
    await b.finish();
    assertTrack(b, 'big', 3);
    assert.equal(b.engine.audio(), audio);
    assert.equal(b.document.querySelector('.music-favs'), null);
  });

  await test('reentering music page mirrors current state without duplicate end handlers', {}, async b => {
    await b.clickTrack(0);
    for (let i = 0; i < 3; i++) {
      await b.navigateAway();
      await b.finish();
      await b.enterMusic();
      assertTrack(b, 'big', i + 1);
      assert.equal(b.document.querySelectorAll('.music-favs').length, 1);
      assert.equal(b.document.querySelector('.mf-active').dataset.i, String(i + 1));
    }
    let switches = 0;
    b.engine.ap.on('listswitch', () => switches++);
    await b.finish();
    assertTrack(b, 'big', 4);
    assert.equal(switches, 1);
    b.document.getElementById('mf-next').click();
    await delay(20);
    assertTrack(b, 'big', 0);
    assert.equal(switches, 2);
  });

  await test('manual pause stays paused across visibility and PJAX changes', {}, async b => {
    await b.clickTrack(0);
    b.engine.pause();
    await delay(20);
    const playCount = b.plays.length;
    b.hide();
    b.hide(false);
    await b.navigateAway();
    assert.equal(b.engine.getState().playing, false);
    assert.equal(b.plays.length, playCount);
  });

  await test('lock-screen Media Session play pause next previous use active queue', {}, async b => {
    await b.clickTrack(1);
    b.hide();
    for (const name of ['play', 'pause', 'nexttrack', 'previoustrack']) assert.equal(typeof b.actions[name], 'function');
    b.actions.pause();
    await delay(20);
    assert.equal(b.engine.getState().playing, false);
    assert.equal(b.window.navigator.mediaSession.playbackState, 'paused');
    b.actions.play();
    await delay(20);
    assert.equal(b.engine.getState().playing, true);
    b.actions.nexttrack();
    await delay(20);
    assertTrack(b, 'big', 2);
    assert.equal(b.window.navigator.mediaSession.metadata.title, playlist[2].name);
    b.actions.previoustrack();
    await delay(20);
    assertTrack(b, 'big', 1);
  });

  await test('three failures stop after two skipped tracks despite repeated play events', {}, async b => {
    b.setAutoPlaying(false);
    await b.clickTrack(0);
    b.hide();
    await b.fail();
    assertTrack(b, 'big', 1);
    await b.fail();
    assertTrack(b, 'big', 2);
    await b.fail();
    assertTrack(b, 'big', 2);
    assert.equal(b.engine.getState().playing, false);
    const playCount = b.plays.length;
    await delay(2150); // APlayer's own delayed error handler must not run later.
    assertTrack(b, 'big', 2);
    assert.equal(b.plays.length, playCount);
  });

  await test('successful playing resets consecutive-error budget', {}, async b => {
    b.setAutoPlaying(false);
    await b.clickTrack(0);
    await b.fail();
    assertTrack(b, 'big', 1);
    b.setAutoPlaying(true);
    b.engine.play();
    await delay(20);
    b.setAutoPlaying(false);
    await b.fail();
    assertTrack(b, 'big', 2);
    await b.fail();
    assertTrack(b, 'big', 3);
    assert.equal(b.engine.getState().playing, true);
  });

  await test('mini queue still advances naturally without Media Session or Meting', { grid: false, mediaSession: false, metingFails: true }, async b => {
    b.engine.play();
    await delay(20);
    b.hide();
    await b.finish();
    const result = assertTrack(b, 'mini', 1);
    assert.equal(result.src, 'https://music.163.com/song/media/outer/url?id=1496089152.mp3');
    assert.equal(result.playing, true);
  });

  await test('non-music page restores full saved big queue and refreshes stale URL', {
    grid: false,
    path: '/about-site/',
    saved: { owner: 'big', index: 1, src: 'https://expired.example.test/old.mp3',
      name: playlist[1].name, artist: playlist[1].artist, cover: playlist[1].cover, time: 42, playing: true }
  }, async b => {
    await until(() => b.engine.getState().owner === 'big', 'saved big queue restores');
    await delay(20);
    assertTrack(b, 'big', 1);
    assert.equal(b.engine.ap.list.audios.length, playlist.length);
    assert.equal(b.engine.audio().currentTime, 42);
    assert.ok(b.requests.some(url => url.includes('/data/music-playlist.json')));
    assert.equal(b.sourceChanges.includes('https://expired.example.test/old.mp3'), false);
    b.hide();
    await b.finish();
    assertTrack(b, 'big', 2);
  });

  await test('restoring paused big state leaves selected track paused with full queue', {
    grid: false,
    path: '/',
    saved: { owner: 'big', index: 3, src: expectedUrl(3), name: playlist[3].name,
      artist: playlist[3].artist, cover: playlist[3].cover, time: 24, playing: false }
  }, async b => {
    await until(() => b.engine.getState().owner === 'big', 'paused big queue restores');
    assertTrack(b, 'big', 3);
    assert.equal(b.engine.getState().playing, false);
    assert.equal(b.engine.audio().currentTime, 24);
    assert.equal(b.plays.length, 0);
    assert.equal(b.engine.ap.list.audios.length, playlist.length);
  });

  await test('clicking the same track pauses and resumes without resetting progress', {}, async b => {
    await b.clickTrack(1);
    b.engine.audio().currentTime = 37;
    const previousSources = b.sourceChanges.length;
    await b.clickTrack(1);
    assert.equal(b.engine.getState().playing, false);
    await b.clickTrack(1);
    assert.equal(b.engine.getState().playing, true);
    assert.equal(b.engine.audio().currentTime, 37);
    assert.equal(b.sourceChanges.length, previousSources);
  });

  await test('single-track loop and non-looping list retain native APlayer behavior', {}, async b => {
    await b.clickTrack(2);
    b.engine.ap.options.loop = 'one';
    b.hide();
    await b.finish();
    assertTrack(b, 'big', 2);
    assert.equal(b.engine.getState().playing, true);
    b.engine.ap.options.loop = 'none';
    b.engine.select(playlist.length - 1, true);
    await delay(20);
    await b.finish();
    assertTrack(b, 'big', 0);
    assert.equal(b.engine.getState().playing, false);
  });

  await test('native mini controls get a fresh retry budget after error stop', {}, async b => {
    b.setAutoPlaying(false);
    await b.clickTrack(0);
    await b.fail();
    await b.fail();
    await b.fail();
    assert.equal(b.engine.getState().playing, false);
    // The compact APlayer shows the active big queue and uses its own controls.
    b.engine.ap.list.switch(3);
    b.engine.ap.play();
    await delay(20);
    await b.fail();
    assertTrack(b, 'big', 4);
    assert.equal(b.engine.getState().playing, true);
  });

  await test('late saved-playlist response cannot replace a new native mini selection', {
    grid: false, path: '/', deferPlaylistResponse: true,
    saved: { owner: 'big', index: 1, time: 42, playing: true }
  }, async b => {
    assert.equal(b.readyCount(), 0);
    b.engine.ap.list.switch(4);
    b.engine.ap.play();
    await delay(20);
    b.releasePlaylist();
    await until(() => b.readyCount() === 1, 'late restore completes');
    assertTrack(b, 'mini', 4);
    assert.equal(b.engine.getState().playing, true);
    assert.equal(b.engine.audio().currentTime, 0);
  });

  await test('explicit pause while restoring a saved playlist prevents delayed autoplay', {
    grid: false, path: '/', deferPlaylistResponse: true,
    saved: { owner: 'big', index: 1, time: 42, playing: true }
  }, async b => {
    b.engine.pause();
    b.releasePlaylist();
    await until(() => b.readyCount() === 1, 'cancelled restore completes');
    assertTrack(b, 'mini', 0);
    assert.equal(b.engine.getState().playing, false);
    assert.equal(b.plays.length, 0);
  });

  await test('same audio remains attached after PJAX and autoplay follows explicit play intent', {}, async b => {
    const audio = b.engine.audio();
    assert.equal(audio.isConnected, true);
    assert.equal(audio.autoplay, false);
    await b.clickTrack(0);
    assert.equal(audio.autoplay, true);
    await b.navigateAway();
    assert.equal(b.engine.audio(), audio);
    assert.equal(audio.isConnected, true);
    b.engine.pause();
    assert.equal(audio.autoplay, false);
  });

  await test('pending hidden play receives one readiness retry per track without skipping songs', {
    hiddenPlayNeedsReady: true
  }, async b => {
    await b.clickTrack(0);
    b.hide();
    let switches = 0;
    b.engine.ap.on('listswitch', () => switches++);
    for (const index of [1, 2, 3]) {
      const previous = b.plays.length;
      const previousSources = b.sourceChanges.length;
      await b.finish();
      assertTrack(b, 'big', index);
      assert.equal(b.engine.getState().playing, true);
      assert.equal(switches, index);
      assert.deepEqual(b.sourceChanges.slice(previousSources), [expectedSource(index)]);
      assert.deepEqual(b.plays.slice(previous).map(call => [call.src, call.readyState]),
        [[expectedSource(index), 0], [expectedSource(index), 4]]);
      assert.ok(b.plays.slice(previous).every(call => call.hidden && call.autoplay));
      b.mediaEvent('canplay');
      b.mediaEvent('canplaythrough');
      assert.equal(b.plays.length, previous + 2);
    }
  });

  await test('repeated readiness events cannot exceed one retry when second play also stays pending', {
    hiddenPlayNeedsReady: true, readyPlayStaysPending: true
  }, async b => {
    await b.clickTrack(0);
    b.hide();
    const before = b.plays.length;
    await b.finish();
    assertTrack(b, 'big', 1);
    assert.equal(b.engine.getState().playing, false);
    for (let i = 0; i < 3; i++) {
      b.mediaEvent('canplay');
      b.mediaEvent('canplaythrough');
    }
    await delay(20);
    assert.equal(b.plays.length, before + 2);
    assertTrack(b, 'big', 1);
  });

  await test('explicit pause cancels pending readiness retry before loading completes', {
    hiddenPlayNeedsReady: true
  }, async b => {
    await b.clickTrack(0);
    b.hide();
    b.holdReady();
    await b.finish();
    assert.equal(b.engine.audio().paused, true);
    const before = b.plays.length;
    b.engine.pause();
    assert.equal(b.engine.audio().autoplay, false);
    b.releaseReady();
    b.mediaEvent('canplaythrough');
    await delay(20);
    assert.equal(b.plays.length, before);
    assertTrack(b, 'big', 1);
    assert.equal(b.engine.getState().playing, false);
  });

  await test('late canplay and playing events from a replaced source do not restart a paused selection', {
    hiddenPlayNeedsReady: true
  }, async b => {
    await b.clickTrack(0);
    b.hide();
    b.holdReady();
    await b.finish();
    b.engine.select(3, false);
    const before = b.plays.length;
    b.mediaEvent('playing');
    b.mediaEvent('canplay');
    b.releaseReady();
    await delay(20);
    b.mediaEvent('canplaythrough');
    assertTrack(b, 'big', 3);
    assert.equal(b.engine.audio().autoplay, false);
    assert.equal(b.engine.getState().playing, false);
    assert.equal(b.plays.length, before);
  });

  await test('readiness does not retry a current source with a native media error', {
    hiddenPlayNeedsReady: true
  }, async b => {
    await b.clickTrack(0);
    b.hide();
    b.holdReady();
    await b.finish();
    const before = b.plays.length;
    b.setMediaError({ code: 4 });
    b.releaseReady();
    b.mediaEvent('canplaythrough');
    await delay(20);
    assert.equal(b.plays.length, before);
    assertTrack(b, 'big', 1);
    assert.equal(b.engine.getState().playing, false);
  });

  await test('rejected readiness retry stops current song without skipping or later retrying', {
    hiddenPlayNeedsReady: true, rejectReadyPlay: true
  }, async b => {
    await b.clickTrack(0);
    b.hide();
    const before = b.plays.length;
    await b.finish();
    assertTrack(b, 'big', 1);
    assert.equal(b.engine.getState().playing, false);
    assert.equal(b.engine.audio().autoplay, false);
    b.mediaEvent('canplay');
    b.mediaEvent('canplaythrough');
    assert.equal(b.plays.length, before + 2);
  });

  await test('late rejected readiness promise from an old source cannot stop a newer selection', {
    hiddenPlayNeedsReady: true, deferReadyPlay: true
  }, async b => {
    await b.clickTrack(0);
    b.hide();
    await b.finish();
    assertTrack(b, 'big', 1);
    assert.equal(b.engine.getState().playing, false);
    b.hide(false);
    b.engine.select(2, true);
    await delay(20);
    assertTrack(b, 'big', 2);
    assert.equal(b.engine.getState().playing, true);
    b.rejectDeferredReadyPlay(0);
    await delay(20);
    assertTrack(b, 'big', 2);
    assert.equal(b.engine.getState().playing, true);
    assert.equal(b.engine.audio().autoplay, true);
  });

  // ===== 连续流接线（假模块，媒体元素仍为仿真实现） =====
  await test('continuous stream starts on first mini play without rewriting src', { continuous: true }, async b => {
    assert.equal(b.sourceChanges.length, 1);            // APlayer 构造时写入过第一首
    b.engine.ap.play();                                 // 相当于按下迷你播放器的播放键
    await delay(20);
    assert.deepEqual(b.stream.calls.map(call => call.name), ['start']);
    assert.equal(b.stream.calls[0].index, 0);
    const firstOptions = b.stream.calls[0].options;
    assert.equal(firstOptions.count, b.engine.ap.list.audios.length);
    assert.equal(firstOptions.offset, 0);
    assert.equal(firstOptions.autoplay, true);
    assert.equal(b.sourceChanges.length, 1, 'stream session must not rewrite src');
    assert.equal(b.engine.getState().playing, true);
  });

  await test('mini track switch inside a session only jumps without src or play', { continuous: true }, async b => {
    b.engine.ap.play();
    await delay(20);
    const playsBefore = b.plays.length;
    b.engine.ap.list.switch(3);
    await delay(20);
    const jump = b.stream.calls.find(call => call.name === 'jump');
    assert.equal(jump.index, 3);
    assert.equal(jump.offset, 0);
    assert.equal(jump.autoplay, true);
    assert.equal(b.sourceChanges.length, 1);
    assert.equal(b.plays.length, playsBefore, 'stream switch must not request a new play');
    assertTrack(b, 'mini', 3);
  });

  await test('stream advance syncs mini list state without touching src', { continuous: true }, async b => {
    b.engine.ap.play();
    await delay(20);
    const playsBefore = b.plays.length;
    const eventsBefore = b.stateEvents.length;
    b.stream.hooks.onAdvance(4);
    await delay(20);
    assert.equal(b.stream.calls.filter(call => call.name === 'jump').length, 0, 'UI sync must not seek');
    assertTrack(b, 'mini', 4);
    assert.ok(b.stateEvents.length > eventsBefore, 'advance publishes the new state');
    assert.equal(b.sourceChanges.length, 1);
    assert.equal(b.plays.length, playsBefore);
  });

  await test('stream failure budget pauses and falls back to a classic src', { continuous: true }, async b => {
    b.engine.ap.play();
    await delay(20);
    assert.equal(b.stream.hooks.onUnavailable(1, 'http-404'), true);
    assert.equal(b.stream.hooks.onUnavailable(2, 'http-404'), true);
    const sourcesBefore = b.sourceChanges.length;
    assert.equal(b.stream.hooks.onUnavailable(3, 'http-404'), false);
    await delay(20);
    assert.ok(b.stream.calls.some(call => call.name === 'stop'));
    assert.equal(b.sourceChanges.length, sourcesBefore + 1, 'classic path rebinds the current track');
    assert.equal(b.engine.audio().paused, true);
    assert.equal(b.engine.getState().playing, false);
    b.engine.ap.play();
    await delay(20);
    assert.equal(b.stream.calls.filter(call => call.name === 'start').length, 2, 'a later play may retry the stream');
  });

  await test('fatal stream error permanently falls back to the classic path', { continuous: true }, async b => {
    b.engine.ap.play();
    await delay(20);
    const sourcesBefore = b.sourceChanges.length;
    const playsBefore = b.plays.length;
    b.stream.hooks.onFatal('append-failed', true);
    await delay(20);
    assert.ok(b.stream.calls.some(call => call.name === 'stop'));
    assert.equal(b.sourceChanges.length, sourcesBefore + 1);
    assert.equal(b.plays.length, playsBefore + 1, 'classic fallback requests native play only once');
    assert.equal(b.engine.getState().playing, true, 'playback continues through the classic path');
    b.engine.ap.play();
    await delay(20);
    assert.equal(b.stream.calls.filter(call => call.name === 'start').length, 1, 'no new session after fatal');
  });

  await test('failed stream start falls back to the classic path', {
    continuous: true, continuousStartFails: true
  }, async b => {
    b.engine.ap.play();
    await delay(20);
    assert.equal(b.stream.calls.filter(call => call.name === 'start').length, 1);
    assert.equal(b.engine.getState().playing, true);
    b.engine.ap.play();
    await delay(20);
    assert.equal(b.stream.calls.filter(call => call.name === 'start').length, 1, 'broken module is dropped');
  });

  await test('switching from mini to the big queue opens a new stream session without classic src', { continuous: true }, async b => {
    b.engine.ap.play();                                 // 迷你歌单先建立连续流会话
    await delay(20);
    const sourcesBefore = b.sourceChanges.length;
    await b.clickTrack(1);
    const starts = b.stream.calls.filter(call => call.name === 'start');
    assert.equal(starts.length, 2, '离开迷你歌单后再为大歌单开一个新会话');
    assert.ok(b.stream.calls.some(call => call.name === 'stop'));
    assert.equal(starts[1].index, 1);
    assert.equal(starts[1].options.count, b.engine.ap.list.audios.length);
    assert.equal(starts[1].options.autoplay, true);
    // APlayer 的 List.clear() 会自己把 audio.src 清空（''），这是它的内部行为；
    // 这里只要求引擎没有写回经典曲目地址。
    const classicSources = b.sourceChanges.slice(sourcesBefore)
      .filter(src => src && src.indexOf('blob:') !== 0);
    assert.deepEqual(classicSources, [], '大歌单会话不得写经典曲目 src');
    assertTrack(b, 'big', 1);
    assert.equal(b.engine.getState().playing, true);
  });

  await test('stream urls follow the active queue: local CDN direct, network tracks via Meting', { continuous: true }, async b => {
    await b.engine.select(3, true);                     // 大歌单非本地曲目
    await delay(20);
    assert.equal(await b.stream.hooks.getUrl(4),
      'https://api.injahow.cn/meting/?server=netease&type=url&id=' + playlist[4].id);
    assert.equal(await b.stream.hooks.getUrl(0), expectedUrl(0), '白名单曲目仍直接走 CDN');
    assert.equal(b.stream.calls.filter(call => call.name === 'start').length, 1);
  });

  await test('single-repeat and random modes fall back to the classic path', { continuous: true }, async b => {
    await b.engine.select(2, true);                     // 先在大歌单建立连续流会话
    await delay(20);
    assert.equal(b.stream.calls.filter(call => call.name === 'start').length, 1);
    b.engine.ap.options.loop = 'one';
    const stopsBefore = b.stream.calls.filter(call => call.name === 'stop').length;
    const sourcesBefore = b.sourceChanges.length;
    await b.clickTrack(1);
    assert.equal(b.stream.calls.filter(call => call.name === 'start').length, 1, '单曲循环不再建立会话');
    assert.equal(b.stream.calls.filter(call => call.name === 'stop').length, stopsBefore + 1, '已有会话被结束');
    assert.equal(b.sourceChanges.length, sourcesBefore + 1, '退回经典换源');
    assertTrack(b, 'big', 1);
    assert.equal(b.engine.getState().playing, true);
    b.engine.ap.options.loop = 'all';
    b.engine.ap.options.order = 'random';
    await b.clickTrack(3);
    assert.equal(b.stream.calls.filter(call => call.name === 'start').length, 1, '随机播放同样退回经典路径');
  });

  await test('restored progress starts the stream at the saved offset', {
    continuous: true,
    saved: { owner: 'mini', index: 2, time: 42, playing: true, src: 'https://audio.example.test/stale.mp3' }
  }, async b => {
    const starts = b.stream.calls.filter(call => call.name === 'start');
    assert.equal(starts.length, 1);
    assert.equal(starts[0].index, 2);
    const restoreOptions = starts[0].options;
    assert.equal(restoreOptions.count, b.engine.ap.list.audios.length);
    assert.equal(restoreOptions.offset, 42);
    assert.equal(restoreOptions.autoplay, true);
    assertTrack(b, 'mini', 2);
    assert.equal(b.sourceChanges.length, 1, 'restore must not fall back to a classic src');
  });

  await test('page hidden deep-prefetches the active stream session', { continuous: true }, async b => {
    b.engine.ap.play();
    await delay(20);
    const bursts = () => b.stream.calls.filter(call => call.name === 'prefetchBurst').length;
    assert.equal(bursts(), 0, '可见时不需要强制预取');
    b.hide();
    assert.equal(bursts(), 1);
    b.hide(false);
    b.hide();
    assert.equal(bursts(), 2, '每次转入后台都要补齐后台播放余量');
    assert.equal(b.sourceChanges.length, 1, '预取不得改写真在播放的流');
    assert.equal(b.engine.getState().playing, true);
  });

  await test('page hidden without an active stream session does not prefetch', { continuous: true }, async b => {
    b.hide();
    assert.equal(b.stream.calls.length, 0);
    assert.equal(b.engine.getState().playing, false);
  });

  await test('earphone next key advances once and a duplicate callback is ignored', { continuous: true }, async b => {
    b.engine.ap.play();
    await delay(20);
    const jumps = () => b.stream.calls.filter(call => call.name === 'jump').length;
    const jumpsBefore = jumps();
    b.mediaKey('MediaTrackNext', 176);
    await delay(20);
    assertTrack(b, 'mini', 1);
    assert.equal(jumps(), jumpsBefore + 1);
    b.actions.nexttrack();                       // 同一次按键再从 Media Session 到达
    await delay(20);
    assertTrack(b, 'mini', 1);
  });

  await test('earphone previous key goes back once and its duplicate callback is ignored', { continuous: true }, async b => {
    b.engine.ap.play();
    await delay(20);
    b.actions.nexttrack();
    await delay(200);                            // 越过去重窗口，模拟另一次按键
    b.mediaKey('MediaTrackPrevious', 177);
    await delay(20);
    assertTrack(b, 'mini', 0);
    b.actions.previoustrack();                   // 同方向的重复回调必须被丢弃
    await delay(20);
    assertTrack(b, 'mini', 0);
    assert.equal(b.engine.getState().playing, true);
  });

  await test('two deliberate next actions from the same media source are both handled', { continuous: true }, async b => {
    b.engine.play();
    b.hide();
    b.actions.nexttrack();
    b.actions.nexttrack();
    assertTrack(b, 'mini', 2);
    assert.equal(b.stream.calls.filter(call => call.name === 'jump').length, 2);
  });

  await test('media key aliases and code-only events work, held-key repeats do not skip', { continuous: true }, async b => {
    b.engine.play();
    b.mediaKey('MediaNextTrack', 0);
    assertTrack(b, 'mini', 1);
    const repeat = new b.window.KeyboardEvent('keydown', { key: 'MediaTrackNext', repeat: true, cancelable: true });
    b.document.dispatchEvent(repeat);
    assertTrack(b, 'mini', 1);
    b.document.dispatchEvent(new b.window.KeyboardEvent('keydown', { code: 'MediaTrackPrevious', cancelable: true }));
    assertTrack(b, 'mini', 0);
  });

  await test('hidden hardware toggle plays pauses and resumes without Media Session', { mediaSession: false }, async b => {
    b.hide();
    const before = b.plays.length;
    const first = b.mediaKey('MediaPlayPause', 0);
    assert.equal(first.defaultPrevented, true);
    assert.equal(b.engine.getState().playing, true);
    b.mediaKey('MediaPlayPause', 0);
    assert.equal(b.engine.getState().playing, false);
    b.mediaKey('MediaPlayPause', 0);
    assert.equal(b.engine.getState().playing, true);
    assert.equal(b.plays.length, before + 2, 'two deliberate toggles from one source are not deduplicated');
    assertTrack(b, 'mini', 0);
  });

  await test('explicit hardware play pause stop and legacy codes respect the current track', { mediaSession: false }, async b => {
    await b.clickTrack(2);
    b.hide();
    b.engine.seekTo(37);
    b.mediaKey('MediaPause', 0);
    assert.equal(b.engine.getState().playing, false);
    b.mediaKey('MediaPlay', 0);
    assert.equal(b.engine.getState().playing, true);
    b.mediaKey('MediaStop', 0);
    assert.equal(b.engine.getState().playing, false);
    b.mediaKey('', 179);
    assert.equal(b.engine.getState().playing, true);
    b.mediaKey('', 178);
    assert.equal(b.engine.getState().playing, false);
    b.document.dispatchEvent(new b.window.KeyboardEvent('keydown', { code: 'MediaPlay', cancelable: true }));
    assert.equal(b.engine.getState().playing, true);
    const before = b.plays.length;
    for (const key of ['MediaPlayPause', 'MediaPause', 'MediaStop']) {
      const held = new b.window.KeyboardEvent('keydown', { key, repeat: true, cancelable: true });
      b.document.dispatchEvent(held);
      assert.equal(held.defaultPrevented, true);
    }
    assert.equal(b.engine.getState().playing, true, 'held-key repeats do not change playback intent');
    assert.equal(b.plays.length, before);
    assert.equal(b.engine.getState().time, 37);
    assertTrack(b, 'big', 2);
  });

  await test('Media Session first then hardware toggle cannot reverse the same play or pause', { diagnostics: true }, async b => {
    await b.clickTrack(0);
    b.hide();
    const before = b.plays.length;
    b.actions.pause();
    b.mediaKey('MediaPlayPause', 179);
    assert.equal(b.engine.getState().playing, false);
    assert.equal(b.plays.length, before, 'duplicate toggle must not restart a paused track');
    b.actions.play();
    b.mediaKey('MediaPlayPause', 179);
    assert.equal(b.engine.getState().playing, true);
    assert.equal(b.plays.length, before + 1);
    const commands = b.diagnosticEvents.filter(entry => entry.event === 'media-playback-key');
    assert.equal(commands.length, 4);
    assert.deepEqual(commands.map(entry => entry.details.duplicate), [false, true, false, true]);
  });

  await test('hardware toggle first then Media Session executes each intentional toggle once', {}, async b => {
    await b.clickTrack(0);
    b.hide();
    const before = b.plays.length;
    b.mediaKey('MediaPlayPause', 179);
    b.actions.pause();
    assert.equal(b.engine.getState().playing, false);
    b.mediaKey('MediaPlayPause', 179);
    b.actions.play();
    assert.equal(b.engine.getState().playing, true);
    assert.equal(b.plays.length, before + 1);
  });

  await test('hardware toggle cancels a pending hidden play and readiness cannot restart it', {
    hiddenPlayNeedsReady: true, mediaSession: false
  }, async b => {
    await b.clickTrack(0);
    b.hide();
    b.holdReady();
    await b.finish();
    assert.equal(b.engine.audio().paused, true);
    assert.equal(b.engine.audio().autoplay, true);
    const before = b.plays.length;
    b.mediaKey('MediaPlay', 0);
    assert.equal(b.plays.length, before, 'explicit play reuses the pending playback intent');
    b.mediaKey('MediaPlayPause', 179);
    assert.equal(b.engine.audio().autoplay, false, 'toggle cancels pending intent instead of issuing play again');
    b.releaseReady();
    b.mediaEvent('canplaythrough');
    await delay(20);
    assert.equal(b.plays.length, before);
    assert.equal(b.engine.getState().playing, false);
    assertTrack(b, 'big', 1);
  });

  await test('system stop cancels pending playback and its duplicate hardware stop stays paused', {
    hiddenPlayNeedsReady: true
  }, async b => {
    await b.clickTrack(0);
    b.hide();
    b.holdReady();
    await b.finish();
    const before = b.plays.length;
    b.actions.stop();
    b.mediaKey('MediaStop', 178);
    b.releaseReady();
    b.mediaEvent('canplaythrough');
    await delay(20);
    assert.equal(b.engine.audio().autoplay, false);
    assert.equal(b.engine.getState().playing, false);
    assert.equal(b.plays.length, before);
  });

  await test('explicit opposite commands from different sources remain intentional', {}, async b => {
    await b.clickTrack(0);
    b.hide();
    b.actions.pause();
    b.mediaKey('MediaPlay', 0);
    assert.equal(b.engine.getState().playing, true);
    b.actions.pause();
    assert.equal(b.engine.getState().playing, false);
  });

  await test('metadata rejection cannot prevent active media state or headphone controls', { metadataFails: true }, async b => {
    await b.clickTrack(0);
    assert.equal(b.window.navigator.mediaSession.playbackState, 'playing');
    b.actions.nexttrack();
    await delay(20);
    assertTrack(b, 'big', 1);
    b.actions.pause();
    assert.equal(b.window.navigator.mediaSession.playbackState, 'paused');
  });

  await test('playing reclaims media actions after another media session replaces them', {}, async b => {
    await b.clickTrack(0);
    b.actions.nexttrack = () => { throw new Error('stale handler'); };
    b.mediaEvent('playing');
    b.actions.nexttrack();
    assertTrack(b, 'big', 1);
  });

  console.log('RESULT: PASS_' + passed + '_F' + failed);
  process.exitCode = failed ? 1 : 0;
})().catch(error => { console.error(error); process.exitCode = 1; });
