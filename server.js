// --- KHAI BÁO THƯ VIỆN ---
require('dotenv').config(); // Đọc cấu hình từ file .env
const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const session = require('express-session');
const app = express();

// --- IMPORT CÁC ROUTES ĐÃ CHIA ---
const apiRoutes = require('./routes/apiRoutes');
const viewRoutes = require('./routes/viewRoutes');

// --- CẤU HÌNH ---
// Lấy các giá trị từ file .env (hoặc dùng mặc định nếu không có)
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/todoDB';
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'secretKey';

// Kết nối MongoDB
mongoose.connect(MONGODB_URI)
    .then(() => console.log("Đã kết nối MongoDB"))
    .catch(err => console.error("Lỗi kết nối DB:", err));

app.set('view engine', 'ejs');
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false
}));

// --- GẮN ROUTES ---
// Chuyển toàn bộ request bắt đầu bằng '/api' sang apiRoutes xử lý
app.use('/api', apiRoutes);

// Chuyển các request giao diện web sang viewRoutes xử lý
app.use('/', viewRoutes);

// --- SERVER START ---
app.listen(PORT, () => {
    console.log(`Server chạy tại http://localhost:${PORT}`);
    console.log(`Hãy chạy http://localhost:${PORT}/init-data lần đầu để tạo dữ liệu mẫu`);
});