import { S3Client } from "@aws-sdk/client-s3";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured. Add it to .env.local.`);
  return value;
}

export const b2Bucket = () => required("B2_BUCKET");

export const b2Client = new S3Client({
  endpoint: process.env.B2_ENDPOINT,
  region: process.env.B2_REGION || "us-east-1",
  credentials: process.env.B2_KEY_ID && process.env.B2_APPLICATION_KEY ? { accessKeyId: process.env.B2_KEY_ID, secretAccessKey: process.env.B2_APPLICATION_KEY } : undefined,
});
