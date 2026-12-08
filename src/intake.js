const env = import.meta.env;

export const intake = {
  apiUrl: '/api/applications',
  operator: env.VITE_OPERATOR_NAME || '',
  contact: '054-444-8271',
  retention: env.VITE_RETENTION_PERIOD || '',
  testOnly: env.VITE_STAGE_DEMO === 'true',
};

intake.enabled = env.VITE_INTAKE_ENABLED === 'true' &&
  (intake.testOnly || Boolean(intake.apiUrl && intake.operator && intake.contact && intake.retention));

export async function createApplication(data) {
  if (!intake.enabled) throw new Error('온라인 접수 준비 중입니다.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(intake.apiUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(data),
      signal: controller.signal,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.ok !== true || !result.id) {
      throw new Error(result.error || '접수를 저장하지 못했습니다. 다시 시도해 주세요.');
    }
    return result.id;
  } finally {
    clearTimeout(timeout);
  }
}
