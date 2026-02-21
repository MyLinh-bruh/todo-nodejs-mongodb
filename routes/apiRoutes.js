const express = require('express');
const router = express.Router();

// Import Models
const User = require('../models/User');
const Task = require('../models/Task');

// 2. Level 1 APIs (Theo yêu cầu đề bài - Trả về JSON)

// Lấy hết task
router.get('/tasks', async (req, res) => {
    const tasks = await Task.find().populate('assignedTo', 'username');
    res.json(tasks);
});

// Lấy task theo tên User (truyền query ?username=user1)
router.get('/tasks/by-user', async (req, res) => {
    const username = req.query.username;
    const user = await User.findOne({ username });
    if (!user) return res.status(404).json({ msg: 'User not found' });
    
    // Tìm task user này được giao
    const tasks = await Task.find({ assignedTo: user._id });
    res.json(tasks);
});

// Xuất các task trong ngày hiện tại
router.get('/tasks/today', async (req, res) => {
    const start = new Date();
    start.setHours(0,0,0,0);
    const end = new Date();
    end.setHours(23,59,59,999);
    
    const tasks = await Task.find({ createdAt: { $gte: start, $lte: end } });
    res.json(tasks);
});

// Xuất các task chưa hoàn thành
router.get('/tasks/pending', async (req, res) => {
    const tasks = await Task.find({ isCompleted: false });
    res.json(tasks);
});

// Xuất task của user họ Nguyễn
router.get('/tasks/nguyen', async (req, res) => {
    // 1. Tìm user họ Nguyễn
    const users = await User.find({ fullName: /^Nguyễn/i });
    const userIds = users.map(u => u._id);
    
    // 2. Tìm task của họ
    const tasks = await Task.find({ assignedTo: { $in: userIds } }).populate('assignedTo');
    res.json(tasks);
});

module.exports = router;