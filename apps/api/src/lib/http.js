function asyncHandler(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

function sendError(response, status, message, details) {
  response.status(status).json({
    error: {
      message,
      details,
    },
  });
}

module.exports = {
  asyncHandler,
  sendError,
};
