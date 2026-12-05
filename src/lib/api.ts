import { auth } from './firebase';

async function getBearerHeaders(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in to perform this action.');
  }
  const idToken = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
}

export async function draftItemWithAI(payload: {
  itemType: 'Project' | 'Task';
  existingTitle?: string;
  notes?: string;
}): Promise<{ title: string; description: string }> {
  const headers = await getBearerHeaders();
  const resp = await fetch('/api/ai/draft', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await resp.json()) as { title?: string; description?: string; error?: string };
  if (!resp.ok) {
    throw new Error(data.error || 'AI drafting request failed.');
  }
  return {
    title: data.title || '',
    description: data.description || '',
  };
}

export async function triageEmailWithAI(payload: {
  sender: string;
  subject: string;
  body: string;
}): Promise<{
  title: string;
  proposedSummary: string;
  urgency: 'Normal' | 'High' | 'Urgent';
  suggestedDeadline: string;
}> {
  const headers = await getBearerHeaders();
  const resp = await fetch('/api/ai/triage-email', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await resp.json()) as {
    title?: string;
    proposedSummary?: string;
    urgency?: 'Normal' | 'High' | 'Urgent';
    suggestedDeadline?: string;
    error?: string;
  };
  if (!resp.ok) {
    throw new Error(data.error || 'AI email triage request failed.');
  }
  return {
    title: data.title || payload.subject,
    proposedSummary: data.proposedSummary || '',
    urgency: data.urgency || 'Normal',
    suggestedDeadline: data.suggestedDeadline || '',
  };
}

export async function dispatchAppsScriptEmailRelay(payload: {
  webAppUrl: string;
  secretKey: string;
  senderName: string;
  to: string;
  subject: string;
  body: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const headers = await getBearerHeaders();
    const resp = await fetch('/api/email/send', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = (await resp.json()) as { ok?: boolean; error?: string };
    if (!resp.ok || data.ok === false) {
      return { ok: false, error: data.error || `HTTP ${resp.status}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error during email dispatch.',
    };
  }
}
