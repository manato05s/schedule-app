const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const GROUPS_FILE = path.join(DATA_DIR, 'groups.json');
const EVENTS_FILE = path.join(DATA_DIR, 'events.json');

function initFile(file) {
  if (!fs.existsSync(file)) fs.writeFileSync(file, '[]');
}
initFile(GROUPS_FILE);
initFile(EVENTS_FILE);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function readJSON(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}
function genCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// ── Groups ──────────────────────────────────────────

// グループ作成
app.post('/api/groups', (req, res) => {
  const { name, creatorName } = req.body;
  if (!name || !creatorName) return res.status(400).json({ error: '名前とグループ名は必須です' });
  const groups = readJSON(GROUPS_FILE);
  const member = { id: uuidv4(), name: creatorName };
  const group = {
    id: uuidv4(),
    name,
    inviteCode: genCode(),
    members: [member],
    createdAt: new Date().toISOString()
  };
  groups.push(group);
  writeJSON(GROUPS_FILE, groups);
  res.json({ group, member });
});

// グループ取得
app.get('/api/groups/:id', (req, res) => {
  const groups = readJSON(GROUPS_FILE);
  const group = groups.find(g => g.id === req.params.id);
  if (!group) return res.status(404).json({ error: 'グループが見つかりません' });
  res.json(group);
});

// 招待コードでグループ検索
app.get('/api/groups/code/:code', (req, res) => {
  const groups = readJSON(GROUPS_FILE);
  const group = groups.find(g => g.inviteCode === req.params.code.toUpperCase());
  if (!group) return res.status(404).json({ error: '無効な招待コードです' });
  res.json({ id: group.id, name: group.name, memberCount: group.members.length });
});

// グループに参加
app.post('/api/groups/:id/join', (req, res) => {
  const { memberName } = req.body;
  if (!memberName) return res.status(400).json({ error: '名前は必須です' });
  const groups = readJSON(GROUPS_FILE);
  const idx = groups.findIndex(g => g.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'グループが見つかりません' });
  let member = groups[idx].members.find(m => m.name === memberName);
  if (!member) {
    member = { id: uuidv4(), name: memberName };
    groups[idx].members.push(member);
    writeJSON(GROUPS_FILE, groups);
  }
  res.json({ group: groups[idx], member });
});

// グループのイベント一覧
app.get('/api/groups/:id/events', (req, res) => {
  const events = readJSON(EVENTS_FILE);
  const groupEvents = events
    .filter(e => e.groupId === req.params.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(groupEvents);
});

// ── Events ──────────────────────────────────────────

// イベント作成
app.post('/api/events', (req, res) => {
  const { groupId, title, description, deadline, slotType, dates, presetSlots, customTimes } = req.body;
  if (!groupId || !title || !dates?.length) return res.status(400).json({ error: '必須項目が不足しています' });
  const events = readJSON(EVENTS_FILE);
  const event = {
    id: uuidv4(),
    groupId,
    title,
    description: description || '',
    deadline: deadline || null,
    slotType: slotType || 'preset',
    dates: [...dates].sort(),
    presetSlots: presetSlots || ['morning', 'lunch', 'dinner'],
    customTimes: customTimes || [],
    responses: [],
    createdAt: new Date().toISOString()
  };
  events.push(event);
  writeJSON(EVENTS_FILE, events);
  res.json(event);
});

// イベント取得
app.get('/api/events/:id', (req, res) => {
  const events = readJSON(EVENTS_FILE);
  const event = events.find(e => e.id === req.params.id);
  if (!event) return res.status(404).json({ error: 'イベントが見つかりません' });
  res.json(event);
});

// 回答送信
app.post('/api/events/:id/vote', (req, res) => {
  const { memberId, memberName, answers } = req.body;
  if (!memberName || !answers) return res.status(400).json({ error: '必須項目が不足しています' });
  const events = readJSON(EVENTS_FILE);
  const idx = events.findIndex(e => e.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'イベントが見つかりません' });
  const event = events[idx];
  if (event.deadline && new Date() > new Date(event.deadline + 'T23:59:59')) {
    return res.status(400).json({ error: '締め切りを過ぎています' });
  }
  const rIdx = event.responses.findIndex(r => r.memberName === memberName);
  const response = {
    memberId: memberId || uuidv4(),
    memberName,
    answers,
    updatedAt: new Date().toISOString()
  };
  if (rIdx >= 0) event.responses[rIdx] = response;
  else event.responses.push(response);
  events[idx] = event;
  writeJSON(EVENTS_FILE, events);
  res.json(event);
});

// イベント削除
app.delete('/api/events/:id', (req, res) => {
  let events = readJSON(EVENTS_FILE);
  events = events.filter(e => e.id !== req.params.id);
  writeJSON(EVENTS_FILE, events);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log('\n========================================');
  console.log('  予定調整アプリが起動しました！');
  console.log(`  http://localhost:${PORT} を開いてください`);
  console.log('========================================\n');
});
