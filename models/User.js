const mongoose = require('mongoose');

// 1. User Schema
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true }, // Sẽ được mã hóa (Level 1)
    fullName: { type: String, required: true },
    role: { type: String, enum: ['admin', 'normal'], default: 'normal' } // Level 3
});

module.exports = mongoose.model('User', userSchema);