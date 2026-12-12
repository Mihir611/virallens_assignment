import mongoose from "mongoose";

const uri = process.env.DB_URI || 'mongodb://localhost:27017/myDatabase';

export async function connectDB() {
    try {
        const connection = await mongoose.connect(uri)
        console.log(`MongoDB connected: ${connection.connection.host}`)
    } catch (error) {
        console.error("MongoDB connection failed:", error);
        process.exit(1);
    }
}