(function () {
  const url = 'https://iorezlnnzfppdjbissgz.supabase.co';
  const anonKey = 'sb_publishable_n-WoYEuUgBMbI20o2m_8QQ_WeCNGErs';

  async function errorFrom(response) {
    const text = await response.text();
    try {
      const body = JSON.parse(text);
      return new Error(body.msg || body.message || body.error_description || body.error || text);
    } catch {
      return new Error(text || `Supabase returned ${response.status}`);
    }
  }

  function headers(token, extra = {}) {
    return {
      apikey: anonKey,
      Authorization: `Bearer ${token || anonKey}`,
      Accept: 'application/json',
      ...extra
    };
  }

  async function getUser(token) {
    const response = await fetch(`${url}/auth/v1/user`, { headers: headers(token) });
    if (!response.ok) throw await errorFrom(response);
    return response.json();
  }

  async function signIn(email, password) {
    const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: headers('', { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ email, password })
    });
    if (!response.ok) throw await errorFrom(response);
    const session = await response.json();
    return { ...session, user: await getUser(session.access_token) };
  }

  async function signUp(email, password, userData = {}) {
    const response = await fetch(`${url}/auth/v1/signup`, {
      method: 'POST',
      headers: headers('', { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ email, password, data: userData })
    });
    if (!response.ok) throw await errorFrom(response);
    return response.json();
  }

  window.DanjuldeSupabase = {
    url,
    headers,
    errorFrom,
    getUser,
    signIn,
    signUp
  };
})();
