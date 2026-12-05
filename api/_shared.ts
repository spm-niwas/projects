import dns from 'dns/promises';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';

export interface ApiReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ApiRes {
  status: (code: number) => ApiRes;
  json: (payload: unknown) => unknown;
}

interface FirebaseConfigFile {
  apiKey?: string;
  projectId?: string;
}

function resolveFirebaseApiKey(): string {
  if (process.env.FIREBASE_API_KEY) {
    return process.env.FIREBASE_API_KEY.trim();
  }

  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.join(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(currentDir, '../firebase-applet-config.json'),
    path.resolve(currentDir, 'firebase-applet-config.json'),
  ];

  for (const cfgPath of candidates) {
    try {
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as FirebaseConfigFile;
        if (parsed.apiKey) return parsed.apiKey;
      }
    } catch {
      // try next candidate
    }
  }
  return '';
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonBody(rawBody: unknown): Record<string, unknown> {
  if (!rawBody) return {};
  if (typeof rawBody === 'string') {
    try {
      return JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof rawBody === 'object') {
    return rawBody as Record<string, unknown>;
  }
  return {};
}

async function verifyFirebaseUser(
  req: ApiReq,
  res: ApiRes
): Promise<{ uid: string; email: string } | null> {
  const rawAuth = req.headers.authorization || req.headers.Authorization || '';
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] || '' : rawAuth;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = match ? match[1].trim() : '';

  if (!idToken) {
    res.status(401).json({ error: 'Authentication token is required.' });
    return null;
  }

  const firebaseApiKey = resolveFirebaseApiKey();
  if (!firebaseApiKey) {
    res.status(500).json({ error: 'Firebase API key is not configured on the server.' });
    return null;
  }

  try {
    const lookupResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!lookupResp.ok) {
      res.status(401).json({ error: 'Invalid or expired authentication session.' });
      return null;
    }

    const lookupData = (await lookupResp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };

    const user = lookupData.users?.[0];
    if (!user || !user.localId || !user.email || !user.emailVerified) {
      res.status(403).json({ error: 'Verified Google Workspace or Gmail account required.' });
      return null;
    }

    return {
      uid: user.localId,
      email: user.email.toLowerCase(),
    };
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(401).json({ error: 'Unable to verify authentication session.' });
    return null;
  }
}

function isAllowedAppsScriptUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname === 'script.google.com' ||
      parsed.hostname === 'script.googleusercontent.com'
    );
  } catch {
    return false;
  }
}

export async function handleHealth(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }
  res.status(200).json({ ok: true, service: 'niwas-projects' });
}

export async function handleAiDraft(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const user = await verifyFirebaseUser(req, res);
  if (!user) return;

  try {
    const body = parseJsonBody(req.body);
    const rawNotes = typeof body.notes === 'string' ? body.notes.trim() : '';
    const itemType = body.itemType === 'Project' ? 'Project' : 'Task';
    const existingTitle = typeof body.existingTitle === 'string' ? body.existingTitle.trim() : '';

    if (!rawNotes && !existingTitle) {
      res.status(400).json({ error: 'Provide a rough title or notes to draft with AI.' });
      return;
    }

    const ai = getGenAIClient();
    const prompt = [
      `Draft a crisp, institutional ${itemType} title and scope description for Dr. Syama Prasad Mookerjee National Institute of Water and Sanitation (SPM-NIWAS).`,
      existingTitle ? `Working Title: ${existingTitle}` : '',
      rawNotes ? `Notes / Context: ${rawNotes.slice(0, 3000)}` : '',
      'Keep the description strictly under 45 words, clear, action-oriented, and formal.',
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You assist officers at SPM-NIWAS in drafting concise project and task records. Return clean JSON matching the schema.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: 'A formal, concise title under 14 words.',
            },
            description: {
              type: Type.STRING,
              description: 'Scope and deliverables strictly under 45 words.',
            },
          },
          required: ['title', 'description'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      title?: string;
      description?: string;
    };

    res.status(200).json({
      title: (parsed.title || existingTitle || '').trim(),
      description: (parsed.description || '').trim(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI drafting failed.';
    console.error('POST /api/ai/draft error:', msg);
    res.status(502).json({ error: msg });
  }
}

export async function handleAiTriageEmail(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const user = await verifyFirebaseUser(req, res);
  if (!user) return;

  try {
    const body = parseJsonBody(req.body);
    const sender = typeof body.sender === 'string' ? body.sender.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const bodyText = typeof body.body === 'string' ? body.body.trim() : '';
    const referenceDate = new Date().toISOString().slice(0, 10);

    if (!sender || !subject || !bodyText) {
      res.status(400).json({ error: 'Sender, subject, and email content are required.' });
      return;
    }

    const ai = getGenAIClient();
    const prompt = [
      `Today's date is ${referenceDate}.`,
      'Analyze this official correspondence received by SPM-NIWAS and extract a structured actionable task proposal.',
      `From: ${sender.slice(0, 180)}`,
      `Subject: ${subject.slice(0, 240)}`,
      `Email Body:\n${bodyText.slice(0, 8000)}`,
    ].join('\n\n');

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an executive triage assistant for SPM-NIWAS. Extract one actionable task title, a concise 1-2 sentence action summary, urgency (Normal, High, or Urgent), and a YYYY-MM-DD deadline (defaulting to 7 days from today if none is stated).',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: 'Actionable task title suitable for SPM-NIWAS portal.',
            },
            proposedSummary: {
              type: Type.STRING,
              description: 'Concise 1-2 sentence summary of required action and deliverables.',
            },
            urgency: {
              type: Type.STRING,
              description: 'Must be exactly one of: Normal, High, Urgent.',
            },
            suggestedDeadline: {
              type: Type.STRING,
              description: 'Target deadline in YYYY-MM-DD format.',
            },
          },
          required: ['title', 'proposedSummary', 'urgency', 'suggestedDeadline'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      title?: string;
      proposedSummary?: string;
      urgency?: string;
      suggestedDeadline?: string;
    };

    const validUrgency =
      parsed.urgency === 'Urgent' || parsed.urgency === 'High' ? parsed.urgency : 'Normal';
    const validDeadline = /^\d{4}-\d{2}-\d{2}$/.test(parsed.suggestedDeadline || '')
      ? (parsed.suggestedDeadline as string)
      : '';

    res.status(200).json({
      title: (parsed.title || subject).trim().slice(0, 220),
      proposedSummary: (parsed.proposedSummary || bodyText).trim().slice(0, 1000),
      urgency: validUrgency,
      suggestedDeadline: validDeadline,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI email triage failed.';
    console.error('POST /api/ai/triage-email error:', msg);
    res.status(502).json({ error: msg });
  }
}

export async function handleEmailSend(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed.' });
    return;
  }

  const user = await verifyFirebaseUser(req, res);
  if (!user) return;

  try {
    const bodyObj = parseJsonBody(req.body);
    const webAppUrl = typeof bodyObj.webAppUrl === 'string' ? bodyObj.webAppUrl.trim() : '';
    const secretKey = typeof bodyObj.secretKey === 'string' ? bodyObj.secretKey.trim() : '';
    const senderName =
      typeof bodyObj.senderName === 'string' && bodyObj.senderName.trim()
        ? bodyObj.senderName.trim()
        : 'SPM-NIWAS Coordination Desk';
    const to = typeof bodyObj.to === 'string' ? bodyObj.to.trim() : '';
    const subject = typeof bodyObj.subject === 'string' ? bodyObj.subject.trim() : '';
    const body = typeof bodyObj.body === 'string' ? bodyObj.body : '';

    if (!webAppUrl || !secretKey || !to || !subject) {
      res.status(400).json({
        ok: false,
        error: 'Missing Apps Script URL, secret key, recipient, or subject.',
      });
      return;
    }

    if (!isAllowedAppsScriptUrl(webAppUrl)) {
      res.status(400).json({
        ok: false,
        error: 'Apps Script Web App URL must use HTTPS on script.google.com.',
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      res.status(400).json({ ok: false, error: 'Invalid recipient email address.' });
      return;
    }

    const upstream = await fetch(webAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secretKey, senderName, to, subject, body }),
      redirect: 'follow',
    });

    const responseText = await upstream.text().catch(() => '');
    if (!upstream.ok) {
      res.status(502).json({
        ok: false,
        status: upstream.status,
        error: responseText.slice(0, 300) || `Apps Script returned HTTP ${upstream.status}`,
      });
      return;
    }

    try {
      const maybeJson = JSON.parse(responseText) as {
        ok?: boolean;
        status?: string;
        error?: string;
      };
      if (maybeJson && maybeJson.ok === false) {
        res.status(502).json({
          ok: false,
          error: maybeJson.error || 'Apps Script rejected the email dispatch.',
        });
        return;
      }
    } catch {
      // Non-JSON HTML or plain text 200 OK from Apps Script is valid success
    }

    res.status(200).json({ ok: true, status: upstream.status });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Apps Script relay failed.';
    console.error('POST /api/email/send error:', msg);
    res.status(502).json({ ok: false, error: msg });
  }
}

const NON_GOOGLE_MAIL_DOMAINS = new Set([
  'yahoo.com',
  'yahoo.co.in',
  'yahoo.co.uk',
  'yahoo.in',
  'ymail.com',
  'rocketmail.com',
  'outlook.com',
  'hotmail.com',
  'hotmail.co.uk',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'zoho.com',
  'zohomail.in',
  'rediffmail.com',
  'yandex.com',
  'yandex.ru',
  'gmx.com',
  'gmx.net',
  'mail.com',
  'tutanota.com',
  'tuta.io',
  'fastmail.com',
]);

function isGoogleMxHost(exchange: string): boolean {
  const clean = exchange.trim().toLowerCase().replace(/\.$/, '');
  return (
    clean === 'google.com' ||
    clean === 'googlemail.com' ||
    clean.endsWith('.google.com') ||
    clean.endsWith('.googlemail.com') ||
    clean.endsWith('.gmail.com')
  );
}

export async function handleVerifyGoogleEmail(req: ApiReq, res: ApiRes): Promise<void> {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ valid: false, reason: 'Method not allowed.' });
    return;
  }

  const user = await verifyFirebaseUser(req, res);
  if (!user) return;

  const bodyObj = parseJsonBody(req.body);
  const email = typeof bodyObj.email === 'string' ? bodyObj.email.trim().toLowerCase() : '';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ valid: false, reason: 'Enter a valid email address.' });
    return;
  }

  const domain = email.split('@')[1] || '';
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    res.status(200).json({ valid: true, provider: domain });
    return;
  }

  if (NON_GOOGLE_MAIL_DOMAINS.has(domain)) {
    res.status(200).json({
      valid: false,
      reason: 'Only @gmail.com, @googlemail.com, or Google Workspace custom emails are allowed.',
    });
    return;
  }

  try {
    const mxRecords = await dns.resolveMx(domain);
    const hasGoogleMx = mxRecords.some((rec) => isGoogleMxHost(rec.exchange || ''));
    if (hasGoogleMx) {
      res.status(200).json({ valid: true, provider: 'google-workspace' });
      return;
    }
    res.status(200).json({
      valid: false,
      reason: `${domain} does not use Google mail servers. Use Gmail, Googlemail, or a Google Workspace email.`,
    });
    return;
  } catch {
    // Fallback to Google Public DNS-over-HTTPS
    try {
      const dohResp = await fetch(
        `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`
      );
      if (dohResp.ok) {
        const dohData = (await dohResp.json()) as {
          Status?: number;
          Answer?: Array<{ data?: string }>;
        };
        const answers = dohData.Answer || [];
        const hasGoogleMx = answers.some((ans) => {
          const parts = String(ans.data || '').trim().split(/\s+/);
          const host = parts[parts.length - 1] || '';
          return isGoogleMxHost(host);
        });
        if (hasGoogleMx) {
          res.status(200).json({ valid: true, provider: 'google-workspace' });
          return;
        }
        res.status(200).json({
          valid: false,
          reason: `${domain} is not a verified Google Workspace email domain.`,
        });
        return;
      }
    } catch {
      // fall through
    }

    res.status(200).json({
      valid: false,
      reason: `Could not verify ${domain} as a Google Workspace mail domain.`,
    });
  }
}
