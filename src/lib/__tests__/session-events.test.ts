import { isSessionRevokedError, onSessionRevoked, reportIfSessionRevoked } from '../session-events';

describe('session-events', () => {
  it('reconnaît la réponse du serveur pour une session révoquée', () => {
    expect(isSessionRevokedError({ code: 'PT401', message: 'GH_SESSION_REVOKED' })).toBe(true);
    expect(isSessionRevokedError({ message: 'GH_SESSION_REVOKED' })).toBe(true);
    expect(isSessionRevokedError({ code: '42501', message: 'GH_FORBIDDEN' })).toBe(false);
    expect(isSessionRevokedError(null)).toBe(false);
  });

  it('prévient les abonnés uniquement pour une session révoquée', () => {
    const listener = jest.fn();
    const unsubscribe = onSessionRevoked(listener);
    reportIfSessionRevoked({ message: 'GH_STOCK_INSUFFICIENT' });
    expect(listener).not.toHaveBeenCalled();
    reportIfSessionRevoked({ code: 'PT401', message: 'GH_SESSION_REVOKED' });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    reportIfSessionRevoked({ message: 'GH_SESSION_REVOKED' });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
