import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Ivvalid ID");
export const documentIdParamsSchema = z.object({ documentId: objectIdSchema });
export const searchBodySchema = z.object({ question: z.string().trim().min(1).max(2000) });
export const chatBodySchema = z.object({ question: z.string().trim().min(1).max(2000), documentIds: z.array(objectIdSchema).max(100).optional() });