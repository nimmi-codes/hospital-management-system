import { describe, expect, it } from 'vitest';
import { AuditLog } from '../src/models/AuditLog.js';
import { StockBatch } from '../src/models/StockBatch.js';
import { TODAY } from './appointmentSetup.js';
import {
  amoxicillin,
  expectHistory,
  paracetamol,
  pharmacist,
  quantities,
  receive,
  stock,
  usePharmacyApp,
} from './pharmacySetup.js';

usePharmacyApp('stock');

const adjust = (id, change, reason = 'Stock count') => pharmacist.post(`/api/stock/batches/${id}/adjust`, { change, reason });

describe('receiving stock', () => {
  it('adds a batch, and more of the same batch later', async () => {
    const first = await receive('B12', 100, '2027-12-31');
    expect(first.status).toBe(201);
    expect(first.body.batch).toMatchObject({ quantity: 100, expiryDate: '2027-12-31', receivedOn: '2027-02-01' });
    expect((await receive('b12', 50, '2027-12-31')).body.batch.quantity).toBe(150);
    expect(await StockBatch.countDocuments()).toBe(1);
    await expectHistory([['B12', 'received', 100, 100], ['B12', 'received', 50, 150]]);
    expect(await AuditLog.countDocuments({ recordType: 'StockBatch' })).toBe(2);
  });

  it('refuses the same batch with another expiry date', async () => {
    await receive('B12', 100, '2027-12-31');
    const res = await receive('B12', 100, '2028-12-31');
    expect(res.status).toBe(400);
    expect(res.body.fields.expiryDate).toMatch(/2027-12-31/);
  });

  it.each([
    ['an expired batch', ['B1', 10, '2027-02-28']],
    ['no quantity', ['B1', 0, '2028-01-01']],
    ['part of a unit', ['B1', 1.5, '2028-01-01']],
    ['no batch number', [' ', 10, '2028-01-01']],
    ['a received date in the future', ['B1', 10, '2028-01-01', { receivedOn: '2027-03-02' }]],
  ])('refuses %s', async (label, args) => {
    expect((await receive(...args)).status).toBe(400);
    expect(await StockBatch.countDocuments()).toBe(0);
  });

  it('counts both of two deliveries saved at the same moment', async () => {
    await receive('B12', 10, '2027-12-31');
    const results = await Promise.all([receive('B12', 5, '2027-12-31'), receive('B12', 7, '2027-12-31')]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(await quantities()).toEqual({ B12: 22 });
  });
});

describe('adjusting stock', () => {
  it('adds or removes stock with a reason, and keeps the history', async () => {
    const { id } = (await receive('B12', 100, '2027-12-31')).body.batch;
    await adjust(id, -30, 'Broken bottles');
    expect((await adjust(id, 5)).body.batch.quantity).toBe(75);
    await expectHistory([
      ['B12', 'received', 100, 100],
      ['B12', 'adjusted', -30, 70],
      ['B12', 'adjusted', 5, 75],
    ]);
    const { items } = (await pharmacist.get('/api/stock/movements?q=para')).body;
    expect(items.find((m) => m.change === -30)).toMatchObject({ reason: 'Broken bottles', user: 'Test pharm', balance: 70 });
  });

  it('needs a reason and a change, and never goes below zero', async () => {
    const { id } = (await receive('B12', 10, '2027-12-31')).body.batch;
    expect((await adjust(id, -1, ' ')).body.fields.reason).toBe('Reason is required');
    expect((await adjust(id, 0)).status).toBe(400);
    const res = await adjust(id, -11);
    expect(res.status).toBe(400);
    expect(res.body.fields.change).toBe('There are only 10 in this batch');
    const both = await Promise.all([adjust(id, -7), adjust(id, -7)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(await quantities()).toEqual({ B12: 3 });
  });
});

describe('expiry and low stock', () => {
  const batches = async (expiry) =>
    (await pharmacist.get(`/api/stock/batches?expiry=${expiry}`)).body.items.map((b) => b.batchNumber);

  it('lists expired batches and those that expire within 30 days', async () => {
    await stock('YESTERDAY', 5, '2027-02-28');
    await stock('TODAY', 5, TODAY);
    await stock('DAY30', 5, '2027-03-31');
    await stock('DAY31', 5, '2027-04-01');
    await stock('EMPTY', 0, '2027-02-01');
    expect(await batches('expired')).toEqual(['YESTERDAY']);
    expect(await batches('expiring')).toEqual(['TODAY', 'DAY30']);
    expect(await batches('')).toHaveLength(5);
  });

  it('lists medicines at or below their level, not counting expired stock', async () => {
    const low = async () => (await pharmacist.get('/api/stock/low')).body.items.map((m) => [m.name, m.stock]);
    await stock('A1', 1, '2028-01-01', amoxicillin);
    await stock('P1', 11, '2028-01-01');
    expect(await low()).toEqual([]);
    await StockBatch.updateOne({ batchNumber: 'P1' }, { quantity: 10 });
    await stock('OLD', 500, '2027-02-28');
    expect(await low()).toEqual([['Paracetamol', 10]]);
    await StockBatch.updateOne({ batchNumber: 'A1' }, { quantity: 0 });
    expect(await low()).toEqual([['Amoxicillin', 0], ['Paracetamol', 10]]);
  });

  it('shows usable stock in the medicine list and edits the low-stock level', async () => {
    await stock('P1', 40, '2028-01-01');
    await stock('OLD', 500, '2027-02-28');
    const { items } = (await pharmacist.get('/api/medicines?q=para')).body;
    expect(items[0]).toMatchObject({ stock: 40, lowStockLevel: 10 });
    const url = `/api/medicines/${paracetamol.id}`;
    expect((await pharmacist.patch(url, { lowStockLevel: 25 })).body.medicine.lowStockLevel).toBe(25);
    expect((await pharmacist.patch(url, { lowStockLevel: -1 })).status).toBe(400);
    await pharmacist.patch(url, { lowStockLevel: 10 });
  });
});
