import { Router } from 'express';
import {
  clearAuthCookie,
  getAccessPassword,
  isRequestAuthenticated,
  safeEqualStrings,
  setAuthCookie,
} from '../middleware/auth';

const router = Router();

router.get('/check', async (req, res) => {
  try {
    const password = getAccessPassword();
    res.json({
      required: password.length > 0,
      authenticated: isRequestAuthenticated(req),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/verify', async (req, res) => {
  try {
    const { password, remember } = req.body ?? {};
    if (typeof password !== 'string') {
      return res.status(400).json({ error: 'Password is required' });
    }

    const storedPassword = getAccessPassword();

    if (storedPassword.length === 0) {
      return res.json({ success: true });
    }

    if (!safeEqualStrings(password, storedPassword)) {
      return res.json({ success: false });
    }

    setAuthCookie(req, res, storedPassword, remember === true);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/logout', (req, res) => {
  clearAuthCookie(req, res);
  res.json({ success: true });
});

export default router;
