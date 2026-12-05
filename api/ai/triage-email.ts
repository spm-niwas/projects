import { handleAiTriageEmail, type ApiReq, type ApiRes } from '../_shared';

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  await handleAiTriageEmail(req, res);
}
