// --- KHAI BÁO THƯ VIỆN ---
const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const app = express();

// --- CẤU HÌNH ---
// Kết nối MongoDB (Bạn cần cài MongoDB hoặc dùng Atlas)
mongoose.connect('mongodb://127.0.0.1:27017/todoDB')
    .then(() => console.log("Đã kết nối MongoDB"))
    .catch(err => console.error("Lỗi kết nối DB:", err));

app.set('view engine', 'ejs');
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({
    secret: 'secretKey',
    resave: false,
    saveUninitialized: false
}));

// --- MODELS (SCHEMA) ---

// 1. User Schema
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true }, // Sẽ được mã hóa (Level 1)
    fullName: { type: String, required: true },
    role: { type: String, enum: ['admin', 'normal'], default: 'normal' } // Level 3
});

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

const User = mongoose.model('User', userSchema);
const Task = mongoose.model('Task', taskSchema);

// --- MIDDLEWARE ---
const requireLogin = (req, res, next) => {
    if (!req.session.userId) {
        return res.redirect('/login');
    }
    next();
};

// --- ROUTES ---

// 1. Auth & Init Data (Để tạo dữ liệu mẫu cho cô giáo xem)
app.get('/init-data', async (req, res) => {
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
app.get('/login', (req, res) => {
    res.render('login', { error: null });
});

app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    const user = await User.findOne({ username });
    if (user && await bcrypt.compare(password, user.password)) {
        req.session.userId = user._id;
        req.session.role = user.role;
        return res.redirect('/');
    }
    res.render('login', { error: 'Sai tài khoản hoặc mật khẩu' });
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

// 2. Level 1 APIs (Theo yêu cầu đề bài - Trả về JSON)
// Lấy hết task
app.get('/api/tasks', async (req, res) => {
    const tasks = await Task.find().populate('assignedTo', 'username');
    res.json(tasks);
});

// Lấy task theo tên User (truyền query ?username=user1)
app.get('/api/tasks/by-user', async (req, res) => {
    const username = req.query.username;
    const user = await User.findOne({ username });
    if (!user) return res.status(404).json({ msg: 'User not found' });
    
    // Tìm task user này được giao
    const tasks = await Task.find({ assignedTo: user._id });
    res.json(tasks);
});

// Xuất các task trong ngày hiện tại
app.get('/api/tasks/today', async (req, res) => {
    const start = new Date();
    start.setHours(0,0,0,0);
    const end = new Date();
    end.setHours(23,59,59,999);
    
    const tasks = await Task.find({ createdAt: { $gte: start, $lte: end } });
    res.json(tasks);
});

// Xuất các task chưa hoàn thành
app.get('/api/tasks/pending', async (req, res) => {
    const tasks = await Task.find({ isCompleted: false });
    res.json(tasks);
});

// Xuất task của user họ Nguyễn
app.get('/api/tasks/nguyen', async (req, res) => {
    // 1. Tìm user họ Nguyễn
    const users = await User.find({ fullName: /^Nguyễn/i });
    const userIds = users.map(u => u._id);
    
    // 2. Tìm task của họ
    const tasks = await Task.find({ assignedTo: { $in: userIds } }).populate('assignedTo');
    res.json(tasks);
});


// 3. Level 2 & 3: Giao diện Dashboard
app.get('/', requireLogin, async (req, res) => {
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
app.post('/tasks', requireLogin, async (req, res) => {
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
app.post('/tasks/delete/:id', requireLogin, async (req, res) => {
    await Task.findByIdAndDelete(req.params.id);
    res.redirect('/');
});

// Level 3: Logic Hoàn thành Task (Phức tạp)
// 1 task có 2 người -> Cả 2 người click done -> Task mới Done.
app.post('/tasks/toggle/:id', requireLogin, async (req, res) => {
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

// --- SERVER START ---
app.listen(3000, () => {
    console.log('Server chạy tại http://localhost:3000');
    console.log('Hãy chạy http://localhost:3000/init-data lần đầu để tạo dữ liệu mẫu');
});