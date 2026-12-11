import mongoose, { Schema, Document } from 'mongoose';

export interface IChunk extends Document {
    documentId: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    chunkIndex: number;
    pageNumber: number;
    content: string;
    embedding?: number[];
}

const chunksSchema = new Schema<IChunk>({
    documentId: { type: Schema.Types.ObjectId, ref: "Documents", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    chunkIndex: { type: Number, required: true },
    pageNumber: { type: Number, required: true },
    content: { type: String, required: true },
    embedding: {
        type: [Number], default: undefined, select: false, validate: {
            validator: (value?: number[]) => value === undefined || value.length === 2048,
            message: "Embedding must contain 2048 dimensions"
        }
    }
}, { timestamps: true });

chunksSchema.index(
    { documentId: 1, chunkIndex: 1 },
    { unique: true }
);

export default mongoose.model<IChunk>("Chunk", chunksSchema);