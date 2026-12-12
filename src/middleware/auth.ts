import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/session.ts';
import { getOrCreateGoogleUser, getUserByUid } from '../db/repository.ts';

export interface AuthenticatedUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  authProvider: string;
  phone: string | null;
  location: string | null;
  currency: string;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authorization token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty authorization token.' });
    return;
  }

  try {
    // Path 1: Proofly email/password signed session token
    if (token.startsWith('prf_')) {
      const payload = verifySessionToken(token);
      if (!payload) {
        res.status(401).json({ error: 'Unauthorized: Session expired or invalid.' });
        return;
      }
      const user = await getUserByUid(payload.uid);
      if (!user) {
        res.status(401).json({ error: 'Unauthorized: Account not found.' });
        return;
      }
      req.authUser = {
        id: user.id,
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        authProvider: user.authProvider,
        phone: user.phone,
        location: user.location,
        currency: user.currency,
      };
      next();
      return;
    }

    // Path 2: Firebase Auth ID token (Google Sign-In)
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email ?? `${decoded.uid}@users.proofly.app`;
    const displayName = decoded.name || email.split('@')[0] || 'Proofly User';
    const user = await getOrCreateGoogleUser(decoded.uid, email, displayName);
    req.authUser = {
      id: user.id,
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      authProvider: user.authProvider,
      phone: user.phone,
      location: user.location,
      currency: user.currency,
    };
    next();
  } catch (error) {
    console.error('Authentication verification error:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid credentials.' });
  }
};
