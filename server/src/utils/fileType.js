const startsWith = (buffer, bytes) => buffer.subarray(0, bytes.length).equals(Buffer.from(bytes));

const TYPES = [
  { contentType: 'application/pdf', extensions: ['pdf'], signature: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
  { contentType: 'image/jpeg', extensions: ['jpg', 'jpeg'], signature: [0xff, 0xd8, 0xff] },
  {
    contentType: 'image/png',
    extensions: ['png'],
    signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
];

// Works out the type from the first bytes of the file, not from what the
// browser says. Returns null unless it is allowed and matches the extension.
export function detectContentType(buffer, fileName) {
  const extension = fileName.split('.').pop().toLowerCase();
  const type = TYPES.find(({ signature }) => startsWith(buffer, signature));
  return type?.extensions.includes(extension) ? type.contentType : null;
}
