import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
    name: string;
    email: string;
    passwordHash: string;
    createdAt: Date;
    updatedAt: Date;
}

const userSchema = new Schema<IUser>({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, unique: true, lowercase: true, maxLength: 254 },
    passwordHash: { type: String, required: true, select: false },
}, { timestamps: true });

export default mongoose.model<IUser>("User", userSchema);