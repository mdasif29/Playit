const AppError = require('../utils/AppError');
const { notFound, errorHandler } = require('../middleware/errorMiddleware');

function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('Global Error Middleware', () => {
  test('notFound forwards a 404 AppError', () => {
    const next = jest.fn();
    notFound({ originalUrl: '/api/unknown' }, {}, next);

    const passedError = next.mock.calls[0][0];
    expect(passedError).toBeInstanceOf(AppError);
    expect(passedError.statusCode).toBe(404);
  });

  test('handles CastError (invalid ObjectId) as 400', () => {
    const res = createMockRes();
    errorHandler({ name: 'CastError', path: '_id' }, {}, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Invalid _id format',
    });
  });

  test('handles duplicate email (11000) as 409', () => {
    const res = createMockRes();
    errorHandler({ code: 11000, keyPattern: { email: 1 } }, {}, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'An account with this email already exists',
    });
  });

  test('handles duplicate join request (11000) as 409', () => {
    const res = createMockRes();
    errorHandler({ code: 11000, keyPattern: { game: 1, user: 1 } }, {}, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'You have already sent a join request for this game',
    });
  });

  test('handles Mongoose ValidationError as 400', () => {
    const res = createMockRes();
    errorHandler(
      {
        name: 'ValidationError',
        errors: {
          title: { message: 'Title is required' },
        },
      },
      {},
      res,
      jest.fn()
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Title is required',
    });
  });

  test('handles JWT errors as 401', () => {
    const res = createMockRes();
    errorHandler({ name: 'JsonWebTokenError' }, {}, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Invalid authentication token',
    });
  });
});
