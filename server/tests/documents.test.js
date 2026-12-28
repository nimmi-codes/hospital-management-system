import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../src/models/AuditLog.js';
import { PatientDocument } from '../src/models/PatientDocument.js';
import { makeUser, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

const LIMIT = 5 * 1024 * 1024;
const PDF = Buffer.from('%PDF-1.7\nHello\n%%EOF');
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const JPG = Buffer.from('ffd8ffe000104a464946', 'hex');
const pdfOf = (size) => Buffer.concat([PDF, Buffer.alloc(size - PDF.length)]);

let app;
let admin;
let patient;
let url;
beforeAll(async () => {
  app = await startTestApp('documents');
  await resetData();
  await makeUser('boss', 'administrator');
  admin = await signedIn(app, 'boss');
  const body = { fullName: 'Nimal', dateOfBirth: '1980-05-17', gender: 'male', phone: '0712345678' };
  patient = (await admin.post('/api/patients', body)).body.patient;
  url = `/api/patients/${patient.id}/documents`;
});
afterAll(stopTestApp);
// Each test starts with no documents, stored files or audit entries.
beforeEach(() =>
  Promise.all(
    ['patientdocuments', 'documentFiles.files', 'documentFiles.chunks', 'auditlogs'].map((name) =>
      mongoose.connection.collection(name).deleteMany({}),
    ),
  ),
);

const storedFiles = () => mongoose.connection.collection('documentFiles.files').countDocuments();
const readBytes = (req) =>
  req.buffer(true).parse((res, done) => {
    const chunks = [];
    res.on('data', (chunk) => chunks.push(chunk));
    res.on('end', () => done(null, Buffer.concat(chunks)));
  });

describe('document upload', () => {
  it.each([
    ['report.pdf', PDF, 'application/pdf'],
    ['scan.PNG', PNG, 'image/png'],
    ['photo.jpg', JPG, 'image/jpeg'],
    ['photo.jpeg', JPG, 'image/jpeg'],
  ])('accepts %s and gives back the same bytes', async (name, content, type) => {
    const res = await admin.upload(url, name, content);
    expect(res.status).toBe(201);
    expect(res.body.document).toMatchObject({ fileName: name, contentType: type, size: content.length });

    const file = await readBytes(admin.get(`${url}/${res.body.document.id}`));
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe(type);
    expect(file.headers['content-disposition']).toContain('attachment');
    expect(file.headers['x-content-type-options']).toBe('nosniff');
    expect(file.body.equals(content)).toBe(true);
  });

  it.each([
    ['a program renamed to .pdf', 'report.pdf', Buffer.from('MZ\x90\x00'), 'application/pdf'],
    ['a web page renamed to .png', 'scan.png', Buffer.from('<script>alert(1)</script>'), 'image/png'],
    ['a PNG named .pdf', 'scan.pdf', PNG, 'application/pdf'],
    ['a real PDF with another extension', 'report.exe', PDF, 'application/pdf'],
    ['a real PDF with no extension', 'report', PDF, 'application/pdf'],
  ])('refuses %s', async (label, name, content, type) => {
    const res = await admin.upload(url, name, content, type);
    expect(res.status).toBe(415);
    expect(res.body.error).toMatch(/PDF, JPG and PNG/);
    expect(await storedFiles()).toBe(0);
  });

  it('accepts exactly 5 MB and refuses one byte more', async () => {
    const over = await admin.upload(url, 'big.pdf', pdfOf(LIMIT + 1));
    expect(over.status).toBe(413);
    expect(over.body.error).toBe('The file is larger than 5 MB');
    expect(await storedFiles()).toBe(0);
    expect((await admin.upload(url, 'big.pdf', pdfOf(LIMIT))).status).toBe(201);
  }, 240_000);

  it('refuses an empty file, a missing name and an unknown patient', async () => {
    expect((await admin.upload(url, 'a.pdf', Buffer.alloc(0))).status).toBe(400);
    expect((await admin.upload(url, '', PDF)).status).toBe(400);
    const unknown = '/api/patients/0123456789abcdef01234567/documents';
    expect((await admin.upload(unknown, 'a.pdf', PDF)).status).toBe(404);
    expect(await storedFiles()).toBe(0);
  });

  it('keeps Unicode names and drops folders', async () => {
    const { document } = (await admin.upload(url, '../../x/වාර්තාව.pdf', PDF)).body;
    expect(document.fileName).toBe('වාර්තාව.pdf');
    const file = await readBytes(admin.get(`${url}/${document.id}`));
    expect(file.headers['content-disposition']).toContain(encodeURIComponent('වාර්තාව'));
  });

  it('removes the stored file if saving its details fails', async () => {
    const create = vi.spyOn(PatientDocument, 'create').mockRejectedValue(new Error('test failure'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await admin.upload(url, 'a.pdf', PDF);
    create.mockRestore();
    log.mockRestore();
    expect(res.status).toBe(500);
    expect(await storedFiles()).toBe(0);
  });

  it('lists and audits documents, and ties them to their patient', async () => {
    const { document } = (await admin.upload(url, 'hiv-result.pdf', PDF)).body;
    expect((await admin.get(url)).body).toMatchObject({ total: 1, items: [{ uploadedBy: 'Test boss' }] });

    const log = await AuditLog.find({ recordType: 'PatientDocument' }).lean();
    expect(log).toMatchObject([{ action: 'create', recordId: document.id }]);
    expect(JSON.stringify(log)).not.toContain('hiv');

    const other = `/api/patients/0123456789abcdef01234567/documents/${document.id}`;
    expect((await admin.get(other)).status).toBe(404);
  });
});
