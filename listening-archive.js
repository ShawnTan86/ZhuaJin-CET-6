'use strict';

let archiveYear = '';
let archiveFilter = 'all';

function paperLink(item) {
  const transcript = item.transcriptUrl ? '<a href="' + E(item.transcriptUrl) + '" target="_blank" rel="noreferrer">考后听力原文</a>' : '';
  const pdf = item.pdf && !hasMedia(item.pdf) ? '<small>题解 PDF 待安装</small>' : item.pdf ? '<a href="' + E(item.pdf) + '" target="_blank" rel="noreferrer">本地题解 PDF</a>' : '';
  return pdf + transcript;
}

function archiveCard(item) {
  let label = '已找到题面 · 录音待配对';
  if (item.paper) {
    label = '逐句精听 · 整套实测';
    if (item.pending) label += ' · ' + item.pending + ' 句待定位';
  } else if (item.src) {
    label = item.cues?.length ? '录音 · 时间标注文本' : '真题录音';
  }
  const details = [label, item.duration && time(item.duration), item.note].filter(Boolean);
  const buttons = [];
  if (item.paper) buttons.push(B('选用此卷', 'useArchive', item.paper, 'primary'));
  if (item.src) buttons.push(hasMedia(item.src) ? B('播放录音', 'openArchive', item.id) : '<small>录音待安装</small>');
  if (item.pdf || item.transcriptUrl) buttons.push(paperLink(item));
  if (item.url && /^https?:\/\//.test(item.url)) {
    buttons.push('<a href="' + E(item.url) + '" target="_blank" rel="noreferrer">核对来源</a>');
  }
  return '<section class="panel"><div class="split"><div><h3>' + E(item.title) +
    '</h3><small>' + E(details.join(' · ')) + '</small></div><div class="bar">' +
    buttons.join('') + '</div></div></section>';
}

function archiveView() {
  const items = window.LISTENING_ARCHIVE;
  const filtered = items.filter(item => (!archiveYear || item.year === archiveYear) &&
    (archiveFilter === 'all' || item.status === archiveFilter));
  const training = items.filter(item => item.paper).length;
  const local = items.filter(item => item.src && hasMedia(item.src)).length;
  const years = [...new Set(items.map(item => item.year))].sort().reverse();
  const types = [['all', '全部材料'], ['train', '精听与实测'], ['audio', '仅播放录音'], ['source', '题面来源']];
  el.innerHTML = section('历年听力', local + ' 份本地录音 · ' + training + ' 套支持精听与实测') +
    '<div class="controls"><label>年份<select id="archiveYear">' +
    O('', '全部年份', !archiveYear) + years.map(y => O(y, y, y === archiveYear)).join('') +
    '</select></label><label>材料<select id="archiveFilter">' +
    types.map(([v, t]) => O(v, t, v === archiveFilter)).join('') +
    '</select></label></div><div class="list block">' +
    (filtered.map(archiveCard).join('') || '<p class="empty">这个筛选条件下还没有材料。</p>') + '</div>';
}

function archiveTrack(id) {
  const item = window.LISTENING_ARCHIVE.find(row => row.id === id && row.src);
  if (!item) { to('archive'); return; }
  if (!hasMedia(item.src)) {
    el.innerHTML = section(item.title, packHelp) + B('返回历年听力', 'archiveList');
    return;
  }
  const cues = item.cues || [];
  el.innerHTML = section(item.title, item.note || '真题录音') +
    '<section class="panel"><audio id="archiveAudio" controls preload="metadata" src="' + E(item.src) +
    '"></audio><div class="actions"><label>速度 <select id="archiveSpeed">' +
    [.75, .9, 1, 1.25].map(v => O(v, v + '×', v === 1)).join('') + '</select></label>' +
    B('返回历年听力', 'archiveList') + (item.paper ? B('进入训练', 'useArchive', item.paper, 'primary') : '') +
    paperLink(item) + '</div></section>' + (cues.length ? '<section class="panel block"><h2>同步文本</h2><div class="scrollpane">' +
    cues.map((c, i) => B(E(time(c.start) + '　' + c.text), 'archiveCue', i, 'sentence')).join('') +
    '</div></section>' : '');
  if (!cues.length) return;
  const audioElement = $('#archiveAudio');
  const buttons = el.querySelectorAll('[data-do=archiveCue]');
  let currentIndex = -1;
  audioElement.addEventListener('timeupdate', () => {
    const i = cues.findIndex((c, j) => audioElement.currentTime >= c.start &&
      (!cues[j + 1] || audioElement.currentTime < cues[j + 1].start));
    if (i === currentIndex) return;
    if (currentIndex >= 0) {
      buttons[currentIndex].classList.remove('done');
      buttons[currentIndex].removeAttribute('aria-current');
    }
    currentIndex = i;
    if (i >= 0) {
      buttons[i].classList.add('done');
      buttons[i].setAttribute('aria-current', 'true');
    }
  });
}

document.addEventListener('change', event => {
  switch (event.target.id) {
    case 'archiveYear': archiveYear = event.target.value; archiveView(); break;
    case 'archiveFilter': archiveFilter = event.target.value; archiveView(); break;
    case 'archiveSpeed': $('#archiveAudio').playbackRate = Number(event.target.value); break;
  }
});

document.addEventListener('click', event => {
  const button = event.target.closest('[data-do]');
  if (!button) return;
  const value = button.dataset.val;
  switch (button.dataset.do) {
    case 'archiveList': to('archive'); break;
    case 'openArchive': to('archiveTrack/' + value); break;
    case 'useArchive':
      p = paper(value);
      mode = 'study';
      groupChoice = p.groups[0].id;
      to('home');
      break;
    case 'archiveCue': {
      const item = window.LISTENING_ARCHIVE.find(x => x.id === location.hash.split('/')[1]);
      const audioElement = $('#archiveAudio');
      const position = item.cues[Number(value)].start;
      const start = () => {
        audioElement.currentTime = position;
        audioElement.play().catch(() => notice('请点击播放器开始播放'));
      };
      if (audioElement.readyState >= 1) start();
      else audioElement.addEventListener('loadedmetadata', start, {once: true});
      break;
    }
  }
});
