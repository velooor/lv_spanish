/**
 * Admins (R19; docs/ARCHITECTURE.md § Accounts): only they change the materials. The owner
 * (`OWNER_EMAIL`, a Worker secret) always is one; the others are emails in `admins`.
 */
import type { User } from './auth.ts';
import type { Q } from './db.ts';
import { HttpError } from './errors.ts';

export interface Admins {
  /** The owner's email, or null when the secret is not set (then only `emails` are admins). */
  owner: string | null;
  emails: string[];
}

const norm = (email: string) => email.trim().toLowerCase();

export const isAdmin = async (db: Q, user: User, ownerEmail: string | undefined) => {
  if (!user.email) return false;
  if (ownerEmail && norm(user.email) === norm(ownerEmail)) return true;
  return (await db.first('SELECT 1 AS yes FROM admins WHERE email = ?', norm(user.email))) !== null;
};

export const requireAdmin = async (db: Q, user: User, ownerEmail: string | undefined) => {
  if (!(await isAdmin(db, user, ownerEmail)))
    throw new HttpError(403, 'Only admins change the materials');
};

export const listAdmins = async (db: Q, ownerEmail: string | undefined): Promise<Admins> => ({
  owner: ownerEmail ? norm(ownerEmail) : null,
  emails: (
    await db.all<{ email: string }>('SELECT email FROM admins ORDER BY created_at, email')
  ).map((r) => r.email),
});

export const addAdmin = async (db: Q, email: string, by: User, ownerEmail: string | undefined) => {
  if (!ownerEmail || norm(email) !== norm(ownerEmail))
    await db.run(
      'INSERT INTO admins (email, added_by) VALUES (?, ?) ON CONFLICT (email) DO NOTHING',
      norm(email),
      by.id,
    );
  return listAdmins(db, ownerEmail);
};

export const removeAdmin = async (db: Q, email: string, ownerEmail: string | undefined) => {
  if (ownerEmail && norm(email) === norm(ownerEmail))
    throw new HttpError(400, 'The owner is always an admin');
  await db.run('DELETE FROM admins WHERE email = ?', norm(email));
  return listAdmins(db, ownerEmail);
};
