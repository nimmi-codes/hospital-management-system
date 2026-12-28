import mongoose from 'mongoose';

// One document per number sequence; _id is the sequence name.
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  value: { type: Number, required: true, default: 0 },
});

export const Counter = mongoose.model('Counter', counterSchema);
