# luyentapvatli

Web luyện tập và kiểm tra Vật lí cho học sinh, giáo viên quản lý lớp, bài kiểm tra, điểm và thống kê.

## Tính năng chính

- Đăng nhập giáo viên và học sinh bằng ID riêng; học sinh đổi mật khẩu khi đăng nhập lần đầu.
- Danh mục nhiều bài kiểm tra: mỗi bài có mã, lớp, chế độ Luyện tập/Kiểm tra, bật/tắt hiển thị cho học sinh.
- Làm bài trực tiếp trên web và điện thoại: tự lưu từng câu, thanh tiến độ, bản đồ câu, báo câu chưa làm, chấm ngay sau khi nộp.
- Chế độ Luyện tập mở gợi ý cách làm; chế độ Kiểm tra khóa gợi ý và đáp án.
- Sách giáo khoa xem kèm khi làm bài: chia đôi màn hình trên máy tính, sổ xuống trên điện thoại.
- Ghi nhận học sinh rời trang làm bài để giáo viên xem lại theo từng bài nộp.
- Giáo viên sửa trực tiếp câu hỏi, phương án, đáp án đúng và cách thực hiện.
- Thống kê tổng thể lớp, từng học sinh, từng câu, đáp án sai phổ biến và bảng điểm đúng thứ tự lớp.
- Đồng bộ bài nộp sang Google Sheets quản lý, chống ghi trùng.

## Bài mẫu đầu tiên

Ôn tập kiểm tra Cuối học kỳ 1 — Vật lí 10, lớp 10A: 20 câu toàn bài tập, 5 phần từ khởi động đến gần đề thi, 74 ý chấm tự động và 1 câu kết luận giáo viên đọc riêng. Bài tập giúp học sinh trình bày tự luận theo khung: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận. Số liệu được đổi so với đề thi thật, dạng câu sát đề nhưng không lộ đề.

## Tài liệu

- [Lộ trình sản phẩm](docs/lo-trinh-san-pham.md)
- [Mẫu dữ liệu một bài kiểm tra](docs/mau-du-lieu-bai-kiem-tra.md)

## Bảo mật dữ liệu

Kho này không chứa mật khẩu, danh sách học sinh hay dữ liệu điểm thật. Dữ liệu lớp và bài nộp nằm trong hệ thống quản lý riêng của giáo viên.

## Chạy local

```bash
npm install
npm run dev
```

Mở địa chỉ Vite in ra (thường là http://localhost:5173).

## Đưa lên Vercel

1. Vào https://vercel.com, chọn **Add New → Project**.
2. Import repo GitHub `ltliem89/luyentapvatli`.
3. Framework Preset: **Vite**. Build Command: `npm run build`. Output Directory: `dist`.
4. (Tùy chọn) Thêm biến môi trường `VITE_TEXTBOOK_URL` nếu có link sách giáo khoa xem kèm.
5. Bấm **Deploy**, chờ build xong rồi mở link Vercel cấp.

Repo đã có sẵn `vercel.json` cấu hình Vite, build command, output `dist` và rewrite SPA về `index.html`.

## Lưu ý bản pilot frontend

Đây là bản pilot frontend để đưa lên Vercel thử giao diện và luồng làm bài. Đăng nhập là demo tại trình duyệt, bài làm tự lưu bằng localStorage, khóa chấm demo nằm phía client nên học sinh xem mã nguồn có thể thấy đáp án demo. Khi pilot thật cần backend cho: tài khoản thật và mật khẩu băm phía máy chủ, chấm điểm chính thức phía máy chủ, lưu bài nộp, đồng bộ Google Sheets và phân quyền giáo viên/học sinh.
