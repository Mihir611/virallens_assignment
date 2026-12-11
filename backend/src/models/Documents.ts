import mongoose, { Schema, Document } from 'mongoose';

export interface IDocument extends Document {
    userId: mongoose.Types.ObjectId;
    fileName: string;        // generated name on disk (uuid.pdf)
    originalName: string;    // name the user uploaded
    version: number;
    status: "processing" | "extracted" | "ready" | "failed";
    createdAt: Date;
    updatedAt: Date;
}

const documentSchema = new Schema<IDocument>({
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    fileName: { type: String, required: true },
    originalName: { type: String, required: true, maxLength: 200 },
    version: { type: Number, default: 1, min: 1 },
    status: { type: String, enum: ["processing", "extracted", "ready", "failed"], default: "processing" },
}, { timestamps: true });

documentSchema.index({ userId: 1, originalName: 1, version: 1 }, { unique: true });

export default mongoose.model<IDocument>("Documents", documentSchema);