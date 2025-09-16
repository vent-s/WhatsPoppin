import { S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { env } from '../config/env';

// Initialize S3 client
const s3Client = new S3Client({
  region: env.aws.region,
  credentials: {
    accessKeyId: env.aws.accessKeyId,
    secretAccessKey: env.aws.secretAccessKey,
  },
});

export interface FileUploadParams {
  fileName: string;
  fileType: string;
  fileSize: number;
  userId: string;
}

export interface SignedUrlResponse {
  uploadUrl: string;
  fileUrl: string;
  key: string;
}

// Generate a unique file key
function generateFileKey(userId: string, fileName: string): string {
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
  return `uploads/${userId}/${timestamp}_${randomSuffix}_${sanitizedFileName}`;
}

// Get file type from MIME type
export function getAttachmentType(mimeType: string): 'IMAGE' | 'VIDEO' | 'DOCUMENT' {
  if (mimeType.startsWith('image/')) return 'IMAGE';
  if (mimeType.startsWith('video/')) return 'VIDEO';
  return 'DOCUMENT';
}

// Validate file type and size
export function validateFile(mimeType: string, size: number): { valid: boolean; error?: string } {
  const maxSizes = {
    IMAGE: 10 * 1024 * 1024,    // 10MB
    VIDEO: 100 * 1024 * 1024,   // 100MB
    DOCUMENT: 25 * 1024 * 1024, // 25MB
  };

  const allowedTypes = [
    // Images
    'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
    // Videos
    'video/mp4', 'video/mov', 'video/avi', 'video/webm',
    // Documents
    'application/pdf', 'text/plain',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ];

  if (!allowedTypes.includes(mimeType)) {
    return { valid: false, error: 'File type not supported' };
  }

  const type = getAttachmentType(mimeType);
  if (size > maxSizes[type]) {
    return { valid: false, error: `File too large. Maximum size for ${type.toLowerCase()}s is ${maxSizes[type] / 1024 / 1024}MB` };
  }

  return { valid: true };
}

// Generate signed URL for upload
export async function generateUploadUrl(params: FileUploadParams): Promise<SignedUrlResponse> {
  const key = generateFileKey(params.userId, params.fileName);

  const command = new PutObjectCommand({
    Bucket: env.aws.s3Bucket,
    Key: key,
    ContentType: params.fileType,
    ContentLength: params.fileSize,
    // Add metadata
    Metadata: {
      'user-id': params.userId,
      'original-name': params.fileName,
    },
  });

  const uploadUrl = await getSignedUrl(s3Client, command, {
    expiresIn: 300 // 5 minutes
  });

  const fileUrl = `https://${env.aws.s3Bucket}.s3.${env.aws.region}.amazonaws.com/${key}`;

  return {
    uploadUrl,
    fileUrl,
    key,
  };
}

// Generate signed URL for downloading (private files)
export async function generateDownloadUrl(key: string): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: env.aws.s3Bucket,
    Key: key,
  });

  return await getSignedUrl(s3Client, command, {
    expiresIn: 3600 // 1 hour
  });
}