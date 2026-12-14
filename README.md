# luyentapvatli

Web luyện tập và kiểm tra Vật lí cho học sinh, giáo viên quản lý lớp, bài kiểm tra, điểm và thống kê.

## Tính năng chính

- Đăng nhập giáo viên và học sinh bằng ID riêng; học sinh đổi mật khẩu khi đăng nhập lần đầu.
- Danh mục nhiều bài kiểm tra: mỗi bài có mã, lớp, chế độ Luyện tập/Kiểm tra, bật/tắt hiển thị cho học sinh.
- Làm bài trực tiếp trên web và điện thoại: tự lưu từng câu, thanh dính gọn có đồng hồ/hạn chót, bản đồ câu bấm để nhảy tới, đánh dấu câu phân vân, máy tính và ô nháp ngay trong trang (nháp chỉ lưu trên máy, không nộp), luôn xác nhận trước khi nộp, chấm ngay sau khi nộp.
- Cả lớp dùng chung một hạn chót tính từ lúc thầy mở phiên: học sinh vào muộn thấy rõ mình vào muộn bao lâu và còn bao nhiêu thời gian; bảng giáo viên dùng đúng hạn chót đó.
- Đăng nhập có trạng thái đang kiểm tra, hết thời gian chờ 8 giây và báo đúng lỗi: sai ID/mật khẩu, mất mạng, máy chủ lỗi hoặc máy chủ chưa được nối (không đổ lỗi sai mật khẩu).
- Chụp màn hình bài làm định kỳ chỉ bật ở bài Kiểm tra (30 giây/lần), tắt hẳn ở Luyện tập để đỡ nặng điện thoại.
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

## Chạy thử trên máy

```bash
npm install
npm run dev
```

Mở địa chỉ hiện trên màn hình sau khi chạy lệnh trên (thường là http://localhost:5173).

## Đưa lên Vercel

1. Vào https://vercel.com, chọn **Add New → Project**.
2. Import repo GitHub `ltliem89/luyentapvatli`.
3. Framework Preset: **Vite**. Build Command: `npm run build`. Output Directory: `dist`.
4. (Tùy chọn) Thêm đường dẫn sách giáo khoa ở mục `VITE_TEXTBOOK_URL` nếu muốn học sinh xem sách kèm khi làm bài.
5. Bấm **Deploy**, chờ xong rồi mở đường dẫn Vercel cấp.

Kho mã đã có sẵn tệp `vercel.json` với cấu hình cần thiết để Vercel tự nhận diện.

## Lưu ý khi dùng thật

Bản này dùng để xem giao diện và cách học sinh làm bài. Bài làm được lưu ngay trên máy đang dùng, nên học sinh đổi máy hoặc xóa dữ liệu trình duyệt có thể mất bài đang làm dở. Trước khi dùng chính thức cho cả lớp, cần bổ sung nơi lưu tài khoản, bài nộp và điểm một cách an toàn, đồng thời bảo vệ đáp án để học sinh không xem trước.

## Đồng bộ và xác thực phía máy chủ

- Bài chuẩn: 20 câu, 74 ý chấm điểm + 1 câu kết luận.
- `/api/auth`: xác thực học sinh bằng `STUDENT_ACCOUNTS_JSON` (chỉ lưu băm mật khẩu) và `AUTH_SECRET`. Chưa cấu hình thì chỉ tài khoản mẫu/demo trong `src/data.ts` đăng nhập được; ID/mật khẩu bất kỳ bị chặn.
- `/api/progress-sync`: nhận tiến độ/nộp bài kèm mã chống trùng. Lưu vào Vercel KV khi có đủ `KV_REST_API_URL` + `KV_REST_API_TOKEN`; chuyển sang Google Sheets khi có `SHEETS_WEBHOOK_URL`.
- Màn kết quả phân biệt rõ ba trạng thái: **đã lưu trên máy này (thầy chưa nhận)** / **đang gửi** / **thầy đã nhận** (chỉ khi webhook Sheets trả thành công). Máy chủ đã lưu KV nhưng chưa nối Sheets thì ghi rõ thầy chưa thấy trên bảng điểm, học sinh gửi thêm mã kết quả.
- Giới hạn còn lại: chưa đặt các biến trên trên Vercel thì chưa có lưu trữ chung và **chưa nối Sheets**; máy chủ trả 503, trình duyệt giữ hàng đợi, báo đúng lý do và không báo đồng bộ giả.
