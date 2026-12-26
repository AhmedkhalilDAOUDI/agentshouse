// The layout of every room, in metres from its own back corner: where to stand, what stands
// there, what can be used. The 3D builders, the walking, the taps and the tests all read this.
//   nodes  points to walk between; `edges` joins them. `in` is just inside the door.
//   spots  places to do something: the node to get there, and `at` [x, y, z] if it hops onto something.
//          `through`: it stands on the way to other places, so nobody else moves in the room meanwhile.
//          `yaw` is the way it faces: 0 towards +z, π/2 towards +x. `settle`: seconds to get comfortable.
//   solids [x, z, half width, half depth, bottom, top]; discs [x, z, radius, bottom, top]
//   things what a tap can use: boxes [x0, x1, y0, y1, z0, z1], and what it does (see src/life.js)
import { NOOK, STAIRS, PIXEL as U } from './size.js';

const RISE = NOOK.height / STAIRS.count, SEAT = 0.5;
const lounge = (top) => top - 2 * U + 0.004;   // sitting with its legs out, on a seat this high
const E = Math.PI / 2;                          // facing +x
const each = (list, make) => Object.fromEntries(list.map((item, i) => make(item, i)));
// The circle in the garden: seven seats round a fire, with a way in from the path on two sides.
const FIRE = { x: 12.6, z: 19.7, r: 1.55, seats: [225, 312, 350, 28, 66, 104, 142], ring: [180, 225, 270, 312, 350, 28, 66, 104, 142] };
const round = (degrees, r) => [FIRE.x + Math.cos(degrees * Math.PI / 180) * r, FIRE.z + Math.sin(degrees * Math.PI / 180) * r];
const LANTERNS = [[7.1, 12.5], [8.3, 14.75], [10.7, 14.75], [14.0, 15.1], [8.3, 18.6], [8.3, 21.2], [10.4, 22.2], [14.6, 22.2], [16.7, 20.6], [18.3, 17.4], [18.3, 23.7]];

export const DESIGNS = {
  /* Claude: the two-level library. Its corner is the corner of the house. */
  studio: {
    side: 'corner', size: [6.4, 6.4], height: 4, door: 5.72,
    nodes: {
      desk: [0.8, 4.05], behind: [0.8, 3.32], foot: [3.55, 3.4], top: [3.55, 0.5], landing: [2.72, 0.5], bedside: [2.6, 2.11], bed: [1.05, 2.11],
      gap: [4.3, 3.42], gapEnd: [4.31, 1.95], back: [4.46, 1.2], record: [5.57, 0.98], wall: [4.26, 1.3], switch: [4.26, 0.43], sofa: [5.1, 3.36], lamp: [5.75, 3.32],
      mid: [3.55, 5.72], pouf1: [4.15, 5.72], pouf2: [5.0, 5.72], in: [5.85, 5.72],
    },
    edges: [
      ['desk', 'behind'], ['behind', 'foot'], ['foot', 'top'], ['top', 'landing'], ['landing', 'bedside'], ['bedside', 'bed'],
      ['foot', 'gap'], ['gap', 'sofa'], ['sofa', 'lamp'], ['gap', 'gapEnd'], ['gapEnd', 'back'], ['back', 'record'], ['gapEnd', 'wall'], ['wall', 'switch'],
      ['foot', 'mid'], ['mid', 'pouf1'], ['pouf1', 'pouf2'], ['pouf2', 'in'],
    ],
    spots: {
      desk: { node: 'desk', at: [1.08, 0.524 + U, 4.95], yaw: 1.75, pose: 'work', act: 'type', settle: 2.6, says: ['Walking to the desk', 'Working at the desk'] },
      rest: { node: 'sofa', at: [5.17, lounge(0.445), 2.61], yaw: 0.14, pose: 'lounge', act: 'read', settle: 1.4, says: ['Walking to the sofa', 'Reading on the sofa'] },
      bed: { node: 'bed', at: [0.8, NOOK.height + 0.44, 1.08], yaw: 0, pose: 'lie', settle: 2.1, says: ['Going to bed', 'Asleep'] },
      record: { node: 'record', at: [5.56, 0.662, 0.3], yaw: 0, pose: 'perch', act: 'record', settle: 1.6, says: ['Walking to the record player', 'Putting the needle down'] },
      floorLamp: { node: 'lamp', yaw: 0, pose: 'stand', act: 'press', reach: 1.65, settle: 0.5, says: ['Walking to the floor lamp', 'Reaching for the floor lamp'] },
      wallLamp: { node: 'switch', yaw: E, pose: 'stand', act: 'press', reach: 0.55, settle: 0.5, says: ['Walking to the light switch', 'Reaching for the light switch'] },
      guest: { node: 'pouf2', at: [5.0, lounge(0.3), 4.78], yaw: 0.75, pose: 'lounge', settle: 1.4, open: true, says: ['Walking to Claude’s studio', 'Sitting on the pouf'] },
      guest2: { node: 'pouf1', at: [4.15, lounge(0.3), 4.92], yaw: 1.0, pose: 'lounge', settle: 1.4, open: true, says: ['Walking to Claude’s studio', 'Sitting on the pouf'] },
      guest3: { node: 'in', at: [5.84, lounge(0.3), 4.88], yaw: 0.45, pose: 'lounge', settle: 1.4, open: true, says: ['Walking to Claude’s studio', 'Sitting on the pouf'] },
    },
    solids: {
      library: [0.17, 4.5, 0.17, 1.9, 0, 4], nook: [1.55, 1.3, 1.55, 1.3, 0, NOOK.height], landing: [3.55, 0.5, 0.45, 0.5, 0, NOOK.height],
      desk: [1.65, 4.85, 0.36, 0.87, 0, 0.75], chair: [0.76, 4.95, 0.3, 0.3, 0, 0.9], sofa: [5.47, 2.55, 0.86, 0.42, 0, 0.9], console: [5.42, 0.28, 0.93, 0.28, 0, 1.1],
      nightstand: [0.27, 1.9, 0.19, 0.19, NOOK.height, 1.17], basket: [2.3, 5.42, 0.13, 0.13, 0, 0.3], 'floor books': [2.33, 4.2, 0.16, 0.14, 0, 0.23],
      bed: [1.18, 0.88, 1.1, 0.77, NOOK.height, 1.6], 'front rail': [1.7, 2.57, 1.4, 0.03, NOOK.height, 1.25], 'side rail': [3.075, 1.8, 0.025, 0.78, NOOK.height, 1.25],
      'stair rail': [4.0, 1.18, 0.02, 1.18, 0, 1.25],
      ...Object.fromEntries([1, 2, 3, 4].map((i) => [`step ${i}`, [3.55, STAIRS.z + (i - 0.5) * STAIRS.tread, 0.45, STAIRS.tread / 2, 0, NOOK.height - RISE * i]])),
    },
    discs: { table: [5.8, 4.02, 0.34, 0, 0.5], 'lamp stem': [6.2, 3.37, 0.0125, 0, 1.9], 'lamp base': [6.2, 3.37, 0.155, 0, 0.09], pouf: [5.0, 4.78, 0.24, 0, 0.3], 'other pouf': [4.15, 4.92, 0.24, 0, 0.3], 'third pouf': [5.84, 4.88, 0.24, 0, 0.3], tree: [0.72, 6.02, 0.225, 0, 1] },
    things: {
      computer: { spot: 'desk', does: 'work', label: 'Use the computer', front: 1, boxes: [[1.42, 1.96, 0.74, 1.24, 4.16, 4.62], [1.33, 1.53, 0.73, 0.79, 4.66, 5.1], [1.29, 2.01, 0, 0.75, 3.98, 5.72], [0.45, 1.05, 0.05, 1.02, 4.65, 5.25]], tag: [1.67, 1.26, 4.4] },
      deskLamp: { spot: 'desk', does: 'dimmer', lamp: 'desk', boxes: [[1.65, 1.83, 0.74, 1.15, 5.27, 5.57], [1.41, 1.49, 0.73, 0.78, 5.15, 5.22]], tag: [1.74, 1.17, 5.42] },
      book: { spot: 'rest', does: 'read', label: 'Read on the sofa', boxes: [[4.62, 6.32, 0.05, 0.5, 2.15, 2.96], [4.62, 6.32, 0.4, 0.9, 2.13, 2.42], [0, 0.36, 0, 3.95, 2.62, 6.4]], tag: [5.47, 0.95, 2.4] },
      bed: { spot: 'bed', does: 'nap', label: 'Take a nap', boxes: [[0.08, 2.3, 0.75, 1.3, 0.13, 1.64], [0.03, 0.2, 0.8, 1.8, 0.13, 1.64]], tag: [1.3, 1.36, 0.9] },
      floorLamp: { spot: 'floorLamp', does: 'lamp', lamp: 'floor', boxes: [[5.93, 6.23, 1.55, 1.85, 2.97, 3.27], [6.15, 6.25, 0.02, 1.9, 3.32, 3.42]], tag: [6.08, 1.9, 3.12] },
      wallLamp: { spot: 'wallLamp', does: 'lamp', lamp: 'wall', boxes: [[2.85, 3.01, 2.28, 2.5, 0, 0.26], [4.12, 4.28, 2.28, 2.5, 0, 0.26], [0.3, 0.54, 2.36, 2.58, 5.36, 5.52], [0.3, 0.54, 2.36, 2.58, 3.5, 3.65], [4.22, 4.34, 0.16, 0.31, 0, 0.06]], tag: [4.2, 2.52, 0.17] },
      record: { spot: 'record', does: 'record', label: 'Record player', boxes: [[4.74, 5.26, 0.64, 0.84, 0.1, 0.5], [4.5, 4.74, 0.66, 1.09, 0.14, 0.42], [6.1, 6.34, 0.66, 1.09, 0.14, 0.42], [4.5, 6.36, 0.1, 0.66, 0.04, 0.55]], tag: [5.0, 0.88, 0.3] },
      guest: { spot: 'guest', does: 'sit', label: 'Sit on the pouf', boxes: [[4.78, 5.22, 0, 0.32, 4.56, 5.0], [3.93, 4.37, 0, 0.32, 4.7, 5.14], [5.62, 6.06, 0, 0.32, 4.66, 5.1]], tag: [5.0, 0.4, 4.78] },
    },
    lamps: { desk: 'desk lamp', floor: 'floor lamp', wall: 'wall lamps' },
  },

  /* Codex: a precision workshop. Pale ply, aluminium, everything on its hook. */
  workshop: {
    side: 'north', size: [4.8, 4.8], height: 3.3, door: 2.6,
    nodes: { in: [2.6, 4.1], mid: [2.6, 3.1], bedside: [1.65, 3.4], turn: [3.15, 2.35], aisle: [3.15, 0.87], bench: [2.5, 0.87], chair: [3.9, 2.38], printer: [3.5, 3.6] },
    edges: [['in', 'mid'], ['mid', 'bedside'], ['mid', 'turn'], ['turn', 'aisle'], ['aisle', 'bench'], ['turn', 'chair'], ['in', 'printer']],
    spots: {
      desk: { node: 'bench', at: [1.6, SEAT, 1.04], yaw: 0, pose: 'work', act: 'tinker', settle: 1.7, says: ['Walking to the workbench', 'Building at the workbench'] },
      rest: { node: 'chair', at: [3.9, lounge(0.42), 1.5], yaw: 0, pose: 'lounge', act: 'read', settle: 1.4, says: ['Walking to the lounge chair', 'Studying a drawing'] },
      bed: { node: 'bedside', at: [0.6, 0.5, 3.24], yaw: -E, pose: 'lie', settle: 2.1, says: ['Going to bed', 'Asleep'] },
      extra: { node: 'printer', yaw: 0.35, pose: 'stand', act: 'tend', reach: 2.2, lift: 2, settle: 0.6, says: ['Walking to the printer', 'Checking the 3D printer'] },
      lamp: { node: 'chair', yaw: 0, pose: 'stand', act: 'press', reach: 1.65, settle: 0.5, says: ['Walking to the work light', 'Reaching for the work light'] },
      guest: { node: 'mid', at: [1.95, lounge(0.4), 2.5], yaw: 0.9, pose: 'lounge', settle: 1.4, open: true, says: ['Walking to Codex’s workshop', 'Visiting Codex'] },
    },
    solids: { counter: [1.65, 0.23, 1.4, 0.23, 0, 1.1], bench: [1.6, 1.65, 1.05, 0.33, 0, 0.76], rack: [4.42, 0.31, 0.3, 0.31, 0, 1.6], bed: [0.6, 3.5, 0.52, 1.1, 0, 0.95], chair: [3.9, 1.43, 0.42, 0.44, 0, 0.95], printer: [4.35, 3.6, 0.33, 0.33, 0, 0.85] },
    discs: { stool: [1.6, 1.0, 0.19, 0, 0.5], 'guest stool': [1.95, 2.5, 0.21, 0, 0.4], 'lamp base': [4.35, 2.43, 0.15, 0, 0.09], 'lamp stem': [4.35, 2.43, 0.02, 0, 1.6] },
    things: {
      bench: { spot: 'desk', does: 'work', label: 'Build at the workbench', boxes: [[0.55, 2.65, 0, 0.95, 1.32, 1.98], [0.25, 3.05, 0, 1.1, 0, 0.46], [0.25, 1.85, 1.1, 2.4, 0, 0.1]], tag: [1.6, 1.1, 1.6] },
      printer: { spot: 'extra', does: 'use', label: 'Check the 3D printer', boxes: [[4.02, 4.68, 0, 0.85, 3.27, 3.93]], tag: [4.35, 0.92, 3.6] },
      chair: { spot: 'rest', does: 'read', label: 'Study a drawing', boxes: [[3.48, 4.32, 0, 0.95, 0.99, 1.87]], tag: [3.9, 1.0, 1.3] },
      bed: { spot: 'bed', does: 'nap', label: 'Take a nap', boxes: [[0.08, 1.12, 0, 0.75, 2.4, 4.6]], tag: [0.6, 0.85, 3.2] },
      lamp: { spot: 'lamp', does: 'lamp', lamp: 'room', boxes: [[4.2, 4.5, 0, 1.7, 2.28, 2.58]], tag: [4.35, 1.75, 2.43] },
      guest: { spot: 'guest', does: 'sit', label: 'Sit on the stool', boxes: [[1.74, 2.16, 0, 0.42, 2.29, 2.71]], tag: [1.95, 0.5, 2.5] },
    },
    lamps: { room: 'work light' },
  },

  /* Gemini: a chemistry laboratory under a round window. */
  laboratory: {
    side: 'north', size: [4.8, 4.8], height: 3.6, door: 3.2,
    nodes: { in: [3.2, 4.1], mid: [3.2, 3.0], easel: [2.85, 2.15], bedside: [2.68, 3.55], chair: [3.9, 2.25], plinth: [3.82, 3.45] },
    edges: [['in', 'mid'], ['mid', 'easel'], ['mid', 'bedside'], ['mid', 'chair'], ['mid', 'plinth']],
    spots: {
      desk: { node: 'easel', at: [2.15, 0.18, 1.5], yaw: 0.2, pose: 'perch', act: 'mix', reach: 2, lift: 2.6, settle: 1.2, says: ['Walking to the lab bench', 'Running a reaction'] },
      rest: { node: 'chair', at: [3.9, lounge(0.4), 1.45], yaw: -0.1, pose: 'lounge', act: 'read', settle: 1.4, says: ['Walking to the chaise', 'Reading a lab notebook'] },
      bed: { node: 'bedside', at: [0.86, 0.5, 3.6], yaw: 0, pose: 'lie', settle: 2.1, says: ['Going to bed', 'Asleep'] },
      extra: { node: 'plinth', yaw: 0.2, pose: 'stand', act: 'tend', reach: 1.6, lift: 3, settle: 0.6, says: ['Walking to the crystal', 'Growing a crystal'] },
      lamp: { node: 'chair', yaw: 0, pose: 'stand', act: 'press', reach: 1.65, settle: 0.5, says: ['Walking to the lamp', 'Reaching for the lamp'] },
      guest: { node: 'easel', at: [2.0, lounge(0.34), 2.4], yaw: 0.8, pose: 'lounge', settle: 1.4, open: true, says: ['Walking to Gemini’s laboratory', 'Visiting Gemini'] },
    },
    solids: { reaction: [1.34, 1.54, 0.46, 0.28, 0, 1.4], bed: [1.13, 3.6, 1.05, 0.79, 0, 1.1], chaise: [3.9, 1.33, 0.7, 0.42, 0, 0.9], bench: [1.4, 0.24, 1.15, 0.24, 0, 1.1], cabinet: [3.88, 0.24, 0.69, 0.22, 0, 1.2] },
    discs: { step: [2.15, 1.5, 0.36, 0, 0.18], 'night table': [0.26, 2.58, 0.15, 0, 0.5], pouf: [2.0, 2.4, 0.24, 0, 0.34], crystal: [4.4, 3.32, 0.2, 0, 0.9], 'lamp base': [4.35, 2.3, 0.15, 0, 0.09], 'lamp stem': [4.35, 2.3, 0.02, 0, 1.6] },
    things: {
      reaction: { spot: 'desk', does: 'work', label: 'Run a reaction', boxes: [[0.9, 1.8, 0.3, 1.4, 1.35, 1.8], [0.25, 2.55, 0, 1.1, 0, 0.48]], tag: [1.35, 1.45, 1.55] },
      crystal: { spot: 'extra', does: 'use', label: 'Tend the crystal', boxes: [[4.18, 4.62, 0, 0.95, 3.1, 3.54]], tag: [4.4, 1.0, 3.32] },
      chaise: { spot: 'rest', does: 'read', label: 'Read the lab notebook', boxes: [[3.2, 4.6, 0, 0.9, 0.9, 1.76]], tag: [3.9, 0.98, 1.2] },
      bed: { spot: 'bed', does: 'nap', label: 'Take a nap', boxes: [[0.08, 2.2, 0, 0.75, 2.8, 4.4], [0.06, 0.2, 0, 1.1, 2.8, 4.4]], tag: [1.1, 0.85, 3.6] },
      lamp: { spot: 'lamp', does: 'lamp', lamp: 'room', boxes: [[4.15, 4.55, 1.0, 1.65, 2.1, 2.5], [4.28, 4.42, 0, 1.0, 2.23, 2.37]], tag: [4.35, 1.7, 2.3] },
      guest: { spot: 'guest', does: 'sit', label: 'Sit on the stool', boxes: [[1.76, 2.24, 0, 0.36, 2.16, 2.64]], tag: [2.0, 0.45, 2.4] },
    },
    lamps: { room: 'molecule lamp' },
  },

  /* Julia: a panelled study with a fire, and the desk the house is coordinated from. */
  study: {
    side: 'west', size: [4.8, 4.8], height: 3.4, door: 2.6,
    nodes: { in: [4.1, 2.6], mid: [3.5, 2.6], hearth: [1.75, 2.93], bedside: [2.62, 3.95], aisle: [3.75, 0.85], desk: [3.28, 0.8], lamp: [3.8, 3.6] },
    edges: [['in', 'mid'], ['mid', 'hearth'], ['mid', 'bedside'], ['in', 'aisle'], ['aisle', 'desk'], ['mid', 'lamp']],
    spots: {
      desk: { node: 'desk', at: [2.35, SEAT, 0.87], yaw: 0, pose: 'work', act: 'write', settle: 1.7, says: ['Walking to the coordination desk', 'Coordinating at the desk'] },
      rest: { node: 'hearth', at: [0.86, lounge(0.42), 3.02], yaw: 1.15, pose: 'lounge', act: 'read', settle: 1.4, says: ['Walking to the fireside', 'Reading by the fire'] },
      bed: { node: 'bedside', at: [0.84, 0.54, 4.12], yaw: 0, pose: 'lie', settle: 2.1, says: ['Going to bed', 'Asleep'] },
      extra: { node: 'aisle', yaw: 0.55, pose: 'stand', act: 'press', reach: 1.6, settle: 0.6, says: ['Walking to the house board', 'Updating the house board'] },
      lamp: { node: 'lamp', yaw: 0, pose: 'stand', act: 'press', reach: 1.65, settle: 0.5, says: ['Walking to the reading lamp', 'Reaching for the reading lamp'] },
      guest: { node: 'mid', at: [2.55, lounge(0.4), 2.18], yaw: 1.2, pose: 'lounge', settle: 1.4, open: true, says: ['Walking to Julia’s study', 'Visiting Julia'] },
    },
    solids: { desk: [2.28, 1.49, 0.76, 0.31, 0, 0.8], 'desk chair': [2.35, 0.78, 0.25, 0.27, 0, 0.95], fireplace: [0.17, 1.8, 0.17, 0.72, 0, 1.3], bookcase: [0.16, 0.54, 0.16, 0.54, 0, 3.2], armchair: [0.76, 3.0, 0.4, 0.4, 0, 1], bed: [1.13, 4.12, 1.05, 0.63, 0, 1.3], board: [4.36, 0.4, 0.36, 0.06, 0, 1.05] },
    discs: { stool: [2.55, 2.18, 0.2, 0, 0.4], 'lamp base': [4.25, 3.65, 0.15, 0, 0.09], 'lamp stem': [4.25, 3.65, 0.02, 0, 1.6] },
    things: {
      desk: { spot: 'desk', does: 'work', label: 'Coordinate at the desk', boxes: [[1.52, 3.04, 0, 1.0, 1.18, 1.8]], tag: [2.28, 1.1, 1.5] },
      board: { spot: 'extra', does: 'use', label: 'Update the house board', boxes: [[4.0, 4.72, 0.3, 1.05, 0.34, 0.46]], tag: [4.36, 1.12, 0.4] },
      fireside: { spot: 'rest', does: 'read', label: 'Read by the fire', boxes: [[0.36, 1.16, 0, 1.0, 2.6, 3.4], [0, 0.34, 0, 1.3, 1.08, 2.52], [0, 0.32, 0, 3.2, 0, 1.08]], tag: [0.76, 1.08, 3.0] },
      bed: { spot: 'bed', does: 'nap', label: 'Take a nap', boxes: [[0.08, 2.2, 0, 0.8, 3.49, 4.75], [0.02, 0.2, 0, 1.6, 3.49, 4.75]], tag: [1.1, 0.9, 4.1] },
      lamp: { spot: 'lamp', does: 'lamp', lamp: 'room', boxes: [[4.08, 4.42, 1.2, 1.65, 3.48, 3.82], [4.2, 4.3, 0, 1.2, 3.6, 3.7]], tag: [4.25, 1.72, 3.65] },
      guest: { spot: 'guest', does: 'sit', label: 'Sit on the stool', boxes: [[2.34, 2.76, 0, 0.42, 1.97, 2.39]], tag: [2.55, 0.5, 2.18] },
    },
    lamps: { room: 'reading lamp' },
  },

  /* DeepSeek: a quiet room under the sea, for research and long plans. */
  ocean: {
    side: 'north', size: [4.8, 4.8], height: 3.45, door: 2.6,
    nodes: { in: [2.6, 4.1], mid: [2.6, 3.1], bedside: [1.65, 3.4], turn: [2.85, 2.3], chart: [2.6, 0.95], chair: [3.85, 2.38], sonar: [3.5, 3.6] },
    edges: [['in', 'mid'], ['mid', 'bedside'], ['mid', 'turn'], ['turn', 'chart'], ['turn', 'chair'], ['in', 'sonar']],
    spots: {
      desk: { node: 'chart', at: [1.55, SEAT, 0.77], yaw: 0, pose: 'work', act: 'write', settle: 1.7, says: ['Walking to the chart table', 'Planning at the chart table'] },
      rest: { node: 'chair', at: [3.85, lounge(0.42), 1.5], yaw: 0, pose: 'lounge', act: 'read', settle: 1.4, says: ['Walking to the shell chair', 'Reading by the aquarium'] },
      bed: { node: 'bedside', at: [0.6, 0.5, 3.24], yaw: -E, pose: 'lie', settle: 2.1, says: ['Going to bed', 'Asleep'] },
      extra: { node: 'sonar', yaw: 0.35, pose: 'stand', act: 'tend', reach: 2.2, lift: 2.6, settle: 0.6, says: ['Walking to the sonar', 'Listening to the sonar'] },
      lamp: { node: 'chair', yaw: 0, pose: 'stand', act: 'press', reach: 1.65, settle: 0.5, says: ['Walking to the jellyfish lamp', 'Reaching for the jellyfish lamp'] },
      guest: { node: 'mid', at: [1.95, lounge(0.36), 2.55], yaw: 0.9, pose: 'lounge', settle: 1.4, open: true, says: ['Walking to DeepSeek’s ocean room', 'Visiting DeepSeek'] },
    },
    solids: { aquarium: [3.9, 0.3, 0.78, 0.28, 0, 1.6], bed: [0.6, 3.5, 0.52, 1.1, 0, 0.95], chair: [3.85, 1.43, 0.42, 0.42, 0, 1.1], sonar: [4.35, 3.6, 0.3, 0.3, 0, 1.1] },
    discs: { 'chart table': [1.55, 1.6, 0.55, 0, 0.75], stool: [1.55, 0.75, 0.19, 0, 0.5], pouf: [1.95, 2.55, 0.22, 0, 0.36], 'lamp base': [4.32, 2.43, 0.15, 0, 0.09], 'lamp stem': [4.32, 2.43, 0.02, 0, 1.6] },
    things: {
      chart: { spot: 'desk', does: 'work', label: 'Plan at the chart table', boxes: [[1.0, 2.1, 0, 0.95, 1.05, 2.15]], tag: [1.55, 1.05, 1.6] },
      aquarium: { spot: 'rest', does: 'read', label: 'Read by the aquarium', boxes: [[3.12, 4.68, 0, 1.6, 0, 0.58], [3.43, 4.27, 0, 1.1, 1.0, 1.85]], tag: [3.9, 1.7, 0.35] },
      sonar: { spot: 'extra', does: 'use', label: 'Listen to the sonar', boxes: [[4.05, 4.65, 0, 1.1, 3.3, 3.9]], tag: [4.35, 1.2, 3.6] },
      bed: { spot: 'bed', does: 'nap', label: 'Take a nap', boxes: [[0.08, 1.12, 0, 0.8, 2.4, 4.6]], tag: [0.6, 0.9, 3.2] },
      lamp: { spot: 'lamp', does: 'lamp', lamp: 'room', boxes: [[4.1, 4.54, 0.95, 1.65, 2.2, 2.65], [4.25, 4.4, 0, 0.95, 2.36, 2.5]], tag: [4.32, 1.75, 2.43] },
      guest: { spot: 'guest', does: 'sit', label: 'Sit on the pouf', boxes: [[1.73, 2.17, 0, 0.38, 2.33, 2.77]], tag: [1.95, 0.46, 2.55] },
    },
    lamps: { room: 'jellyfish lamp' },
  },

  /* Hermes: an ivory and black study where every message of the house passes through. */
  dispatch: {
    side: 'west', size: [4.8, 4.8], height: 3.4, door: 2.6,
    nodes: { in: [4.1, 2.6], mid: [3.2, 2.6], near: [2.45, 2.85], north: [3.0, 0.55], desk: [1.25, 0.5], chair: [3.95, 1.65], bedside: [2.62, 3.9], post: [3.5, 3.75] },
    edges: [['in', 'mid'], ['mid', 'near'], ['near', 'bedside'], ['mid', 'north'], ['north', 'desk'], ['mid', 'chair'], ['mid', 'post']],
    spots: {
      desk: { node: 'desk', at: [1.25, SEAT, 1.5], yaw: E, pose: 'work', act: 'tinker', settle: 1.8, says: ['Walking to the switchboard', 'Routing messages'] },
      rest: { node: 'chair', at: [3.95, lounge(0.42), 0.78], yaw: 0, pose: 'lounge', act: 'read', settle: 1.4, says: ['Walking to the armchair', 'Reading letters'] },
      bed: { node: 'bedside', at: [0.84, 0.54, 4.12], yaw: 0, pose: 'lie', settle: 2.1, says: ['Going to bed', 'Asleep'] },
      extra: { node: 'post', yaw: 0.35, pose: 'stand', act: 'tend', reach: 2.2, lift: 2.6, settle: 0.6, says: ['Walking to the tube post', 'Sending a message by tube'] },
      lamp: { node: 'chair', yaw: 0, pose: 'stand', act: 'press', reach: 1.65, settle: 0.5, says: ['Walking to the winged lamp', 'Reaching for the winged lamp'] },
      guest: { node: 'near', at: [1.72, lounge(0.38), 2.86], yaw: 1.0, pose: 'lounge', settle: 1.4, open: true, says: ['Walking to Hermes’s study', 'Visiting Hermes'] },
    },
    solids: { switchboard: [1.83, 1.6, 0.3, 0.68, 0, 0.66], 'sorting wall': [0.17, 1.5, 0.17, 1.1, 0, 2.4], armchair: [3.95, 0.67, 0.42, 0.42, 0, 1.05], bed: [1.13, 4.12, 1.05, 0.6, 0, 1.2], 'tube post': [4.35, 3.8, 0.25, 0.25, 0, 1.5] },
    discs: { 'side table': [4.59, 0.3, 0.17, 0, 0.55], stool: [1.25, 1.5, 0.19, 0, 0.5], ottoman: [1.72, 2.86, 0.21, 0, 0.38], 'lamp base': [4.42, 1.7, 0.14, 0, 0.09], 'lamp stem': [4.42, 1.7, 0.02, 0, 1.6] },
    things: {
      switchboard: { spot: 'desk', does: 'work', label: 'Route messages', boxes: [[1.5, 2.15, 0, 0.8, 0.9, 2.3], [0, 0.34, 0, 2.4, 0.4, 2.6]], tag: [1.83, 0.95, 1.6] },
      post: { spot: 'extra', does: 'use', label: 'Send a message by tube', boxes: [[4.08, 4.62, 0, 1.5, 3.53, 4.07]], tag: [4.35, 1.58, 3.8] },
      armchair: { spot: 'rest', does: 'read', label: 'Read letters', boxes: [[3.53, 4.37, 0, 1.05, 0.25, 1.1]], tag: [3.95, 1.12, 0.6] },
      bed: { spot: 'bed', does: 'nap', label: 'Take a nap', boxes: [[0.08, 2.2, 0, 0.8, 3.5, 4.74]], tag: [1.1, 0.9, 4.1] },
      lamp: { spot: 'lamp', does: 'lamp', lamp: 'room', boxes: [[4.2, 4.64, 1.15, 1.65, 1.48, 1.92], [4.35, 4.49, 0, 1.15, 1.63, 1.77]], tag: [4.42, 1.75, 1.7] },
      guest: { spot: 'guest', does: 'sit', label: 'Sit on the ottoman', boxes: [[1.51, 1.93, 0, 0.4, 2.65, 3.07]], tag: [1.72, 0.48, 2.86] },
    },
    lamps: { room: 'winged lamp' },
  },

  /* Grok: a workbench facing the room, models along the wall, a small car on charge by the door. */
  orbit: {
    side: 'west', size: [4.8, 4.8], height: 3.5, door: 2.6,
    nodes: { in: [4.1, 2.6], mid: [3.2, 2.6], near: [2.45, 2.85], north: [3.0, 0.55], desk: [1.25, 0.5], chair: [3.95, 1.65], bedside: [2.62, 3.9], car: [3.55, 3.2] },
    edges: [['in', 'mid'], ['mid', 'near'], ['near', 'bedside'], ['mid', 'north'], ['north', 'desk'], ['mid', 'chair'], ['mid', 'car']],
    spots: {
      desk: { node: 'desk', at: [1.25, SEAT, 1.6], yaw: E, pose: 'work', act: 'tinker', settle: 1.8, says: ['Walking to the workbench', 'Building a chip model'] },
      rest: { node: 'chair', at: [3.95, lounge(0.42), 0.78], yaw: 0, pose: 'lounge', act: 'read', settle: 1.4, says: ['Walking to the pod chair', 'Reading a star atlas'] },
      bed: { node: 'bedside', at: [0.84, 0.5, 4.12], yaw: 0, pose: 'lie', settle: 2.1, says: ['Going to bed', 'Asleep'] },
      extra: { node: 'car', yaw: -0.25, pose: 'stand', act: 'tend', reach: 1.9, lift: 2.0, settle: 0.6, says: ['Walking to the charging station', 'Charging the model car'] },
      lamp: { node: 'chair', yaw: 0, pose: 'stand', act: 'press', reach: 1.65, settle: 0.5, says: ['Walking to the moon lamp', 'Reaching for the moon lamp'] },
      guest: { node: 'near', at: [1.62, lounge(0.38), 2.88], yaw: 1.0, pose: 'lounge', settle: 1.4, open: true, says: ['Walking to Grok’s space lab', 'Visiting Grok'] },
    },
    solids: { workbench: [1.88, 1.6, 0.3, 0.74, 0, 0.8], 'model shelf': [0.17, 1.5, 0.17, 1.1, 0, 0.95], 'pod chair': [3.95, 0.67, 0.42, 0.42, 0, 1.1], bed: [1.13, 4.12, 1.05, 0.6, 0, 0.95], car: [3.67, 4.03, 0.66, 0.35, 0, 0.76] },
    discs: { stool: [1.25, 1.6, 0.19, 0, 0.5], ottoman: [1.62, 2.88, 0.21, 0, 0.38], rocket: [0.45, 3.02, 0.24, 0, 1.9], charger: [4.45, 3.5, 0.1, 0, 1.05], 'chip stand': [4.59, 0.3, 0.17, 0, 0.75], 'lamp base': [4.42, 1.7, 0.14, 0, 0.09], 'lamp stem': [4.42, 1.7, 0.02, 0, 1.9] },
    things: {
      workbench: { spot: 'desk', does: 'work', label: 'Build a chip model', boxes: [[1.55, 2.2, 0, 1.0, 0.84, 2.36]], tag: [1.88, 1.1, 1.6] },
      car: { spot: 'extra', does: 'use', label: 'Charge the model car', boxes: [[3.01, 4.33, 0, 0.78, 3.68, 4.38], [4.33, 4.57, 0, 1.0, 3.38, 3.62]], tag: [3.67, 0.95, 4.03] },
      chair: { spot: 'rest', does: 'read', label: 'Read a star atlas', boxes: [[3.53, 4.37, 0, 1.1, 0.25, 1.1]], tag: [3.95, 1.18, 0.6] },
      bed: { spot: 'bed', does: 'nap', label: 'Take a nap', boxes: [[0.08, 2.2, 0, 0.8, 3.5, 4.74]], tag: [1.1, 0.9, 4.1] },
      lamp: { spot: 'lamp', does: 'lamp', lamp: 'room', boxes: [[4.2, 4.64, 1.55, 2.0, 1.48, 1.92], [4.35, 4.49, 0, 1.55, 1.63, 1.77]], tag: [4.42, 2.08, 1.7] },
      guest: { spot: 'guest', does: 'sit', label: 'Sit by the rocket', boxes: [[1.41, 1.83, 0, 0.4, 2.67, 3.09], [0.21, 0.69, 0, 1.9, 2.78, 3.26]], tag: [1.62, 0.48, 2.88] },
    },
    lamps: { room: 'moon lamp' },
  },

  /* Shared rooms */
  kitchen: {
    side: 'west', size: [4.8, 4.05], height: 2.9, door: 0.5,
    nodes: { in: [4.1, 0.5], aisle: [1.05, 0.5], one: [1.05, 1.35], two: [1.05, 2.15], three: [1.05, 2.95], end: [1.05, 3.62], machine: [1.7, 3.62], four: [4.05, 1.35], five: [4.05, 2.15], six: [4.05, 2.95] },
    edges: [['in', 'aisle'], ['aisle', 'one'], ['one', 'two'], ['two', 'three'], ['three', 'end'], ['end', 'machine'], ['in', 'four'], ['four', 'five'], ['five', 'six']],
    spots: {
      seat1: { node: 'one', at: [1.62, SEAT, 1.35], yaw: E, pose: 'work', act: 'sip', settle: 1.3, says: ['Walking to the kitchen', 'Having coffee'] },
      seat2: { node: 'two', at: [1.62, SEAT, 2.15], yaw: E, pose: 'work', act: 'sip', settle: 1.3, says: ['Walking to the kitchen', 'Having coffee'] },
      seat3: { node: 'three', at: [1.62, SEAT, 2.95], yaw: E, pose: 'work', act: 'sip', settle: 1.3, says: ['Walking to the kitchen', 'Having coffee'] },
      seat4: { node: 'four', at: [3.27, SEAT, 1.35], yaw: 0.25 - E, pose: 'work', act: 'sip', settle: 1.3, says: ['Walking to the kitchen', 'Having coffee'] },
      seat5: { node: 'five', at: [3.27, SEAT, 2.15], yaw: 0.25 - E, pose: 'work', act: 'sip', settle: 1.3, says: ['Walking to the kitchen', 'Having coffee'] },
      seat6: { node: 'six', at: [3.27, SEAT, 2.95], yaw: 0.25 - E, pose: 'work', act: 'sip', settle: 1.3, says: ['Walking to the kitchen', 'Having coffee'] },
      machine: { node: 'machine', at: [2.45, 0.3, 3.62], yaw: E, pose: 'perch', act: 'brew', reach: 1.9, lift: 3.4, settle: 1.1, says: ['Walking to the coffee machine', 'Making coffee'] },
      fridge: { node: 'aisle', through: true, yaw: 0, pose: 'stand', act: 'fridge', reach: 0.5, lift: 3, settle: 0.6, says: ['Walking to the fridge', 'Looking in the fridge'] },
    },
    solids: { fridge: [0.33, 0.42, 0.33, 0.33, 0, 1.6], counter: [0.31, 2.38, 0.31, 1.48, 0, 0.9], island: [2.45, 2.07, 0.36, 1.13, 0, 0.76], step: [2.45, 3.64, 0.3, 0.22, 0, 0.3] },
    discs: { 'stool 1': [1.62, 1.35, 0.17, 0, 0.5], 'stool 2': [1.62, 2.15, 0.17, 0, 0.5], 'stool 3': [1.62, 2.95, 0.17, 0, 0.5], 'stool 4': [3.27, 1.35, 0.17, 0, 0.5], 'stool 5': [3.27, 2.15, 0.17, 0, 0.5], 'stool 6': [3.27, 2.95, 0.17, 0, 0.5] },
    things: {
      machine: { spot: 'machine', does: 'use', label: 'Make a coffee', boxes: [[2.2, 2.7, 0.74, 1.2, 2.72, 3.16], [2.15, 2.75, 0, 0.3, 3.42, 3.86]], tag: [2.45, 1.25, 2.95] },
      stools: { spot: 'seat2', does: 'sit', label: 'Have a coffee', boxes: [[1.45, 1.79, 0, 0.52, 1.18, 3.12], [3.1, 3.44, 0, 0.52, 1.18, 3.12], [2.09, 2.81, 0, 0.76, 0.94, 3.2]], tag: [1.62, 0.8, 2.15] },
      fridge: { spot: 'fridge', does: 'use', label: 'Look in the fridge', boxes: [[0, 0.66, 0, 1.6, 0.09, 0.75]], tag: [0.4, 1.68, 0.42] },
    },
    lamps: { room: 'kitchen lights' },
  },
  lounge: {
    side: 'open', origin: [0, 0], box: [8.2, 12.1, 7.2, 11.8],
    joins: [['a', 'x', 11.5]],
    nodes: { a: [11.5, 7.5], b: [11.5, 9.55], c: [11.5, 10.25], two: [10.4, 9.55], one: [9.55, 9.55], three: [9.55, 10.53], four: [9.55, 11.35] },
    edges: [['a', 'b'], ['b', 'c'], ['b', 'two'], ['two', 'one'], ['one', 'three'], ['three', 'four']],
    spots: {
      ...each([['one', 9.13, 8.78, 0.12], ['two', 9.9, 8.78, 0], ['two', 10.67, 8.78, -0.12], ['one', 8.78, 9.77, E - 0.12], ['three', 8.78, 10.53, E], ['four', 8.78, 11.29, E - 0.1]], ([node, x, z, yaw], i) =>
        [`seat${i + 1}`, { node, at: [x, lounge(0.42), z], yaw, pose: 'lounge', settle: 1.4, says: ['Walking to the lounge', 'Relaxing in the lounge'] }]),
      seat7: { node: 'c', at: [11.45, lounge(0.38), 11.15], yaw: -2.4, pose: 'lounge', settle: 1.3, says: ['Walking to the lounge', 'Relaxing in the lounge'] },
      lamp: { node: 'b', through: true, yaw: 0, pose: 'stand', act: 'press', reach: 1.65, settle: 0.5, says: ['Walking to the lounge lamp', 'Reaching for the lounge lamp'] },
    },
    solids: { sofa: [9.9, 8.7, 1.35, 0.42, 0, 0.9], 'other sofa': [8.7, 10.53, 0.42, 1.33, 0, 0.9], planter: [9.7, 7.5, 1.0, 0.16, 0, 0.8] },
    discs: { table: [10.55, 10.6, 0.42, 0, 0.45], pouf: [11.45, 11.15, 0.23, 0, 0.38], 'hall table': [7.45, 9.5, 0.34, 0, 0.9], 'lamp base': [11.95, 9.6, 0.15, 0, 0.09], 'lamp stem': [11.95, 9.6, 0.02, 0, 1.7] },
    things: {
      sofas: { spot: 'seat1', does: 'sit', label: 'Relax on the sofa', boxes: [[8.55, 11.25, 0, 0.9, 8.28, 9.12], [8.28, 9.12, 0, 0.9, 9.2, 11.86], [11.22, 11.68, 0, 0.4, 10.92, 11.38]], tag: [9.9, 1.0, 8.7] },
      lamp: { spot: 'lamp', does: 'lamp', lamp: 'room', boxes: [[11.75, 12.15, 1.3, 1.75, 9.4, 9.8], [11.9, 12.0, 0, 1.3, 9.55, 9.65]], tag: [11.95, 1.8, 9.6] },
    },
    lamps: { room: 'lounge lamp' },
  },
  meeting: {
    side: 'open', origin: [0, 0], box: [12.2, 16.32, 6.95, 11.9], door: [12.7, 6.95],
    joins: [['door', 'x', 12.7]],
    nodes: { in: [12.7, 7.8], one: [13.85, 7.8], two: [14.95, 7.8], corner: [15.78, 7.8], east: [15.78, 8.5], west: [12.7, 8.6], south: [12.7, 10.95], five: [13.55, 10.95], six: [14.42, 10.95], seven: [15.29, 10.95] },
    edges: [['in', 'one'], ['one', 'two'], ['two', 'corner'], ['corner', 'east'], ['in', 'west'], ['west', 'south'], ['south', 'five'], ['five', 'six'], ['six', 'seven']],
    spots: Object.fromEntries([['one', 13.85, 8.52, 0.1], ['two', 14.95, 8.52, -0.1], ['west', 13.18, 9.4, E], ['east', 15.72, 9.4, -0.75], ['five', 13.55, 10.28, 2.5], ['six', 14.42, 10.28, 3.1], ['seven', 15.29, 10.28, -2.5]].map(([node, x, z, yaw], i) =>
      [`seat${i + 1}`, { node, at: [x, SEAT, z], yaw, pose: 'work', act: 'meet', settle: 1.4, says: ['Walking to the meeting room', 'In a meeting'] }])),
    solids: { table: [14.42, 9.4, 0.95, 0.5, 0, 0.76], board: [14.4, 7.03, 0.9, 0.05, 0.3, 1.2] },
    discs: Object.fromEntries([[13.85, 8.52], [14.95, 8.52], [13.18, 9.4], [15.72, 9.4], [13.55, 10.28], [14.42, 10.28], [15.29, 10.28]].map(([x, z], i) => [`stool ${i + 1}`, [x, z, 0.19, 0, 0.5]])),
    things: {
      table: { spot: 'seat1', does: 'sit', label: 'Sit at the meeting table', boxes: [[13.45, 15.4, 0, 0.8, 8.85, 9.95]], tag: [14.42, 0.95, 9.4] },
      board: { does: 'workflow', label: 'Workflow board', boxes: [[13.5, 15.3, 0.4, 1.2, 6.98, 7.1]], tag: [14.4, 1.28, 7.03] },
    },
    lamps: { room: 'meeting lights' },
  },
  gym: {
    side: 'open', origin: [0, 0], box: [16.4, 21.28, 6.95, 11.9], door: [17.45, 6.95],
    joins: [['door', 'x', 17.45]],
    nodes: { in: [17.45, 7.8], aisle: [17.45, 8.5], run: [18.85, 8.5], row: [19.5, 8.75], bells: [20.6, 7.94], rack: [20.6, 8.8], seat: [17.45, 9.3], press: [17.45, 10.3] },
    edges: [['in', 'aisle'], ['aisle', 'run'], ['run', 'row'], ['row', 'rack'], ['rack', 'bells'], ['aisle', 'seat'], ['seat', 'press']],
    spots: {
      run: { node: 'run', at: [18.85, 0.14, 7.62], yaw: E, pose: 'perch', act: 'run', settle: 1.2, says: ['Walking to the gym', 'Running on the treadmill'] },
      row: { node: 'row', at: [19.5, lounge(0.3), 9.82], yaw: 0, pose: 'lounge', act: 'row', settle: 1.4, says: ['Walking to the gym', 'Rowing'] },
      squat: { node: 'rack', at: [20.6, 0.05, 9.95], yaw: 0, pose: 'perch', act: 'squat', settle: 1.2, says: ['Walking to the gym', 'Squatting at the rack'] },
      curl: { node: 'bells', yaw: 0, pose: 'stand', act: 'curl', settle: 0.6, says: ['Walking to the gym', 'Lifting dumbbells'] },
      press: { node: 'press', at: [18.3, 0.36, 10.35], yaw: -E, pose: 'bench', act: 'bench', settle: 1.8, says: ['Walking to the gym', 'Bench pressing'] },
      seat1: { node: 'seat', at: [16.82, lounge(0.4), 9.0], yaw: E, pose: 'lounge', settle: 1.3, says: ['Walking to the gym', 'Resting between sets'] },
      seat2: { node: 'press', at: [16.82, lounge(0.4), 9.85], yaw: E - 0.1, pose: 'lounge', settle: 1.3, says: ['Walking to the gym', 'Resting between sets'] },
    },
    solids: { treadmill: [18.95, 7.62, 0.72, 0.33, 0, 0.9], 'rowing machine': [19.5, 10.2, 0.2, 0.8, 0, 0.55], bench: [18.3, 10.4, 0.19, 0.62, 0, 0.36], 'bench rack': [18.3, 9.78, 0.42, 0.05, 0, 0.85], rack: [20.6, 10.42, 0.56, 0.1, 0, 1.3], dumbbells: [20.6, 7.32, 0.5, 0.2, 0, 0.75], 'rest bench': [16.78, 9.42, 0.19, 0.85, 0, 0.4] },
    discs: { cooler: [16.78, 11.45, 0.15, 0, 0.95], ball: [18.3, 11.55, 0.24, 0, 0.48], light: [17.4, 11.75, 0.1, 0, 1.6], 'other light': [21.1, 11.75, 0.1, 0, 1.6] },
    things: {
      treadmill: { spot: 'run', does: 'train', label: 'Run on the treadmill', boxes: [[18.2, 19.7, 0, 0.9, 7.28, 7.96]], tag: [18.95, 1.0, 7.62] },
      rower: { spot: 'row', does: 'train', label: 'Use the rowing machine', boxes: [[19.28, 19.72, 0, 0.55, 9.4, 11.0]], tag: [19.5, 0.68, 10.3] },
      rack: { spot: 'squat', does: 'train', label: 'Squat at the rack', boxes: [[20.0, 21.2, 0, 1.3, 10.25, 10.6]], tag: [20.6, 1.4, 10.42] },
      dumbbells: { spot: 'curl', does: 'train', label: 'Lift dumbbells', boxes: [[20.1, 21.1, 0, 0.75, 7.1, 7.55]], tag: [20.6, 0.85, 7.32] },
      bench: { spot: 'press', does: 'train', label: 'Use the bench press', boxes: [[17.7, 18.9, 0, 0.9, 9.7, 11.05]], tag: [18.3, 1.0, 10.2] },
      seats: { spot: 'seat1', does: 'sit', label: 'Rest on the bench', boxes: [[16.55, 17.0, 0, 0.42, 8.5, 10.3]], tag: [16.8, 0.5, 9.42] },
    },
    lamps: { room: 'gym lights' },
  },
  /* Garden: the deck by the glass, and a path in a ring round a circle of seats and a fire.
     The path belongs to nobody. Each corner off it is walked by one resident at a time. */
  garden: {
    side: 'open', origin: [0, 0], box: [6.62, 21.28, 11.98, 25.49], door: [6.55, 16.4],
    joins: [['door', 'z', 16.4]],
    ring: {
      corners: [[7.5, 16.4], [7.5, 23], [17.5, 23], [17.5, 16.4]],
      off: [['door', [7.5, 16.4]], ['deck', [7.5, 16.4]], ['bed', [14.55, 16.4]], ['west', [7.5, 19.7]], ['top', [12.6, 16.4]], ['tree', [17.5, 16.4]], ['beds', [17.5, 18.75]], ['sky', [17.5, 19.6]], ['tea1', [17.5, 21.4]], ['tea2', [17.5, 22.35]]],
    },
    nodes: {
      deck: [7.5, 13.7], one: [9.2, 13.6], two: [10.1, 13.6], way: [12.2, 13.35], pond: [12.2, 13.98], bed: [14.55, 13.4],
      west: [10.4, 19.7, 'fire'], top: [12.6, 17.5, 'fire'], ...each(FIRE.ring, (a) => [`ring${a}`, [...round(a, 0.85), 'fire']]),
      tree: [18.0, 14.9, 'tree'], three: [18.45, 14.1, 'tree'], four: [19.35, 14.1, 'tree'], beds: [15.7, 18.75, 'beds'], sky: [19.2, 19.6, 'sky'], tea1: [18.95, 21.4, 'tea'], tea2: [18.3, 22.35, 'tea'],
    },
    edges: [['deck', 'one'], ['one', 'two'], ['two', 'way'], ['way', 'pond'], ['way', 'bed'], ['west', 'ring180'], ['top', 'ring270'], ...FIRE.ring.map((a, i) => [`ring${a}`, `ring${FIRE.ring[(i + 1) % FIRE.ring.length]}`]), ['tree', 'three'], ['three', 'four']],
    spots: {
      seat1: { node: 'one', at: [9.2, lounge(0.4), 12.74], yaw: 0.1, pose: 'lounge', settle: 1.4, says: ['Walking to the garden', 'Sitting in the garden'] },
      seat2: { node: 'two', at: [10.1, lounge(0.4), 12.74], yaw: -0.1, pose: 'lounge', settle: 1.4, says: ['Walking to the garden', 'Sitting in the garden'] },
      seat3: { node: 'three', at: [18.45, lounge(0.4), 13.24], yaw: 0.1, pose: 'lounge', settle: 1.4, says: ['Walking to the cherry tree', 'Sitting under the cherry tree'] },
      seat4: { node: 'four', at: [19.35, lounge(0.4), 13.24], yaw: -0.1, pose: 'lounge', settle: 1.4, says: ['Walking to the cherry tree', 'Sitting under the cherry tree'] },
      pond: { node: 'pond', yaw: 0.3, pose: 'stand', act: 'look', settle: 0.6, says: ['Walking to the pond', 'Watching the pond'] },
      flowers: { node: 'bed', yaw: 0, pose: 'stand', act: 'water', reach: 1.2, settle: 0.6, says: ['Walking to the flower bed', 'Watering the flowers'] },
      herbs: { node: 'beds', yaw: E, pose: 'stand', act: 'tend', reach: 1.6, lift: 0.6, settle: 0.6, says: ['Walking to the vegetable bed', 'Tending the vegetables'] },
      stars: { node: 'sky', yaw: 0.75, pose: 'stand', act: 'look', settle: 0.6, says: ['Walking to the telescope', 'Looking through the telescope'] },
      tea1: { node: 'tea1', at: [19.75, SEAT, 21.5], yaw: 0, pose: 'work', act: 'sip', settle: 1.4, says: ['Walking to the tea table', 'Having tea in the garden'] },
      tea2: { node: 'tea2', at: [19.02, SEAT, 22.35], yaw: E, pose: 'work', act: 'sip', settle: 1.4, says: ['Walking to the tea table', 'Having tea in the garden'] },
      ...each(FIRE.seats, (a, i) => { const [x, z] = round(a, FIRE.r); return [`fire${i + 1}`, { node: `ring${a}`, at: [x, lounge(0.36), z], yaw: Math.atan2(FIRE.x - x, FIRE.z - z), pose: 'lounge', settle: 1.3, says: ['Walking to the fire', 'Sitting by the fire'] }]; }),
    },
    solids: { bench: [9.65, 12.66, 0.95, 0.3, 0, 0.85], 'flower bed': [15.42, 13.5, 0.38, 0.8, 0, 0.35], 'cherry bench': [18.9, 13.16, 0.95, 0.3, 0, 0.85], 'vegetable bed': [15.7, 17.85, 0.8, 0.36, 0, 0.35] },
    discs: {
      pond: [12.2, 14.92, 0.62, 0, 0.08], tree: [15.55, 15.05, 0.12, 0, 1.6], stones: [13.1, 14.5, 0.16, 0, 0.2], cherry: [20.45, 13.7, 0.12, 0, 1.6], telescope: [19.85, 20.05, 0.28, 0, 0.8], fire: [FIRE.x, FIRE.z, 0.3, 0, 0.34],
      'tea table': [19.75, 22.35, 0.34, 0, 0.76], 'tea stool 1': [19.75, 21.5, 0.18, 0, 0.5], 'tea stool 2': [19.02, 22.35, 0.18, 0, 0.5],
      ...each(FIRE.seats, (a, i) => [`fire seat ${i + 1}`, [...round(a, FIRE.r), 0.22, 0, 0.36]]), ...each(LANTERNS, ([x, z], i) => [`path light ${i + 1}`, [x, z, 0.05, 0, 0.34]]),
    },
    things: {
      bench: { spot: 'seat1', does: 'sit', label: 'Sit in the garden', boxes: [[8.7, 10.6, 0, 0.85, 12.36, 12.96]], tag: [9.65, 0.95, 12.6] },
      pond: { spot: 'pond', does: 'use', label: 'Watch the pond', boxes: [[11.45, 12.95, 0, 0.12, 14.2, 15.25]], tag: [12.2, 0.3, 14.7] },
      flowers: { spot: 'flowers', does: 'use', label: 'Water the flowers', boxes: [[15.04, 15.8, 0, 0.6, 12.7, 14.3]], tag: [15.42, 0.75, 13.5] },
      cherry: { spot: 'seat3', does: 'sit', label: 'Sit under the cherry tree', boxes: [[17.95, 19.85, 0, 0.85, 12.86, 13.46], [20.25, 20.65, 0, 1.6, 13.5, 13.9]], tag: [18.9, 0.95, 13.1] },
      fire: { spot: 'fire1', does: 'sit', label: 'Sit by the fire', boxes: [[12.25, 12.95, 0, 0.6, 19.35, 20.05]], tag: [12.6, 0.8, 19.7] },
      vegetables: { spot: 'herbs', does: 'use', label: 'Tend the vegetables', boxes: [[14.9, 16.5, 0, 0.7, 17.49, 18.21]], tag: [15.7, 0.8, 17.85] },
      telescope: { spot: 'stars', does: 'use', label: 'Look through the telescope', boxes: [[19.5, 20.2, 0, 1.25, 19.7, 20.4]], tag: [19.85, 1.3, 20.05] },
      tea: { spot: 'tea1', does: 'sit', label: 'Have tea in the garden', boxes: [[19.41, 20.09, 0, 0.9, 22.01, 22.69], [19.55, 19.95, 0, 0.52, 21.3, 21.7], [18.82, 19.22, 0, 0.52, 22.15, 22.55]], tag: [19.75, 0.95, 22.35] },
    },
    lamps: { room: 'garden lights' },
  },
};
export const SHARED = { lounge: 'Lounge', kitchen: 'Kitchen', meeting: 'Meeting room', gym: 'Gym', garden: 'Garden' };
