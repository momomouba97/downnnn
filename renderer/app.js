const I18N = {
  ar: {
    title: 'Suno Downloader Pro',
    subtitle: 'تحميل أغاني Suno العمومية: MP3 320 • M4A • WAV 24-bit + الغلاف والفيديو والكلمات',
    linksLabel: 'روابط الأغاني (رابط في كل سطر)',
    paste: 'لصق من الحافظة',
    clear: 'مسح',
    supports: 'suno.com/s/… أو suno.com/song/… أو ID مباشر',
    fetch: 'جلب الأغاني',
    fetching: 'جاري الجلب…',
    formats: 'الصيغ',
    fMp3: 'MP3 بجودة 320 kbps',
    fM4a: 'M4A (AAC 256 kbps)',
    fWav: 'WAV 24-bit (محوَّل من الصوت الأصلي)',
    extras: 'إضافات',
    oCover: 'تحميل صورة الغلاف',
    oVideo: 'تحميل الفيديو (إن وُجد)',
    oLyrics: 'حفظ الكلمات (.txt)',
    oJson: 'حفظ المعلومات (.json)',
    oEmbed: 'تضمين الوسوم والغلاف والكلمات في الملف',
    folder: 'مجلد الحفظ',
    choose: 'اختيار…',
    openFolder: 'فتح المجلد',
    songs: 'الأغاني',
    selAll: 'تحديد الكل',
    selNone: 'إلغاء التحديد',
    removeDone: 'إزالة المكتملة',
    empty: 'ألصق روابط Suno ثم اضغط «جلب الأغاني».',
    download: 'تحميل المحدد',
    cancel: 'إلغاء',
    tos: 'استعمل التطبيق فقط مع الأغاني العمومية واحترم شروط خدمة Suno وحقوق أصحاب الأغاني.',
    ffOk: 'ffmpeg جاهز',
    ffBad: 'ffmpeg غير متوفر',
    waiting: 'في الانتظار',
    done: 'تم ✓',
    cancelled: 'أُلغي',
    show: 'إظهار',
    open: 'فتح Suno',
    remove: 'حذف',
    st_audio: 'تحميل الصوت',
    st_cover: 'تحميل الغلاف',
    st_mp3: 'تحويل MP3',
    st_m4a: 'تحويل M4A',
    st_wav: 'تحويل WAV',
    st_video: 'تحميل الفيديو',
    st_lyrics: 'حفظ الكلمات',
    st_json: 'حفظ المعلومات',
    errBAD_LINK: 'رابط غير صالح',
    errNOT_RESOLVED: 'تعذّر قراءة الرابط القصير',
    errNOT_FOUND: 'الأغنية غير موجودة أو غير عمومية',
    errTIMEOUT: 'انتهت مهلة الاتصال',
    errFFMPEG_MISSING: 'ffmpeg غير موجود',
    errGeneric: 'خطأ',
    noFormat: 'اختر صيغة واحدة على الأقل.',
    noneSel: 'حدّد أغنية واحدة على الأقل.',
    countTxt: (n, s) => `${n} أغنية • ${s} محددة`,
    overall: (d, t) => `${d} / ${t} مكتملة`,
    summaryDone: (ok, bad) => `انتهى: ${ok} ناجحة${bad ? ' • ' + bad + ' فاشلة' : ''}`,
  },
  en: {
    title: 'Suno Downloader Pro',
    subtitle: 'Download public Suno songs: MP3 320 • M4A • WAV 24-bit + cover, video & lyrics',
    linksLabel: 'Song links (one per line)',
    paste: 'Paste from clipboard',
    clear: 'Clear',
    supports: 'suno.com/s/… or suno.com/song/… or a song ID',
    fetch: 'Fetch songs',
    fetching: 'Fetching…',
    formats: 'Formats',
    fMp3: 'MP3 320 kbps',
    fM4a: 'M4A (AAC 256 kbps)',
    fWav: 'WAV 24-bit (converted from the source audio)',
    extras: 'Extras',
    oCover: 'Download cover art',
    oVideo: 'Download video (if available)',
    oLyrics: 'Save lyrics (.txt)',
    oJson: 'Save song info (.json)',
    oEmbed: 'Embed tags, cover and lyrics in the file',
    folder: 'Save folder',
    choose: 'Choose…',
    openFolder: 'Open folder',
    songs: 'Songs',
    selAll: 'Select all',
    selNone: 'Select none',
    removeDone: 'Remove finished',
    empty: 'Paste Suno links, then press “Fetch songs”.',
    download: 'Download selected',
    cancel: 'Cancel',
    tos: "Use only with public songs and respect Suno's Terms of Service and the creators' rights.",
    ffOk: 'ffmpeg ready',
    ffBad: 'ffmpeg missing',
    waiting: 'Waiting',
    done: 'Done ✓',
    cancelled: 'Cancelled',
    show: 'Show',
    open: 'Open on Suno',
    remove: 'Remove',
    st_audio: 'Downloading audio',
    st_cover: 'Downloading cover',
    st_mp3: 'Encoding MP3',
    st_m4a: 'Encoding M4A',
    st_wav: 'Encoding WAV',
    st_video: 'Downloading video',
    st_lyrics: 'Saving lyrics',
    st_json: 'Saving info',
    errBAD_LINK: 'Invalid link',
    errNOT_RESOLVED: 'Could not read the short link',
    errNOT_FOUND: 'Song not found or not public',
    errTIMEOUT: 'Connection timed out',
    errFFMPEG_MISSING: 'ffmpeg is missing',
    errGeneric: 'Error',
    noFormat: 'Choose at least one format.',
    noneSel: 'Select at least one song.',
    countTxt: (n, s) => `${n} songs • ${s} selected`,
    overall: (d, t) => `${d} / ${t} finished`,
    summaryDone: (ok, bad) => `Finished: ${ok} ok${bad ? ' • ' + bad + ' failed' : ''}`,
  },
};

const $ = (id) => document.getElementById(id);
let settings = null;
let lang = 'ar';
let songs = []; // {id, info, selected, status, pct, stage, error, files}
let busy = false;
let batchIds = new Set();

const t = (k) => (I18N[lang][k] !== undefined ? I18N[lang][k] : k);

function errText(code) {
  const key = 'err' + code;
  if (I18N[lang][key]) return I18N[lang][key];
  return code ? String(code).slice(0, 400) : t('errGeneric');
}

function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  $('langBtn').textContent = lang === 'ar' ? 'EN' : 'عربي';
  if (lang === 'ar') $('links').style.textAlign = 'left';
  render();
}

function readOptions() {
  return {
    folder: settings.folder,
    formats: { mp3: $('f_mp3').checked, m4a: $('f_m4a').checked, wav: $('f_wav').checked },
    cover: $('o_cover').checked,
    video: $('o_video').checked,
    lyrics: $('o_lyrics').checked,
    json: $('o_json').checked,
    embed: $('o_embed').checked,
  };
}

function persist() {
  const o = readOptions();
  settings = Object.assign(settings, o, { lang });
  window.api.saveSettings(settings);
}

function loadOptionsToUi() {
  $('f_mp3').checked = !!settings.formats.mp3;
  $('f_m4a').checked = !!settings.formats.m4a;
  $('f_wav').checked = !!settings.formats.wav;
  $('o_cover').checked = !!settings.cover;
  $('o_video').checked = !!settings.video;
  $('o_lyrics').checked = !!settings.lyrics;
  $('o_json').checked = !!settings.json;
  $('o_embed').checked = !!settings.embed;
  $('folderPath').textContent = settings.folder;
}

function fmtDuration(s) {
  if (!s) return '';
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return ` • ${m}:${String(r).padStart(2, '0')}`;
}

function render() {
  const list = $('list');
  list.innerHTML = '';
  $('empty').hidden = songs.length > 0;
  const sel = songs.filter((s) => s.selected && !s.error).length;
  $('countLbl').textContent = songs.length ? `${t('songs')} — ${t('countTxt')(songs.length, sel)}` : t('songs');

  for (const s of songs) {
    const el = document.createElement('div');
    el.className = 'item' + (s.error && !s.info ? ' error' : '');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!s.selected;
    cb.disabled = !s.info || busy;
    cb.addEventListener('change', () => {
      s.selected = cb.checked;
      render();
    });

    const img = document.createElement('img');
    if (s.info) {
      img.src = s.info.image;
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => {
        img.removeAttribute('src');
      };
    }

    const meta = document.createElement('div');
    meta.className = 'meta';
    const title = document.createElement('div');
    title.className = 'title';
    title.textContent = s.info ? s.info.title : s.raw;
    const artist = document.createElement('div');
    artist.className = 'artist';
    artist.dir = 'auto';
    artist.textContent = s.info ? (s.info.artist || '') + fmtDuration(s.info.duration) : '';
    const status = document.createElement('div');
    status.className = 'status';

    if (s.error && !s.info) {
      status.classList.add('err');
      status.textContent = errText(s.error);
    } else if (s.status === 'working') {
      const bar = document.createElement('div');
      bar.className = 'bar';
      const fill = document.createElement('div');
      fill.className = 'fill';
      fill.style.width = Math.round((s.pct || 0) * 100) + '%';
      bar.appendChild(fill);
      const lbl = document.createElement('span');
      lbl.textContent = t('st_' + s.stage);
      status.append(bar, lbl);
    } else if (s.status === 'done') {
      status.classList.add('ok');
      status.textContent = t('done');
    } else if (s.status === 'error') {
      status.classList.add('err');
      status.textContent = errText(s.error);
    } else if (s.status === 'cancelled') {
      status.textContent = t('cancelled');
    } else {
      status.textContent = t('waiting');
    }
    meta.append(title, artist, status);

    const side = document.createElement('div');
    side.className = 'side';
    if (s.status === 'done' && s.files && s.files.length) {
      const b = document.createElement('button');
      b.className = 'ghost';
      b.textContent = t('show');
      b.onclick = () => window.api.openPath(s.files[0]);
      side.appendChild(b);
    }
    if (s.info) {
      const b = document.createElement('button');
      b.className = 'ghost';
      b.textContent = t('open');
      b.onclick = () => window.api.openExternal(s.info.url);
      side.appendChild(b);
    }
    if (!busy) {
      const b = document.createElement('button');
      b.className = 'ghost';
      b.textContent = '✕';
      b.title = t('remove');
      b.onclick = () => {
        songs = songs.filter((x) => x !== s);
        render();
      };
      side.appendChild(b);
    }
    el.append(cb, img, meta, side);
    list.appendChild(el);
  }
  updateOverall();
}

function updateOverall() {
  const batch = songs.filter((s) => batchIds.has(s.id));
  if (!batch.length) {
    $('overallBar').style.width = '0%';
    $('overallTxt').textContent = '';
    return;
  }
  let sum = 0;
  let finished = 0;
  for (const s of batch) {
    if (s.status === 'done' || s.status === 'error' || s.status === 'cancelled') {
      sum += 1;
      finished++;
    } else sum += s.pct || 0;
  }
  $('overallBar').style.width = Math.round((sum / batch.length) * 100) + '%';
  $('overallTxt').textContent = t('overall')(finished, batch.length);
}

function setBusy(v) {
  busy = v;
  $('downloadBtn').disabled = v;
  $('fetchBtn').disabled = v;
  $('cancelBtn').hidden = !v;
  render();
}

async function doFetch() {
  const text = $('links').value.trim();
  if (!text) return;
  $('fetchBtn').disabled = true;
  $('fetchBtn').textContent = t('fetching');
  try {
    const res = await window.api.fetchSongs(text);
    for (const r of res) {
      if (r.ok) {
        if (songs.some((s) => s.id === r.info.id)) continue;
        songs.push({ id: r.info.id, info: r.info, selected: true, status: 'idle', pct: 0 });
      } else {
        songs.push({ id: 'bad-' + Math.random().toString(36).slice(2), raw: r.raw, error: r.error, selected: false });
      }
    }
    $('links').value = '';
  } catch (e) {
    console.error(e);
  } finally {
    $('fetchBtn').disabled = false;
    $('fetchBtn').textContent = t('fetch');
    render();
  }
}

async function doDownload() {
  const options = readOptions();
  if (!options.formats.mp3 && !options.formats.m4a && !options.formats.wav) {
    alert(t('noFormat'));
    return;
  }
  const chosen = songs.filter((s) => s.selected && s.info);
  if (!chosen.length) {
    alert(t('noneSel'));
    return;
  }
  persist();
  batchIds = new Set(chosen.map((s) => s.id));
  for (const s of chosen) {
    s.status = 'idle';
    s.pct = 0;
    s.error = null;
    s.files = [];
  }
  setBusy(true);
  try {
    await window.api.download({ songs: chosen.map((s) => s.info), options });
  } finally {
    setBusy(false);
    const ok = chosen.filter((s) => s.status === 'done').length;
    const bad = chosen.filter((s) => s.status === 'error').length;
    $('overallTxt').textContent = t('summaryDone')(ok, bad);
  }
}

window.api.onProgress((d) => {
  const s = songs.find((x) => x.id === d.id);
  if (!s) return;
  s.status = d.status;
  s.pct = d.pct || 0;
  if (d.stage) s.stage = d.stage;
  if (d.error) s.error = d.error;
  if (d.files) s.files = d.files;
  render();
});

async function init() {
  const info = await window.api.init();
  settings = info.settings;
  lang = settings.lang || 'ar';
  const fb = $('ffbadge');
  fb.textContent = info.ffmpeg ? 'ffmpeg ✓' : 'ffmpeg ✗';
  fb.classList.toggle('bad', !info.ffmpeg);
  loadOptionsToUi();
  applyLang();

  $('langBtn').onclick = () => {
    lang = lang === 'ar' ? 'en' : 'ar';
    persist();
    applyLang();
  };
  $('pasteBtn').onclick = async () => {
    const txt = await window.api.readClipboard();
    if (txt) $('links').value = ($('links').value ? $('links').value.trimEnd() + '\n' : '') + txt.trim();
  };
  $('clearBtn').onclick = () => ($('links').value = '');
  $('fetchBtn').onclick = doFetch;
  $('downloadBtn').onclick = doDownload;
  $('cancelBtn').onclick = () => window.api.cancel();
  $('chooseBtn').onclick = async () => {
    const p = await window.api.chooseFolder();
    if (p) {
      settings.folder = p;
      $('folderPath').textContent = p;
      persist();
    }
  };
  $('openBtn').onclick = () => window.api.openPath(settings.folder);
  $('selAllBtn').onclick = () => {
    songs.forEach((s) => s.info && (s.selected = true));
    render();
  };
  $('selNoneBtn').onclick = () => {
    songs.forEach((s) => (s.selected = false));
    render();
  };
  $('removeDoneBtn').onclick = () => {
    songs = songs.filter((s) => s.status !== 'done');
    render();
  };
  ['f_mp3', 'f_m4a', 'f_wav', 'o_cover', 'o_video', 'o_lyrics', 'o_json', 'o_embed'].forEach((id) =>
    $(id).addEventListener('change', persist)
  );
}

init();
