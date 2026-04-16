// ── API ──────────────────────────────────────────────
const API = {
  async req(method, url, body) {
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const r = await fetch(url, opts);
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'エラーが発生しました');
    return data;
  },
  createGroup: (name, creatorName) => API.req('POST', '/api/groups', { name, creatorName }),
  getGroup: (id) => API.req('GET', `/api/groups/${id}`),
  findGroupByCode: (code) => API.req('GET', `/api/groups/code/${code}`),
  joinGroup: (groupId, memberName) => API.req('POST', `/api/groups/${groupId}/join`, { memberName }),
  getGroupEvents: (groupId) => API.req('GET', `/api/groups/${groupId}/events`),
  createEvent: (data) => API.req('POST', '/api/events', data),
  getEvent: (id) => API.req('GET', `/api/events/${id}`),
  vote: (eventId, memberId, memberName, answers) =>
    API.req('POST', `/api/events/${eventId}/vote`, { memberId, memberName, answers }),
  deleteEvent: (id) => API.req('DELETE', `/api/events/${id}`)
};

// ── LocalStorage ─────────────────────────────────────
const Storage = {
  getMyGroups() {
    return JSON.parse(localStorage.getItem('myGroups') || '[]');
  },
  saveGroup(groupId, memberId, memberName, groupName) {
    const groups = this.getMyGroups();
    const idx = groups.findIndex(g => g.groupId === groupId);
    const entry = { groupId, memberId, memberName, groupName };
    if (idx >= 0) groups[idx] = entry;
    else groups.push(entry);
    localStorage.setItem('myGroups', JSON.stringify(groups));
  },
  getMembership(groupId) {
    return this.getMyGroups().find(g => g.groupId === groupId) || null;
  },
  removeGroup(groupId) {
    const groups = this.getMyGroups().filter(g => g.groupId !== groupId);
    localStorage.setItem('myGroups', JSON.stringify(groups));
  }
};

// ── Helpers ──────────────────────────────────────────
const DAYS = ['日', '月', '火', '水', '木', '金', '土'];
const SLOT_LABELS = { morning: '朝', lunch: '昼', dinner: '夜' };

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  return `${d.getMonth() + 1}/${d.getDate()}(${DAYS[d.getDay()]})`;
}

function formatDateLong(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日(${DAYS[d.getDay()]})`;
}

function formatSlot(slotType, slot) {
  if (slotType === 'allday' || slot === null) return '終日';
  if (slotType === 'preset') return SLOT_LABELS[slot] || slot;
  return slot;
}

function getSlots(event) {
  if (event.slotType === 'allday') return [null];
  if (event.slotType === 'preset') return event.presetSlots;
  return event.customTimes;
}

function makeSlotKey(date, slot) {
  if (slot === null) return date;
  return `${date}_${slot}`;
}

function getParam(name) {
  return new URLSearchParams(location.search).get(name);
}

function showError(msg) {
  const el = document.getElementById('error-msg');
  if (el) { el.textContent = msg; el.style.display = 'block'; }
  else alert(msg);
}

function hideError() {
  const el = document.getElementById('error-msg');
  if (el) el.style.display = 'none';
}

function isDeadlinePassed(deadline) {
  if (!deadline) return false;
  return new Date() > new Date(deadline + 'T23:59:59');
}

function isDeadlineSoon(deadline) {
  if (!deadline) return false;
  const diff = new Date(deadline + 'T23:59:59') - new Date();
  return diff > 0 && diff < 24 * 60 * 60 * 1000;
}
