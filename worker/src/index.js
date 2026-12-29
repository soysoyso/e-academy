const ALLOWED_ORIGINS = new Set([
  'https://pangramon-academy.pages.dev',
  'https://godlovesu.me',
  'https://www.godlovesu.me',
]);
const TYPES = new Set(['상담', '레벨테스트', '설명회']);

function response(body, status = 200, origin) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...(ALLOWED_ORIGINS.has(origin) ? { 'access-control-allow-origin': origin } : {}),
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'vary': 'Origin',
    },
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin');
    if (!ALLOWED_ORIGINS.has(origin)) return response({ error: '허용되지 않은 요청입니다.' }, 403);
    if (request.method === 'OPTIONS') return response({}, 204, origin);
    if (request.method !== 'POST') return response({ error: '지원하지 않는 요청입니다.' }, 405, origin);
    if (new URL(request.url).pathname !== '/api/applications') return response({ error: '경로를 찾을 수 없습니다.' }, 404, origin);
    if (!env.GOOGLE_SCRIPT_URL || !env.INTAKE_SECRET) return response({ error: '접수 기능이 준비되지 않았습니다.' }, 503, origin);
    if (Number(request.headers.get('content-length') || 0) > 8192) return response({ error: '입력 내용이 너무 깁니다.' }, 413, origin);

    let data;
    try { data = await request.json(); } catch { return response({ error: '입력 형식을 확인해 주세요.' }, 400, origin); }
    const name = String(data.name || '').trim();
    const digits = String(data.phone || '').replace(/\D/g, '');
    const grade = String(data.grade || '').trim();
    const slot = String(data.slot || '').trim();
    const note = String(data.note || '').trim();
    if (data.website) return response({ error: '요청을 처리할 수 없습니다.' }, 400, origin);
    if (!TYPES.has(data.type) || name.length < 2 || name.length > 40 ||
        !/^01[016789]\d{7,8}$/.test(digits) || grade.length > 30 || !grade ||
        note.length > 500 || slot.length > 100 || data.consent !== true ||
        (data.type !== '상담' && !slot)) {
      return response({ error: '필수 입력과 동의 내용을 확인해 주세요.' }, 400, origin);
    }

    try {
      const upstream = await fetch(env.GOOGLE_SCRIPT_URL, {
        method: 'POST',
        headers: { 'content-type': 'text/plain; charset=utf-8' },
        body: JSON.stringify({
          secret: env.INTAKE_SECRET, type: data.type, name, phone: digits,
          grade, slot: data.type === '상담' ? '' : slot,
          note, consent: true, marketing: data.marketing === true,
        }),
        redirect: 'follow',
      });
      if (!upstream.ok) throw new Error(`upstream ${upstream.status}`);
      const result = await upstream.json();
      if (result.ok !== true || !result.id) throw new Error('invalid upstream result');
      return response({ ok: true, id: result.id }, 200, origin);
    } catch (error) {
      console.error('Intake write failed', error);
      return response({ error: '접수를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' }, 502, origin);
    }
  },
};
