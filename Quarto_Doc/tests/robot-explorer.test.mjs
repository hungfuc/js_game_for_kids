import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function game(mode = 'two-player') {
  const html = readFileSync(new URL(`../../workspace/chapter15-robot-explorer/${mode}.html`, import.meta.url), 'utf8');
  const canvasEvents = {}, windowEvents = {}, documentEvents = {}, clicks = {};
  const timers = [];
  const context2d = { clearRect() {}, fillRect() {}, fillText() {} };
  const canvas = { width: 720, height: 420, getContext: () => context2d, focus() {},
    addEventListener: (name, fn) => { canvasEvents[name] = fn; } };
  const elements = { game: canvas, status: {}, hud: {} };
  for (const id of ['start', 'pause', 'restart']) {
    elements[id] = { addEventListener: (_, fn) => { clicks[id] = fn; } };
  }
  const document = { hidden: false, getElementById: id => elements[id],
    addEventListener: (name, fn) => { documentEvents[name] = fn; } };
  const context = vm.createContext({ document,
    window: { addEventListener: (name, fn) => { windowEvents[name] = fn; } },
    setInterval: fn => timers.push(fn) });
  vm.runInContext(html.match(/<script>([\s\S]*?)<\/script>/)[1], context);
  return {
    read: expression => vm.runInContext(expression, context),
    run: expression => vm.runInContext(expression, context),
    key: (code, repeat = false) => canvasEvents.keydown({ code, repeat, preventDefault() {} }),
    up: code => windowEvents.keyup({ code }),
    steps: count => { for (let i = 0; i < count; i++) timers[0](); },
    click: id => clicks[id](),
    blur: () => windowEvents.blur(),
    hide: () => { document.hidden = true; documentEvents.visibilitychange(); },
    timers, elements
  };
}

test('both versions wait for Start and freeze while paused', () => {
  for (const mode of ['two-player', 'one-player']) {
    const g = game(mode);
    g.key('KeyD'); g.steps(60);
    assert.equal(g.read('robots[0][X]'), 70);
    assert.equal(g.read('phase'), 'ready');
    g.click('start'); g.key('KeyD'); g.steps(10);
    assert.equal(g.read('robots[0][X]'), 95);
    g.click('pause');
    const snapshot = g.read('JSON.stringify({robots,shots})');
    g.key('KeyD'); g.steps(30);
    assert.equal(g.read('JSON.stringify({robots,shots})'), snapshot);
    g.click('start'); g.steps(1);
    assert.equal(g.read('robots[0][X]'), 95); // Held keys were cleared.
  }
});

test('two players move and transform independently at the same time', () => {
  const g = game(); g.click('start');
  g.key('KeyD'); g.key('ArrowLeft'); g.steps(10);
  assert.equal(g.read('robots[0][X]'), 95);
  assert.equal(g.read('robots[1][X]'), 597);
  g.key('KeyG'); g.key('KeyG', true); g.key('KeyL');
  assert.equal(g.read('robots.every(robot => robot[ROVER])'), true);
  g.steps(10);
  assert.equal(g.read('robots[0][X]'), 135);
  assert.equal(g.read('robots[1][X]'), 557);
  g.key('KeyG');
  assert.equal(g.read('robots[0][ROVER]'), false);
  assert.equal(g.read('robots[1][ROVER]'), true);
});

test('bounds contain each player and diagonal input does not increase speed', () => {
  const g = game(); g.click('start');
  g.key('KeyD'); g.key('KeyW'); g.steps(1);
  assert.equal(g.read('robots[0][Y]'), 196);
  g.up('KeyW');
  for (const [key, coordinate, expected] of [['KeyD','X',692], ['KeyS','Y',392], ['KeyA','X',0], ['KeyW','Y',0]]) {
    g.key(key); g.steps(400); g.up(key);
    assert.equal(g.read(`robots[0][${coordinate}]`), expected);
  }
});

test('one shot per robot keeps its direction after turning', () => {
  const g = game(); g.click('start');
  g.key('KeyF'); g.steps(1); g.up('KeyF');
  g.key('KeyW'); g.key('KeyF'); g.steps(2);
  assert.equal(g.read('shots.length'), 1);
  assert.equal(g.read('shots[0][DX]'), 1);
  assert.equal(g.read('shots[0][DY]'), 0);
});

test('both players can shoot and either player can win', () => {
  for (const [fire, loser, message] of [['KeyF',1,'Player 1 wins!'], ['KeyK',0,'Player 2 wins!']]) {
    const g = game(); g.click('start'); g.key(fire); g.steps(300);
    assert.equal(g.read(`robots[${loser}][HP]`), 0);
    assert.equal(g.read('phase'), 'ended');
    assert.equal(g.read('result'), message);
    const snapshot = g.read('JSON.stringify({robots,shots})');
    g.key('KeyD'); g.steps(30);
    assert.equal(g.read('JSON.stringify({robots,shots})'), snapshot);
  }
});

test('a shot damages one opposing robot once and cannot hit teammates', () => {
  const g = game('one-player'); g.click('start');
  g.run(`shots = [[600, 76, 8, 1, 0, "#fff", 'red', 2, true]]; updateShots()`);
  assert.equal(g.read('robots[1][HP]'), 2);
  g.run(`robots[2][X]=610; robots[2][Y]=66;
    shots = [[600, 76, 8, 1, 0, "#fff", 'blue', 0, true]]; updateShots(); updateShots()`);
  assert.equal(g.read('robots[1][HP]'), 1);
  assert.equal(g.read('robots[2][HP]'), 2);
  assert.equal(g.read('shots.length'), 0);
});

test('computer robots move, aim, shoot, and can defeat an idle player', () => {
  const g = game('one-player'); g.click('start'); g.steps(40);
  assert.ok(g.read('robots[1][Y]') > 66);
  assert.ok(g.read('robots[2][X]') < 610);
  assert.ok(g.read('shots.some(shot => shot[TEAM] === "red")'));
  g.steps(900);
  assert.equal(g.read('robots[0][HP]'), 0);
  assert.equal(g.read('result'), 'The computer robots win!');
});

test('solo victory needs every opponent defeated; dead bots do not act', () => {
  const g = game('one-player'); g.click('start');
  g.run('robots[1][HP]=0; robots[2][HP]=0; robots[3][COOLDOWN]=999');
  const deadPosition = g.read('JSON.stringify([robots[1][X], robots[1][Y]])');
  g.steps(1);
  assert.equal(g.read('phase'), 'playing');
  assert.equal(g.read('JSON.stringify([robots[1][X], robots[1][Y]])'), deadPosition);
  assert.equal(g.read('shots.some(shot => shot[SHOT_OWNER] === 1)'), false);
  g.run('robots[3][HP]=0'); g.steps(1);
  assert.equal(g.read('result'), 'You defeated all three robots!');
});

test('simultaneous final hits produce a draw', () => {
  const g = game(); g.click('start');
  g.run(`robots[0][HP]=1; robots[1][HP]=1;
    shots = [
      [60, 206, 8, 1, 0, "#fff", 'red', 1, true],
      [612, 206, 8, 1, 0, "#fff", 'blue', 0, true]
    ]`);
  g.steps(1);
  assert.equal(g.read('result'), 'Draw!');
});

test('misses leave the arena and permit firing again', () => {
  const g = game(); g.click('start'); g.key('KeyW'); g.steps(1); g.up('KeyW');
  g.key('KeyF'); g.steps(1); g.up('KeyF'); g.steps(80);
  assert.equal(g.read('shots.length'), 0);
  assert.equal(g.read('robots[1][HP]'), 3);
  g.key('KeyF'); g.steps(1);
  assert.equal(g.read('shots.length'), 1);
});

test('losing focus pauses play; restart restores a fresh ready state with one timer', () => {
  for (const mode of ['two-player', 'one-player']) {
    const g = game(mode); g.click('start'); g.key('KeyG'); g.key('KeyD'); g.steps(5);
    g.blur(); assert.equal(g.read('phase'), 'paused');
    assert.equal(g.read('keys.size'), 0);
    g.click('start'); g.hide(); assert.equal(g.read('phase'), 'paused');
    g.click('restart'); g.click('restart');
    assert.equal(g.read('phase'), 'ready');
    assert.equal(g.read('robots[0][X]'), 70);
    assert.equal(g.read('robots[0][ROVER]'), false);
    assert.equal(g.read('robots[0][HP]'), mode === 'one-player' ? 5 : 3);
    assert.equal(g.read('shots.length'), 0);
    assert.equal(g.timers.length, 1);
  }
});

test('the movement exercise draws both players and handles independent key releases', () => {
  const chapter = readFileSync(new URL('../chapters/15-robot-explorer.qmd', import.meta.url), 'utf8');
  const exercise = chapter.split('## Store each robot in an array')[1].split('## Move and aim with shared rules')[0];
  const snippets = [...exercise.matchAll(/^```javascript\n([\s\S]*?)^```/gm)].map(match => match[1]);
  const events = {};
  const timers = [];
  const rectangles = [];
  const ctx = {
    clearRect() { rectangles.length = 0; },
    fillRect(x, y, width, height) { rectangles.push([x, y, width, height, this.fillStyle]); }
  };
  const canvas = { width: 720, height: 420, getContext: () => ctx };
  vm.runInNewContext(snippets.join('\n'), {
    document: { getElementById: id => id === 'game' ? canvas : null },
    window: { addEventListener: (name, listener) => { events[name] = listener; } },
    setInterval: tick => { timers.push(tick); }
  });

  assert.deepEqual(rectangles, [[70, 196, 28, 28, '#2463bb'], [622, 196, 28, 28, '#bb4057']]);
  const preventDefault = () => {};
  events.keydown({ code: 'KeyD', preventDefault });
  events.keydown({ code: 'ArrowLeft', preventDefault });
  timers[0]();
  assert.deepEqual(rectangles.map(rect => rect[0]), [72.5, 619.5]);

  events.keyup({ code: 'KeyD' });
  timers[0]();
  assert.deepEqual(rectangles.map(rect => rect[0]), [72.5, 617]);
});

test('both complete chapter examples and published companions match the playable files', () => {
  const chapter = readFileSync(new URL('../chapters/15-robot-explorer.qmd', import.meta.url), 'utf8');
  const examples = [...chapter.matchAll(/^```html\n([\s\S]*?)^```/gm)]
    .map(match => match[1])
    .filter(html => html.includes('<title>Robot Arena |'));
  assert.equal(examples.length, 2);
  for (const [i, mode] of ['two-player', 'one-player'].entries()) {
    const html = readFileSync(new URL(`../../workspace/chapter15-robot-explorer/${mode}.html`, import.meta.url), 'utf8');
    const published = readFileSync(new URL(`../games/robot-arena/${mode}.html`, import.meta.url), 'utf8');
    assert.equal(examples[i], html);
    assert.equal(published, html);
  }
});
