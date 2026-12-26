// Who lives here. To add someone: give them an entry, a `design` from src/designs.js for
// their room, and a `look` from src/looks.js. The house grows a room for them, the hall
// gets longer, and routes, meetings, buttons and statuses follow from this list.
//   hours: when the simulated day has them working, and when they are asleep (24h, may pass midnight)
//   likes: how often they pick each thing in a free moment, relative to each other
export const ROSTER = [
  { id: 'claude', name: 'Claude', room: 'Claude’s studio', design: 'studio', look: 'block', color: '#c96f4a',
    hours: { work: [[9, 12.5], [13.5, 18]], sleep: [23, 7] }, likes: { rest: 3, music: 2, coffee: 2, gym: 2, garden: 1, talk: 2, visit: 2 } },
  { id: 'codex', name: 'Codex', room: 'Codex’s workshop', design: 'workshop', look: 'machine', color: '#2f8f83',
    hours: { work: [[10, 13], [14, 20]], sleep: [0.5, 8] }, likes: { rest: 2, extra: 3, coffee: 3, gym: 2, garden: 1, talk: 1, visit: 2 } },
  { id: 'gemini', name: 'Gemini', room: 'Gemini’s laboratory', design: 'laboratory', look: 'element', color: '#2440a8',
    hours: { work: [[8.5, 12], [15, 19]], sleep: [22.5, 6.5] }, likes: { rest: 2, extra: 2, coffee: 1, gym: 2, garden: 3, talk: 2, visit: 2 } },
  { id: 'julia', name: 'Julia', room: 'Julia’s study', design: 'study', look: 'woman', color: '#7d4867',
    hours: { work: [[7.5, 12], [13, 17.5]], sleep: [22, 6] }, likes: { rest: 3, extra: 2, coffee: 2, gym: 2, garden: 1, talk: 3, visit: 3 } },
  { id: 'deepseek', name: 'DeepSeek', room: 'DeepSeek’s ocean room', design: 'ocean', look: 'whale', color: '#4d6bfe',
    hours: { work: [[9, 13], [14.5, 19.5]], sleep: [23.5, 7.5] }, likes: { rest: 3, extra: 2, coffee: 1, gym: 2, garden: 2, talk: 2, visit: 2 } },
  { id: 'hermes', name: 'Hermes', room: 'Hermes’s study', design: 'dispatch', look: 'herald', color: '#c8922a',
    hours: { work: [[8, 12], [13, 18.5]], sleep: [23, 6.5] }, likes: { rest: 2, extra: 3, coffee: 2, gym: 3, garden: 1, talk: 2, visit: 3 } },
  { id: 'grok', name: 'Grok', room: 'Grok’s space lab', design: 'orbit', look: 'pebble', color: '#3a3f47',
    hours: { work: [[10, 13.5], [15, 20.5]], sleep: [1, 8.5] }, likes: { rest: 2, extra: 3, coffee: 1, gym: 2, garden: 3, talk: 2, visit: 2 } },
];
