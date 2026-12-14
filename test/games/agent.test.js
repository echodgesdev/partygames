import { eq, test } from '../harness.js';
import agent from '../../js/games/agent.js';

test('agent: a guest with no mission is a problem', () => {
  eq(agent.validateGuests({}, [{ name: 'Ann', key: 'AAA', secret: '' }, { name: 'Bob', key: 'BBB', secret: 'Find the cake' }]), ['Ann has no mission yet.']);
});

test('agent: every guest with a mission is fine', () => {
  eq(agent.validateGuests({}, [{ name: 'Ann', key: 'AAA', secret: 'Hide a spoon' }]), []);
  eq(agent.validateGuests({}, []), []);
});
