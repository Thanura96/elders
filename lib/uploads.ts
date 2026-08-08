import { put } from "@vercel/blob";
import { randomUUID } from "crypto";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function hasExpectedImageSignature(file: File, bytes: Uint8Array) {
  if (file.type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8;
  if (file.type === "image/png") return bytes.slice(0, 8).every((byte, index) => byte === [137, 80, 78, 71, 13, 10, 26, 10][index]);
  if (file.type === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}

export async function uploadProfileImage(userId: string, file: File) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("Secure image uploads are not configured yet.");
  }
  if (!allowedTypes.has(file.type) || file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    throw new Error("Upload a JPG, PNG, or WebP image smaller than 5 MB.");
  }

  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!hasExpectedImageSignature(file, signature)) {
    throw new Error("This file does not appear to be a valid image.");
  }

  const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  const blob = await put(`profiles/${userId}/${randomUUID()}.${extension}`, file, {
    access: "public",
    addRandomSuffix: false,
    contentType: file.type,
  });
  return blob.url;
}
