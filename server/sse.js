// Server-sent events: one stream for each browser tab of a user.
export class Hub {
  constructor() { this.clients = new Map(); setInterval(() => this.ping(), 25e3).unref(); }
  add(userId, res) {
    if (!this.clients.has(userId)) this.clients.set(userId, new Set());
    this.clients.get(userId).add(res);
    res.on('close', () => { const s = this.clients.get(userId); if (s) { s.delete(res); if (!s.size) this.clients.delete(userId); } });
  }
  send(userId, type, data) {
    const set = this.clients.get(userId);
    if (!set) return;
    const msg = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of set) res.write(msg);
  }
  all(type, data) { for (const id of this.clients.keys()) this.send(id, type, data); }
  ping() { for (const set of this.clients.values()) for (const res of set) res.write(': ping\n\n'); }
  closeUser(userId) { const set = this.clients.get(userId); if (set) for (const res of [...set]) res.end(); }
}
