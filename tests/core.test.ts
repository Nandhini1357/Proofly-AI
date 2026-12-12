import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateWarrantyExpiry,
  estimateDepreciatedValue,
  evaluateWarrantyStatus,
  validateProductPayload,
} from '../src/lib/warranty.ts';
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from '../src/lib/session.ts';

describe('Proofly Warranty Calculations', () => {
  it('calculates exact calendar month warranty expiry including month-end clamping', () => {
    assert.equal(calculateWarrantyExpiry('2025-01-31', 1), '2025-02-28');
    assert.equal(calculateWarrantyExpiry('2024-01-31', 1), '2024-02-29'); // leap year
    assert.equal(calculateWarrantyExpiry('2025-06-15', 24), '2027-06-15');
    assert.equal(calculateWarrantyExpiry(null, 12), null);
    assert.equal(calculateWarrantyExpiry('2025-06-15', 0), null);
  });

  it('classifies active, expiring soon (30/15/7/1 tiers), expired, and unknown warranties', () => {
    const ref = new Date('2026-06-01T00:00:00Z');

    const active = evaluateWarrantyStatus('2027-01-01', null, null, ref);
    assert.equal(active.status, 'active');
    assert.equal(active.reminderTier, null);

    const tier30 = evaluateWarrantyStatus('2026-06-25', null, null, ref);
    assert.equal(tier30.status, 'expiring_soon');
    assert.equal(tier30.reminderTier, 30);

    const tier15 = evaluateWarrantyStatus('2026-06-14', null, null, ref);
    assert.equal(tier15.status, 'expiring_soon');
    assert.equal(tier15.reminderTier, 15);

    const tier7 = evaluateWarrantyStatus('2026-06-06', null, null, ref);
    assert.equal(tier7.status, 'expiring_soon');
    assert.equal(tier7.reminderTier, 7);

    const tier1 = evaluateWarrantyStatus('2026-06-02', null, null, ref);
    assert.equal(tier1.status, 'expiring_soon');
    assert.equal(tier1.reminderTier, 1);

    const expired = evaluateWarrantyStatus('2026-05-10', null, null, ref);
    assert.equal(expired.status, 'expired');

    const unknown = evaluateWarrantyStatus(null, null, null, ref);
    assert.equal(unknown.status, 'unknown');
  });
});

describe('Proofly Input Validation & Asset Depreciation', () => {
  it('validates product payloads and catches invalid input', () => {
    const valid = validateProductPayload({
      name: 'ProBook 16',
      brand: 'AetherTech',
      category: 'electronics',
      purchasePrice: 1499,
      purchaseDate: '2026-01-15',
      warrantyDurationMonths: 12,
    });
    assert.equal(valid.valid, true);

    const invalid = validateProductPayload({
      name: 'A',
      brand: '',
      category: 'invalid_cat',
      purchasePrice: -10,
      purchaseDate: '15-01-2026',
    });
    assert.equal(invalid.valid, false);
    assert.ok(invalid.errors.length >= 4);
  });

  it('produces bounded, condition-sensitive depreciation estimates', () => {
    const ref = new Date('2026-06-01T00:00:00Z');
    const excellent = estimateDepreciatedValue(2000, '2025-06-01', 'electronics', 'excellent', ref);
    const poor = estimateDepreciatedValue(2000, '2025-06-01', 'electronics', 'poor', ref);
    assert.ok(excellent > poor);
    assert.ok(excellent < 2000);
    assert.ok(poor > 0);
  });
});

describe('Proofly Server Security Utilities', () => {
  it('hashes and verifies passwords with scrypt and signs session tokens with HMAC-SHA256', async () => {
    const hash = await hashPassword('SecurePass123!');
    assert.equal(await verifyPassword('SecurePass123!', hash), true);
    assert.equal(await verifyPassword('WrongPassword', hash), false);

    const token = createSessionToken('local_user_1', 'demo@proofly.app');
    const decoded = verifySessionToken(token);
    assert.ok(decoded);
    assert.equal(decoded?.uid, 'local_user_1');
    assert.equal(decoded?.email, 'demo@proofly.app');

    // Tampered token must fail verification
    assert.equal(verifySessionToken(`${token}tampered`), null);
  });
});
