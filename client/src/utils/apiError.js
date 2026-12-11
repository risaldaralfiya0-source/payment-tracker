// Turn API/validation errors into a single user-friendly message.
export function getApiError(err, fallback = 'Something went wrong. Please try again.') {
  const data = err?.response?.data;

  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors[0].message;
  }

  if (data?.message) return data.message;

  if (err?.code === 'ERR_NETWORK' || err?.message === 'Network Error') {
    return 'Cannot reach the server. Make sure the backend is running and try again.';
  }

  return fallback;
}
