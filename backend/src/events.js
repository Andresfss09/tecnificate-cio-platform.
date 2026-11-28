import { appendAudit } from './store.js';
import { broadcast } from './realtime.js';

const ROLE_LABEL = { cio: 'CIO', cto: 'CTO', auditor: 'Auditor' };

export function actorOf(user) {
  return user ? `${user.name} (${ROLE_LABEL[user.role] || user.role})` : 'Sistema';
}

export async function audit(user, scope, action, detail) {
  const entry = await appendAudit({ actor: actorOf(user), scope, action, detail });
  broadcast('audit', entry);
  return entry;
}
