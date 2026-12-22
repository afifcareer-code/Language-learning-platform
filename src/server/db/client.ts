export interface DbHandle {
  close: () => Promise<void>;
}

export function getDb(): DbHandle {
  return {
    async close() {},
  };
}
