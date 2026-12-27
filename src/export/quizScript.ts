/**
 * Script embarqué dans le quiz exporté. Comme `viewerScript.ts`, il vit hors
 * de l'application : ni import, ni réseau, ni calcul de mise en page. Les
 * règles sont celles de `core/quiz.ts`, réécrites pour une page seule.
 */
export const QUIZ_SCRIPT = String.raw`
(function () {
  var data = window.__KRONO_QUIZ__;
  var stage = document.getElementById('frise'), svg = stage.querySelector('svg');
  var tray = document.getElementById('tray'), message = document.getElementById('message');
  var answers = document.getElementById('answers').content;
  var blank = {}, placed = {}, missed = {}, armed = null, drag = null, skipClick = false;
  function find(id) { return data.items.filter(function (item) { return item.id === id; })[0]; }
  function node(root, id) { return root.querySelector('[data-item-id="' + CSS.escape(id) + '"]'); }
  function say(text, label) { message.textContent = text.split('{label}').join(label || ''); }
  data.items.forEach(function (item) { blank[item.id] = node(svg, item.id); });

  var target = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  target.setAttribute('class', 'target'); target.setAttribute('rx', '7'); target.style.display = 'none';
  svg.appendChild(target);

  data.items.forEach(function (item) {
    var button = document.createElement('button');
    button.type = 'button'; button.className = 'label'; button.textContent = item.label; button.dataset.id = item.id;
    tray.appendChild(button);
  });
  function button(id) { return tray.querySelector('[data-id="' + CSS.escape(id) + '"]'); }

  function refresh() {
    var count = 0, first = 0;
    data.items.forEach(function (item) {
      if (placed[item.id]) { count++; if (!missed[item.id]) first++; }
      button(item.id).hidden = !!placed[item.id];
      button(item.id).style.display = placed[item.id] ? 'none' : '';
      button(item.id).setAttribute('aria-pressed', String(armed === item.id));
    });
    stage.classList.toggle('armed', armed !== null);
    document.getElementById('answer').disabled = armed === null;
    document.getElementById('progress').textContent = data.strings.progress.replace('{placed}', count).replace('{total}', data.items.length);
    if (count > 0 && count === data.items.length) say(data.strings.score.replace('{first}', first).replace('{total}', count));
  }
  function clearWrong() { [].forEach.call(tray.querySelectorAll('.wrong'), function (each) { each.classList.remove('wrong'); }); }
  function fill(id) {
    placed[id] = true;
    var answer = node(answers, id), empty = node(svg, id);
    if (answer && empty) empty.replaceWith(answer.cloneNode(true));
  }
  function place(labelId, slotId) {
    var label = find(labelId), slot = find(slotId), right = label.label === slot.label;
    clearWrong();
    if (right) { fill(slotId); armed = null; } else { missed[labelId] = true; button(labelId).classList.add('wrong'); }
    say(right ? data.strings.correct : data.strings.wrong, label.label);
    refresh();
    return right;
  }
  function arm(id) {
    clearWrong(); armed = armed === id ? null : id;
    if (armed === null) say(data.strings.hint); else say(data.strings.armed, find(id).label);
    refresh();
  }
  function slotAt(clientX, clientY) {
    var view = stage.getBoundingClientRect(), box = svg.getBoundingClientRect();
    if (clientX < view.left || clientX > view.right || clientY < view.top || clientY > view.bottom) return null;
    var x = clientX - box.left, y = clientY - box.top, best = null, nearest = 16;
    data.items.forEach(function (item) {
      if (placed[item.id]) return;
      var distance = Math.hypot(Math.max(item.x - x, 0, x - item.x - item.width), Math.max(item.y - y, 0, y - item.y - item.height));
      if (distance < nearest) { nearest = distance; best = item.id; }
    });
    return best;
  }
  function aim(id) {
    var slot = id === null ? null : find(id);
    target.style.display = slot ? '' : 'none';
    if (!slot) return;
    target.setAttribute('x', slot.x - 3); target.setAttribute('y', slot.y - 3);
    target.setAttribute('width', slot.width + 6); target.setAttribute('height', slot.height + 6);
  }

  tray.addEventListener('pointerdown', function (event) {
    var label = event.target.closest('.label');
    if (!label || event.button !== 0 || drag) return;
    skipClick = false;
    drag = { id: label.dataset.id, label: label, x: event.clientX, y: event.clientY, pointer: event.pointerId, moved: false, scroll: tray.scrollTop };
    label.setPointerCapture(event.pointerId);
  });
  tray.addEventListener('pointermove', function (event) {
    if (!drag || drag.pointer !== event.pointerId) return;
    var dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) {
      // Un bac qui défile rognerait l'étiquette : elle le quitte le temps du geste.
      drag.moved = true; tray.style.height = tray.offsetHeight + 'px'; tray.classList.add('dragging'); drag.label.classList.add('lifted');
    }
    drag.label.style.transform = 'translate(' + dx + 'px,' + (dy - drag.scroll) + 'px)';
    aim(slotAt(event.clientX, event.clientY));
  });
  function drop(event, cancelled) {
    if (!drag || drag.pointer !== event.pointerId) return;
    var active = drag; drag = null;
    aim(null);
    if (!active.moved) return;
    skipClick = true; setTimeout(function () { skipClick = false; }, 0);
    active.label.classList.remove('lifted'); active.label.style.transform = '';
    tray.classList.remove('dragging'); tray.style.height = ''; tray.scrollTop = active.scroll;
    var slot = cancelled ? null : slotAt(event.clientX, event.clientY);
    if (slot !== null) place(active.id, slot);
  }
  tray.addEventListener('pointerup', function (event) { drop(event, false); });
  tray.addEventListener('pointercancel', function (event) { drop(event, true); });
  tray.addEventListener('click', function (event) {
    var label = event.target.closest('.label');
    if (skipClick) { skipClick = false; return; }
    if (label) arm(label.dataset.id);
  });
  stage.addEventListener('click', function (event) {
    var slot = armed === null ? null : slotAt(event.clientX, event.clientY);
    if (slot !== null) place(armed, slot);
  });
  stage.addEventListener('keydown', function (event) {
    var group = event.target.closest('[data-item-id]');
    if (armed === null || !group || (event.key !== 'Enter' && event.key !== ' ')) return;
    var id = group.getAttribute('data-item-id');
    if (!find(id) || placed[id]) return;
    event.preventDefault(); place(armed, id);
  });
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && armed !== null) arm(armed); });
  document.getElementById('answer').addEventListener('click', function () {
    if (armed === null) return;
    var id = armed; missed[id] = true; armed = null; clearWrong(); fill(id); say(data.strings.revealed, find(id).label); refresh();
  });
  document.getElementById('restart').addEventListener('click', function () {
    data.items.forEach(function (item) { var current = node(svg, item.id); if (placed[item.id] && current) current.replaceWith(blank[item.id]); });
    placed = {}; missed = {}; armed = null; clearWrong(); say(data.strings.hint); refresh();
  });
  say(data.strings.hint); refresh();
})();
`;
