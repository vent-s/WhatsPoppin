import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import {
  generateUploadUrl,
  validateFile,
  getAttachmentType,
  generateDownloadUrl
} from '../services/s3';

const router = Router();

const RequestUploadSchema = z.object({
  fileName: z.string().min(1).max(255),
  fileType: z.string().min(1),
  fileSize: z.number().min(1),
});

const ConfirmUploadSchema = z.object({
  key: z.string(),
  originalName: z.string(),
  mimeType: z.string(),
  size: z.number(),
  url: z.string(),
  postId: z.string().uuid().optional(),
  commentId: z.string().uuid().optional(),
});

// Request upload URL
router.post('/upload-url', requireAuth, async (req, res) => {
  const parsed = RequestUploadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
  }

  const { fileName, fileType, fileSize } = parsed.data;
  const userId = req.user!.sub;

  // Validate file
  const validation = validateFile(fileType, fileSize);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  try {
    const signedUrls = await generateUploadUrl({
      fileName,
      fileType,
      fileSize,
      userId,
    });

    return res.json({
      uploadUrl: signedUrls.uploadUrl,
      fileUrl: signedUrls.fileUrl,
      key: signedUrls.key,
      expiresIn: 300 // 5 minutes
    });
  } catch (error) {
    console.error('S3 upload URL generation failed:', error);
    return res.status(500).json({ error: 'Failed to generate upload URL' });
  }
});

// Confirm successful upload and create attachment record
router.post('/confirm', requireAuth, async (req, res) => {
  const parsed = ConfirmUploadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payload', details: parsed.error.issues });
  }

  const { key, originalName, mimeType, size, url, postId, commentId } = parsed.data;
  const userId = req.user!.sub;
  const universityId = req.user!.universityId;

  // Validate that user can attach to the post/comment if specified
  if (postId) {
    const post = await prisma.forumPost.findFirst({
      where: {
        id: postId,
        subforum: { universityId }
      },
    });
    if (!post) return res.status(404).json({ error: 'Post not found' });
  }

  if (commentId) {
    const comment = await prisma.comment.findFirst({
      where: {
        id: commentId,
        post: {
          subforum: { universityId }
        }
      },
    });
    if (!comment) return res.status(404).json({ error: 'Comment not found' });
  }

  try {
    const attachment = await prisma.attachment.create({
      data: {
        filename: key,
        originalName,
        mimeType,
        size,
        url,
        type: getAttachmentType(mimeType),
        uploaderId: userId,
        postId,
        commentId,
      },
      include: {
        uploader: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
          }
        }
      }
    });

    return res.status(201).json(attachment);
  } catch (error) {
    console.error('Failed to create attachment record:', error);
    return res.status(500).json({ error: 'Failed to confirm upload' });
  }
});

// Get attachment info and download URL (for private files)
router.get('/:attachmentId', requireAuth, async (req, res) => {
  const { attachmentId } = req.params;
  const universityId = req.user!.universityId;

  const attachment = await prisma.attachment.findFirst({
    where: {
      id: attachmentId,
      uploader: { universityId }
    },
    include: {
      uploader: {
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
        }
      }
    }
  });

  if (!attachment) return res.status(404).json({ error: 'Attachment not found' });

  try {
    const downloadUrl = await generateDownloadUrl(attachment.filename);

    return res.json({
      ...attachment,
      downloadUrl,
    });
  } catch (error) {
    console.error('Failed to generate download URL:', error);
    return res.status(500).json({ error: 'Failed to generate download URL' });
  }
});

// Delete attachment (only by uploader)
router.delete('/:attachmentId', requireAuth, async (req, res) => {
  const { attachmentId } = req.params;
  const userId = req.user!.sub;

  const attachment = await prisma.attachment.findFirst({
    where: { id: attachmentId, uploaderId: userId },
  });

  if (!attachment) return res.status(404).json({ error: 'Attachment not found' });

  await prisma.attachment.delete({
    where: { id: attachmentId },
  });

  return res.json({ success: true, message: 'Attachment deleted' });
});

export default router;