function sendError(res, error, context) {
  if (res.headersSent) return;

  if (error?.code === 'INVALID_USER_ID') {
    return res.status(400).json({ status: 'error', code: 'INVALID_USER_ID', message: 'user_id 不合法' });
  }

  const status = Number.isInteger(error?.status) ? error.status : 500;
  if (status >= 500) {
    console.error(context || 'API error:', error);
    return res.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: '服务器内部错误' });
  }

  res.status(status).json({
    status: 'error',
    code: error?.code || 'INVALID_REQUEST',
    message: typeof error?.message === 'string' ? error.message : '请求无效'
  });
}

module.exports = { sendError };
