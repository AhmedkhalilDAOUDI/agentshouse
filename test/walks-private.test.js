import test from 'node:test';
import { ROSTER } from '../src/roster.js';
import { walkEverywhere } from './helpers.js';

const owned = (id) => ROSTER.some((who) => who.id === id);
test('nobody touches furniture or walls on any walk in the private rooms, at either pace', () => walkEverywhere((id) => owned(id)));
