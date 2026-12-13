export const installTokenRevocationStore = (model) => {
  const records = new Map();

  model.exists = async ({ tokenHash }) => (
    records.has(tokenHash) ? { _id: tokenHash } : null
  );
  model.updateOne = async (filter, update) => {
    if (!records.has(filter.tokenHash)) {
      records.set(filter.tokenHash, update.$setOnInsert?.expiresAt);
    }
    return { acknowledged: true };
  };

  return records;
};
