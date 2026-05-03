import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String }, // Hashed, null for OAuth users
  provider: { type: String, default: 'local' }, // local | google | github
  providerId: { type: String },
  avatar: { type: String },
  streak: { type: Number, default: 0 },
  problemsSolved: { type: Number, default: 0 },
  solvedToday: { type: Number, default: 0 },
  lastSolvedDate: { type: Date },
  resetToken: { type: String },
  resetTokenExpiry: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model("User", userSchema);
export default User;
