import crypto from "node:crypto";

// ---------------------------------------------------------------------------
// SIGNED DIRECT UPLOAD, IN PLAIN TERMS
//
// The browser must not hold our Cloudinary API secret, and we don't want image
// bytes flowing through our server (Vercel caps a serverless request body at
// ~4.5 MB — a phone photo can exceed that).
//
// So: the browser asks our server "may I upload?", the server returns a
// short-lived signature over the exact upload parameters, and the browser POSTs
// the file straight to Cloudinary with that signature attached. Cloudinary
// recomputes the signature with the secret it holds; if they match, it accepts.
//
// The secret never leaves the server, and the file never touches it.
// ---------------------------------------------------------------------------

export function buildUploadSignature() {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return null;

  const timestamp = Math.round(Date.now() / 1000);
  const folder = process.env.CLOUDINARY_UPLOAD_FOLDER ?? "society-maintenance";

  // Cloudinary signs the params sorted alphabetically, joined as a query string,
  // with the api secret appended, hashed with SHA-1.
  const toSign = `folder=${folder}&timestamp=${timestamp}`;
  const signature = crypto.createHash("sha1").update(toSign + apiSecret).digest("hex");

  return {
    cloudName,
    apiKey,
    timestamp,
    folder,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
  };
}
