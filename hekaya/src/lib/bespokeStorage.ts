import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { BESPOKE_BUCKET, MAX_REFERENCE_BYTES } from "@/lib/bespoke";

/** The real type of the image, read from its first bytes; null when it is not an accepted image. */
export function imageType(bytes: Buffer): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

export const imageExtension = (type: string) => (type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg");

/** Makes sure the bucket exists and is private. False means nothing may be stored in it. */
export async function ensurePrivateBucket(): Promise<boolean> {
  const { data: bucket, error: lookupError } = await supabaseAdmin.storage.getBucket(BESPOKE_BUCKET);
  if (bucket) return !bucket.public;
  if (lookupError && !/not found/i.test(lookupError.message)) return false;
  const { error } = await supabaseAdmin.storage.createBucket(BESPOKE_BUCKET, {
    public: false, fileSizeLimit: MAX_REFERENCE_BYTES, allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  });
  if (!error) return true;
  // A concurrent request may have created the bucket. Verify privacy again.
  const { data: created } = await supabaseAdmin.storage.getBucket(BESPOKE_BUCKET);
  return !!created && !created.public;
}
