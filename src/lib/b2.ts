import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured. Add it to .env.local.`);
  return value;
}

export const b2Bucket = () => required("B2_BUCKET");

export const b2Client = new S3Client({
  endpoint: process.env.B2_ENDPOINT,
  region: process.env.B2_REGION || "us-east-1",
  credentials:
    process.env.B2_KEY_ID && process.env.B2_APPLICATION_KEY
      ? {
          accessKeyId: process.env.B2_KEY_ID,
          secretAccessKey: process.env.B2_APPLICATION_KEY,
        }
      : undefined,
});

export const REPORT_PRESIGN_TTL_SECONDS = 300;

export async function presignReportObject(
  objectKey: string,
  fileName: string,
  disposition: "inline" | "attachment",
  contentType?: string,
) {
  const safeName = fileName.replace(/"/g, "");
  const command = new GetObjectCommand({
    Bucket: b2Bucket(),
    Key: objectKey,
    ResponseContentDisposition: `${disposition}; filename="${safeName}"`,
    ...(contentType ? { ResponseContentType: contentType } : {}),
  });
  return getSignedUrl(b2Client, command, {
    expiresIn: REPORT_PRESIGN_TTL_SECONDS,
  });
}

export async function reportObjectExists(objectKey: string): Promise<boolean> {
  try {
    await b2Client.send(
      new HeadObjectCommand({ Bucket: b2Bucket(), Key: objectKey }),
    );
    return true;
  } catch (error: unknown) {
    if (error && typeof error === "object") {
      if (
        "name" in error &&
        (error.name === "NotFound" || error.name === "NoSuchKey")
      ) {
        return false;
      }
      if (
        "$metadata" in error &&
        typeof error.$metadata === "object" &&
        error.$metadata &&
        "httpStatusCode" in error.$metadata &&
        error.$metadata.httpStatusCode === 404
      ) {
        return false;
      }
    }
    throw error;
  }
}

export async function deleteReportObject(objectKey: string) {
  await b2Client.send(
    new DeleteObjectCommand({ Bucket: b2Bucket(), Key: objectKey }),
  );
}

export async function readPrivateReportObject(objectKey: string): Promise<Buffer> {
  const response = await b2Client.send(
    new GetObjectCommand({ Bucket: b2Bucket(), Key: objectKey }),
  );
  if (!response.Body) throw new Error("Report file is missing from secure storage.");
  return Buffer.from(await response.Body.transformToByteArray());
}
