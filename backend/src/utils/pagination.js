function parsePagination(query) {
  const page = Number(query.page ?? 1);
  const requestedLimit = Number(query.limit ?? 20);

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(requestedLimit) ||
    requestedLimit < 1
  ) {
    return null;
  }

  const limit = Math.min(requestedLimit, 100);
  const skip = (page - 1) * limit;

  if (!Number.isSafeInteger(skip)) {
    return null;
  }

  return { page, limit, skip };
}

module.exports = parsePagination;
