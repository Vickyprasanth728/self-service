export const roundMoney = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return 0;
  }
  return Math.round(amount * 100) / 100;
};

export const sumAllocatedAmount = (allocatedItems) =>
  roundMoney(
    (Array.isArray(allocatedItems) ? allocatedItems : []).reduce(
      (sum, item) => sum + roundMoney(item?.amount),
      0
    )
  );
