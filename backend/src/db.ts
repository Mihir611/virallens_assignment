import mongoose from "mongoose";

const uri = process.env.DB_URI || 'mongodb://localhost:27017/myDatabase';
console.log("DB_URI loaded:", !!process.env.DB_URI);
export async function connectDB() {
    try {
        const connection = await mongoose.connect(uri)
        console.log(`MongoDB connected: ${connection.connection.host}`)
    } catch (error) {
        console.error("MongoDB connection failed:", error);
        process.exit(1);
    }
}