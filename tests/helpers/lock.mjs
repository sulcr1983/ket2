/**
 * Test-only single-writer lock abstraction.
 * Browser implementation will use navigator.locks; Node tests use this reference
 * to verify the read-only/takeover protocol. This is not production code.
 */
export function createSingleWriterLock() {
  let owner = null;
  const waiters = [];

  function grantNext() {
    if (owner || !waiters.length) return;
    const w = waiters.shift();
    owner = w.tabId;
    w.resolve({ granted: true, owner });
  }

  return {
    async acquire(tabId, { takeover = false } = {}) {
      if (!owner) {
        owner = tabId;
        return { granted: true, owner };
      }
      if (owner === tabId) return { granted: true, owner };
      if (!takeover) return { granted: false, owner, reason: 'read-only' };
      return { granted: false, owner, reason: 'takeover-requires-release' };
    },
    wait(tabId) {
      return new Promise((resolve) => {
        waiters.push({ tabId, resolve });
      }).then((res) => {
        owner = tabId;
        return res;
      });
    },
    release(tabId) {
      if (owner !== tabId) return false;
      owner = null;
      grantNext();
      return true;
    },
    get owner() { return owner; },
    get waiting() { return waiters.map((w) => w.tabId); },
  };
}
