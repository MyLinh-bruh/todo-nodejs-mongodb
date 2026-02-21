const mongoose = require('mongoose');

// 2. Task Schema
const taskSchema = new mongoose.Schema({
    title: { type: String, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignedTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // Level 3: Nhiều người được giao
    completedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // Level 3: Những người đã tích done
    isCompleted: { type: Boolean, default: false }, // Trạng thái chung
    completedAt: { type: Date },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Task', taskSchema);