import { auth } from './firebase';
import { classifyGoogleEmailDomain } from './utils';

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

export async function verifyGoogleEmail(
  rawEmail: string
): Promise<{ valid: boolean; reason?: string }> {
  const email = String(rawEmail || '').trim().toLowerCase();
  const classification = classifyGoogleEmailDomain(email);

  if (classification === 'invalid-format') {
    return { valid: false, reason: 'Please enter a valid email address.' };
  }
  if (classification === 'google-direct') {
    return { valid: true };
  }
  if (classification === 'non-google') {
    return {
      valid: false,
      reason: 'Only @gmail.com, @googlemail.com, or Google custom domain emails are allowed.',
    };
  }

  const domain = email.split('@')[1] || '';

  if (auth.currentUser) {
    try {
      const headers = await getBearerHeaders();
      const resp = await fetch('/api/email/verify-google', {
        method: 'POST',
        headers,
        body: JSON.stringify({ email }),
      });
      const data = (await resp.json()) as { valid?: boolean; reason?: string; error?: string };
      if (!resp.ok) {
        return {
          valid: false,
          reason: data.reason || data.error || 'Unable to verify Google custom domain.',
        };
      }
      return {
        valid: Boolean(data.valid),
        reason: data.reason,
      };
    } catch {
      return {
        valid: false,
        reason: 'Could not verify whether this custom domain uses Google mail.',
      };
    }
  }

  // Preview mode fallback (unauthenticated) via Google Public DNS-over-HTTPS
  try {
    const dohResp = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`
    );
    if (!dohResp.ok) {
      return {
        valid: false,
        reason: `Could not verify ${domain} as a Google Workspace mail domain.`,
      };
    }
    const dohData = (await dohResp.json()) as {
      Answer?: Array<{ data?: string }>;
    };
    const answers = dohData.Answer || [];
    const hasGoogleMx = answers.some((ans) => {
      const parts = String(ans.data || '').trim().split(/\s+/);
      const host = (parts[parts.length - 1] || '').toLowerCase().replace(/\.$/, '');
      return (
        host === 'google.com' ||
        host === 'googlemail.com' ||
        host.endsWith('.google.com') ||
        host.endsWith('.googlemail.com') ||
        host.endsWith('.gmail.com')
      );
    });
    if (hasGoogleMx) {
      return { valid: true };
    }
    return {
      valid: false,
      reason: `${domain} does not use Google mail servers. Use Gmail, Googlemail, or a Google Workspace email.`,
    };
  } catch {
    return {
      valid: false,
      reason: 'Could not verify whether this custom domain uses Google mail.',
    };
  }
}
