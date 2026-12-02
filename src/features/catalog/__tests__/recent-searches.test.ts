import { withRecent } from '../recent-searches';

// Remonté avant les imports par Jest.
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));

describe('recherches récentes', () => {
  it('met la dernière en tête, sans doublon, 6 au plus', () => {
    expect(withRecent(['A12', 'iPhone 15'], 'iphone 15')).toEqual(['iphone 15', 'A12']);
    expect(withRecent(['a', 'b', 'c', 'd', 'e', 'f'], 'Redmi Note 13')).toHaveLength(6);
    expect(withRecent(['A12'], ' x ')).toEqual(['A12']);
  });
});
