const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');

// Import Models
const User = require('../models/User');
const Task = require('../models/Task');

// --- MIDDLEWARE ---
const requireLogin = (req, res, next) => {
    if (!req.session.userId) {
        return res.redirect('/login');
    }
    next();
};

// --- ROUTES ---

// 1. Auth & Init Data (Để tạo dữ liệu mẫu )
router.get('/init-data', async (req, res) => {
    // Tạo user mẫu nếu chưa có
    const hashPassword = await bcrypt.hash('123456', 10); // Level 1: Mã hóa password
    
    // Check nếu DB trống thì tạo mẫu
    const count = await User.countDocuments();
    if (count === 0) {
        await User.create([
            { username: 'admin', password: hashPassword, fullName: 'Admin User', role: 'admin' },
            { username: 'user1', password: hashPassword, fullName: 'Nguyễn Văn A', role: 'normal' },
            { username: 'user2', password: hashPassword, fullName: 'Trần Thị B', role: 'normal' },
            { username: 'user3', password: hashPassword, fullName: 'Nguyễn Thị C', role: 'normal' }
        ]);
        return res.send("Đã tạo dữ liệu mẫu: admin/123456, user1/123456...");
    }
    res.send("Dữ liệu đã tồn tại.");
});

// Trang đăng nhập
router.get('/login', (req, res) => {
    res.render('login', { error: null });
});

router.post('/login', async (req, res) => {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (user && await bcrypt.compare(password, user.password)) {
        req.session.userId = user._id;
        req.session.role = user.role;
        return res.redirect('/');
    }
    res.render('login', { error: 'Sai tài khoản hoặc mật khẩu' });
});

router.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

// 3. Level 2 & 3: Giao diện Dashboard
router.get('/', requireLogin, async (req, res) => {
    const currentUser = await User.findById(req.session.userId);
    const allUsers = await User.find(); // Để admin chọn người giao việc
    
    // Logic hiển thị task:
    // Nếu là Admin: Thấy hết. Nếu là Normal: Chỉ thấy task của mình.
    let tasks;
    if (currentUser.role === 'admin') {
        tasks = await Task.find().populate('assignedTo').populate('completedBy');
    } else {
        tasks = await Task.find({ assignedTo: currentUser._id }).populate('assignedTo').populate('completedBy');
    }

    // Tính toán Progress Bar
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.isCompleted).length;
    const progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    res.render('dashboard', { tasks, currentUser, allUsers, progress });
});

// Tạo Task mới
router.post('/tasks', requireLogin, async (req, res) => {
    const { title, assignTo } = req.body; // assignTo là array user IDs
    const currentUser = await User.findById(req.session.userId);

    let assignedUsers = [];
    
    // Level 3: Phân quyền logic
    if (currentUser.role === 'admin') {
        // Admin có thể giao cho nhiều người
        assignedUsers = Array.isArray(assignTo) ? assignTo : [assignTo];
    } else {
        // Normal chỉ tự tạo cho mình
        assignedUsers = [currentUser._id];
    }

    await Task.create({
        title,
        createdBy: currentUser._id,
        assignedTo: assignedUsers
    });
    res.redirect('/');
});

// Xóa Task
router.post('/tasks/delete/:id', requireLogin, async (req, res) => {
    await Task.findByIdAndDelete(req.params.id);
    res.redirect('/');
});

// Level 3: Logic Hoàn thành Task (Phức tạp)
// 1 task có 2 người -> Cả 2 người click done -> Task mới Done.
router.post('/tasks/toggle/:id', requireLogin, async (req, res) => {
    const task = await Task.findById(req.params.id);
    const userId = req.session.userId;

    // Kiểm tra xem user này đã tick done chưa
    const index = task.completedBy.indexOf(userId);
    
    if (index === -1) {
        // Chưa tick -> Tick vào
        task.completedBy.push(userId);
    } else {
        // Đã tick -> Bỏ tick (Undo)
        task.completedBy.splice(index, 1);
    }

    // Logic kiểm tra xem tất cả người được giao đã làm xong chưa
    // Nếu số người đã làm (completedBy) >= số người được giao (assignedTo)
    // Lưu ý: So sánh độ dài mảng và nội dung
    const allDone = task.assignedTo.every(assignedId => 
        task.completedBy.some(doneId => doneId.toString() === assignedId.toString())
    );

    if (allDone) {
        task.isCompleted = true;
        task.completedAt = new Date();
    } else {
        task.isCompleted = false;
        task.completedAt = null;
    }

    await task.save();
    res.redirect('/');
});

module.exports = router;